import type { Handle } from '@sveltejs/kit';
import { apiKeyService } from '$lib/server/auth/api-key';
import { initializeServer } from '$lib/server/init';

// Initialize on server start
console.log('[hooks] Loading hooks.server.ts');
initializeServer().catch(err => console.error('[hooks] Init error:', err));

export const handle: Handle = async ({ event, resolve }) => {
	if (event.url.pathname.startsWith('/api/admin/')) {
		const authHeader = event.request.headers.get('Authorization');

		if (!authHeader?.startsWith('Bearer ak_')) {
			return new Response(JSON.stringify({ error: 'Unauthorized' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' }
			});
		}

		const key = authHeader.slice(7);
		const valid = await apiKeyService.validate(key);

		if (!valid) {
			return new Response(JSON.stringify({ error: 'Invalid API Key' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' }
			});
		}
	}

	return resolve(event);
};
