import type { PageServerLoad, Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { getProvider } from '$lib/server/oidc/provider';
import { verifyAuthEvent, createAuthChallenge } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import { configService } from '$lib/server/services/config.service';
import type { Event } from 'nostr-tools';

export const load: PageServerLoad = async ({ url, cookies }) => {
	const uid = url.searchParams.get('uid');

	if (!uid) {
		throw redirect(303, '/');
	}

	let challenge = cookies.get('nostr_challenge');
	if (!challenge) {
		challenge = createAuthChallenge();
		cookies.set('nostr_challenge', challenge, {
			path: '/login',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 300
		});
	}

	try {
		const provider = await getProvider();
		const interactionDetails = await provider.interactionDetails(
			{ headers: {}, socket: {} } as any,
			{ headers: {}, socket: {}, get: () => uid } as any
		);

		return {
			uid,
			challenge,
			prompt: interactionDetails.prompt,
			clientId: interactionDetails.params.client_id
		};
	} catch (error) {
		console.error('Failed to get interaction details:', error);
		return {
			uid,
			challenge,
			error: 'Invalid or expired login request'
		};
	}
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const formData = await request.formData();
		const uid = formData.get('uid') as string;
		const eventJson = formData.get('event') as string;
		const storedChallenge = cookies.get('nostr_challenge');

		if (!uid || !eventJson) {
			return fail(400, { error: 'Missing required fields' });
		}

		let event: Event;
		try {
			event = JSON.parse(eventJson);
		} catch {
			return fail(400, { error: 'Invalid event JSON' });
		}

		const verification = verifyAuthEvent(event, storedChallenge);
		if (!verification.valid) {
			return fail(400, { error: verification.error || 'Invalid signature' });
		}

		const pubkey = verification.pubkey!;

		let user = await userService.findByNpub(pubkey);

		if (!user) {
			const config = await configService.get();

			if (config.registrationType === 'manual') {
				return fail(403, {
					error: 'User not registered. Please contact an administrator.'
				});
			}

			// For 'open' registration, we would check Vertex WoT here
			// For simplicity, we auto-register in open mode
			// In production, integrate VertexChecker
			try {
				user = await userService.create({ npub: pubkey });
			} catch (e) {
				console.error('Failed to create user:', e);
				return fail(500, { error: 'Failed to create user account' });
			}
		}

		if (!user) {
			return fail(500, { error: 'User creation failed' });
		}

		if (!user.active) {
			return fail(403, { error: 'User account is disabled' });
		}

		cookies.delete('nostr_challenge', { path: '/login' });

		try {
			const provider = await getProvider();
			const interactionDetails = await provider.interactionDetails(
				{ headers: {}, socket: {} } as any,
				{ headers: {}, socket: {}, get: () => uid } as any
			);

			const result = {
				login: {
					accountId: user.id
				},
				consent: {
					grantId: interactionDetails.grantId
				}
			};

			const redirectUrl = await provider.interactionResult(
				{ headers: {}, socket: {} } as any,
				{ headers: {}, socket: {}, get: () => uid } as any,
				result,
				{ mergeWithLastSubmission: true }
			);

			throw redirect(303, redirectUrl);
		} catch (error) {
			if (error && typeof error === 'object' && 'status' in error) {
				throw error;
			}
			console.error('Interaction error:', error);
			return fail(500, { error: 'Authentication failed' });
		}
	}
};
