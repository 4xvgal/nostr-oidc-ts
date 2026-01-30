import type { Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { verifyNostrSignature, isValidEventTimestamp } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import type { Event } from 'nostr-tools';

export const actions: Actions = {
	login: async ({ request, cookies }) => {
		const formData = await request.formData();
		const eventJson = formData.get('event') as string;

		console.log('[admin/login] Received event:', eventJson?.substring(0, 100));

		if (!eventJson) {
			console.log('[admin/login] Error: Missing signed event');
			return fail(400, { error: 'Missing signed event' });
		}

		let event: Event;
		try {
			event = JSON.parse(eventJson);
			console.log('[admin/login] Parsed event, pubkey:', event.pubkey);
		} catch (e) {
			console.log('[admin/login] Error: Invalid event JSON', e);
			return fail(400, { error: 'Invalid event JSON' });
		}

		if (!verifyNostrSignature(event)) {
			console.log('[admin/login] Error: Invalid signature');
			return fail(400, { error: 'Invalid signature' });
		}

		if (!isValidEventTimestamp(event)) {
			console.log('[admin/login] Error: Invalid timestamp', event.created_at);
			return fail(400, { error: 'Event timestamp too old or in the future' });
		}

		const user = await userService.findByNpub(event.pubkey);
		console.log('[admin/login] User lookup result:', user ? 'found' : 'not found');

		if (!user) {
			return fail(403, { error: 'User not registered' });
		}

		if (!user.isAdmin) {
			console.log('[admin/login] Error: Not admin');
			return fail(403, { error: 'Not an admin user' });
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

		cookies.set('admin_session', sessionToken, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 24 * 60 * 60
		});

		throw redirect(303, '/admin');
	},

	logout: async ({ cookies }) => {
		cookies.delete('admin_session', { path: '/' });
		throw redirect(303, '/admin/login');
	}
};
