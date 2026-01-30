import type { Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { verifyNostrSignature, isValidEventTimestamp } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import { configService } from '$lib/server/services/config.service';
import type { Event } from 'nostr-tools';

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const formData = await request.formData();
		const eventJson = formData.get('event') as string;

		if (!eventJson) {
			return fail(400, { error: 'Missing signed event' });
		}

		let event: Event;
		try {
			event = JSON.parse(eventJson);
		} catch {
			return fail(400, { error: 'Invalid event JSON' });
		}

		if (!verifyNostrSignature(event)) {
			return fail(400, { error: 'Invalid signature' });
		}

		if (!isValidEventTimestamp(event)) {
			return fail(400, { error: 'Event timestamp too old or in the future' });
		}

		let user = await userService.findByNpub(event.pubkey);

		if (!user) {
			const config = await configService.get();

			if (config.registrationType === 'manual') {
				return fail(403, {
					error: 'User not registered. Please contact an administrator.'
				});
			}

			try {
				user = await userService.create({ npub: event.pubkey });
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

		const sessionData = {
			userId: user.id,
			npubHex: user.npubHex,
			isAdmin: user.isAdmin,
			expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
		};

		const sessionToken = Buffer.from(JSON.stringify(sessionData)).toString('base64');

		cookies.set('user_session', sessionToken, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 24 * 60 * 60
		});

		throw redirect(303, '/account');
	},

	logout: async ({ cookies }) => {
		cookies.delete('user_session', { path: '/' });
		throw redirect(303, '/account/login');
	}
};
