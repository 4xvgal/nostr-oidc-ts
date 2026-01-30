/**
 * Internal endpoint for setting up test OIDC client
 * Only available in development mode
 */
import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { clientService } from '$lib/server/services/client.service';
import { resetProvider } from '$lib/server/oidc/provider';

const TEST_CLIENT_ID = 'test-oidc-client';

export const POST: RequestHandler = async ({ request }) => {
	if (!dev) {
		return json({ error: 'This endpoint is only available in development mode' }, { status: 403 });
	}

	try {
		const body = await request.json().catch(() => ({}));
		const clientId = body.clientId || TEST_CLIENT_ID;
		const redirectUris = body.redirectUris || ['http://localhost:3000/callback'];

		// Check if client exists
		let client = await clientService.findById(clientId);

		if (client) {
			// Reset secret for existing client
			const { secret } = await clientService.resetSecret(clientId);
			resetProvider(); // Reset provider to reload clients

			return json({
				id: clientId,
				secret,
				redirectUris: client.redirectUris,
				message: 'Client secret reset'
			});
		}

		// Create new client (public client for testing - no client_secret required)
		const result = await clientService.create({
			id: clientId,
			redirectUris,
			grantTypes: ['authorization_code', 'refresh_token', 'urn:ietf:params:oauth:grant-type:device_code'],
			responseTypes: ['code'],
			applicationType: 'native', // native apps are public clients
			tokenEndpointAuthMethod: 'none' // public client - no secret needed
		});

		resetProvider(); // Reset provider to reload clients

		return json({
			id: result.id,
			secret: result.secret,
			redirectUris,
			message: 'Client created'
		}, { status: 201 });
	} catch (error) {
		console.error('Failed to setup test client:', error);
		return json({ error: 'Failed to setup test client' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async () => {
	if (!dev) {
		return json({ error: 'This endpoint is only available in development mode' }, { status: 403 });
	}

	try {
		await clientService.delete(TEST_CLIENT_ID);
		resetProvider();
		return new Response(null, { status: 204 });
	} catch (error) {
		return json({ error: 'Failed to delete test client' }, { status: 500 });
	}
};
