/**
 * Internal endpoint for creating test API keys
 * Only available in development mode
 */
import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { getPublicKey, nip19 } from 'nostr-tools';
import { userService } from '$lib/server/services/user.service';
import { apiKeyService } from '$lib/server/auth/api-key';

function nsecToHex(nsec: string): string {
	if (nsec.startsWith('nsec1')) {
		const decoded = nip19.decode(nsec);
		if (decoded.type === 'nsec') {
			return decoded.data as string;
		}
	}
	return nsec;
}

export const POST: RequestHandler = async ({ request }) => {
	if (!dev) {
		return json({ error: 'This endpoint is only available in development mode' }, { status: 403 });
	}

	try {
		const body = await request.json();
		const { nsec } = body;

		if (!nsec) {
			return json({ error: 'nsec is required' }, { status: 400 });
		}

		const privateKeyHex = nsecToHex(nsec);
		const pubkeyHex = getPublicKey(privateKeyHex);

		let user = await userService.findByNpub(pubkeyHex);
		if (!user) {
			user = await userService.create({
				npub: pubkeyHex,
				isAdmin: true
			});
		} else if (!user.isAdmin) {
			await userService.update(user.id, { isAdmin: true });
			user = await userService.findByNpub(pubkeyHex);
		}

		if (!user) {
			return json({ error: 'Failed to create or find user' }, { status: 500 });
		}

		const keyResult = await apiKeyService.create(`Test Key ${Date.now()}`, user.id);

		return json({
			apiKey: keyResult.fullKey,
			pubkey: pubkeyHex,
			userId: user.id
		});
	} catch (error) {
		console.error('Failed to create test API key:', error);
		return json({ error: 'Failed to create API key' }, { status: 500 });
	}
};
