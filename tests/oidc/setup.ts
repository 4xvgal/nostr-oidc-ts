/**
 * OIDC Test Setup
 * Creates test client via internal API endpoint
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';

export const TEST_CLIENT = {
	id: 'test-oidc-client',
	redirectUri: 'http://localhost:3000/callback',
	scope: 'openid profile email'
};

export async function getTestApiKey(): Promise<string> {
	const nsec = process.env.ADMIN_NSEC;
	if (!nsec) {
		throw new Error('ADMIN_NSEC environment variable is required');
	}

	const response = await fetch(`${BASE_URL}/api/internal/create-test-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ nsec })
	});

	if (!response.ok) {
		throw new Error(`Failed to create API key: ${response.status}`);
	}

	const data = await response.json();
	return data.apiKey;
}

export async function setupTestClient(): Promise<{ id: string; secret: string }> {
	const response = await fetch(`${BASE_URL}/api/internal/setup-test-client`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			clientId: TEST_CLIENT.id,
			redirectUris: [TEST_CLIENT.redirectUri]
		})
	});

	if (!response.ok) {
		const error = await response.text();
		throw new Error(`Failed to setup test client: ${response.status} - ${error}`);
	}

	const data = await response.json();
	return { id: data.id, secret: data.secret };
}

export async function cleanupTestClient(apiKey: string): Promise<void> {
	await fetch(`${BASE_URL}/api/admin/clients/${TEST_CLIENT.id}`, {
		method: 'DELETE',
		headers: { Authorization: `Bearer ${apiKey}` }
	});
}

export function generatePKCE(): { verifier: string; challenge: string } {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	const verifier = Buffer.from(array).toString('base64url');

	const encoder = new TextEncoder();
	const data = encoder.encode(verifier);

	return {
		verifier,
		challenge: '' // Will be computed async
	};
}

export async function generatePKCEAsync(): Promise<{ verifier: string; challenge: string }> {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	const verifier = Buffer.from(array).toString('base64url');

	const encoder = new TextEncoder();
	const data = encoder.encode(verifier);
	const hashBuffer = await crypto.subtle.digest('SHA-256', data);
	const challenge = Buffer.from(hashBuffer).toString('base64url');

	return { verifier, challenge };
}

export function buildAuthUrl(params: {
	clientId: string;
	redirectUri: string;
	scope?: string;
	state?: string;
	codeChallenge?: string;
	nonce?: string;
}): string {
	const url = new URL(`${BASE_URL}/oidc/auth`);
	url.searchParams.set('client_id', params.clientId);
	url.searchParams.set('redirect_uri', params.redirectUri);
	url.searchParams.set('response_type', 'code');
	url.searchParams.set('scope', params.scope || 'openid');

	if (params.state) url.searchParams.set('state', params.state);
	if (params.nonce) url.searchParams.set('nonce', params.nonce);
	if (params.codeChallenge) {
		url.searchParams.set('code_challenge', params.codeChallenge);
		url.searchParams.set('code_challenge_method', 'S256');
	}

	return url.toString();
}
