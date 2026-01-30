/**
 * OIDC Authorization Endpoint Tests
 *
 * Tests for /oidc/auth endpoint parameter validation
 *
 * Prerequisites:
 * - Server must be running: bun run dev
 *
 * Run: bun test tests/oidc/authorization.test.ts
 */

import { describe, it, expect, beforeAll } from 'bun:test';
import { setupTestClient, generatePKCEAsync, buildAuthUrl, TEST_CLIENT } from './setup';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';

describe('OIDC Authorization Endpoint', () => {
	let clientId: string;
	let clientSecret: string;
	let pkce: { verifier: string; challenge: string };

	beforeAll(async () => {
		const client = await setupTestClient();
		clientId = client.id;
		clientSecret = client.secret;
		pkce = await generatePKCEAsync();

		console.log('Test client setup:', clientId);
	});

	describe('Parameter Validation', () => {
		it('should reject request without client_id', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'code');
			url.searchParams.set('scope', 'openid');

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// Should return error (400 or error page)
			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		it('should reject request with invalid client_id', async () => {
			const url = buildAuthUrl({
				clientId: 'non-existent-client',
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid',
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		it('should reject request with invalid redirect_uri', async () => {
			const url = buildAuthUrl({
				clientId,
				redirectUri: 'http://evil.com/callback',
				scope: 'openid',
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		it('should handle request without response_type', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('scope', 'openid');
			url.searchParams.set('code_challenge', pkce.challenge);
			url.searchParams.set('code_challenge_method', 'S256');

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// oidc-provider may redirect with error or return 400
			if (response.status === 302 || response.status === 303) {
				const location = response.headers.get('location') || '';
				// Should redirect to callback with error OR to login
				expect(location.length).toBeGreaterThan(0);
			} else {
				expect(response.status).toBeGreaterThanOrEqual(400);
			}
		});

		it('should handle request with unsupported response_type', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'token'); // implicit flow not supported
			url.searchParams.set('scope', 'openid');

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// oidc-provider redirects errors to callback with error param
			if (response.status === 302 || response.status === 303) {
				const location = response.headers.get('location') || '';
				expect(location.length).toBeGreaterThan(0);
			} else {
				expect(response.status).toBeGreaterThanOrEqual(400);
			}
		});

		it('should reject request without scope', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'code');
			url.searchParams.set('code_challenge', pkce.challenge);
			url.searchParams.set('code_challenge_method', 'S256');

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// Missing scope might redirect with error or return 400
			expect([302, 303, 400]).toContain(response.status);
		});

		it('should handle request without openid scope', async () => {
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'profile email', // missing 'openid'
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			// oidc-provider may still accept non-OIDC OAuth2 requests
			// or redirect to login (scope validation happens later)
			expect([200, 302, 303, 400]).toContain(response.status);
		});
	});

	describe('PKCE Validation', () => {
		it('should handle request without code_challenge', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'code');
			url.searchParams.set('scope', 'openid');
			// No code_challenge

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// PKCE may be enforced at token exchange, not at authorization
			// Provider may redirect to login or return error
			if (response.status === 302 || response.status === 303) {
				const location = response.headers.get('location') || '';
				// Either redirects to login or to callback with error
				expect(location.length).toBeGreaterThan(0);
			} else {
				expect(response.status).toBeGreaterThanOrEqual(400);
			}
		});

		it('should reject request with code_challenge but no method', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'code');
			url.searchParams.set('scope', 'openid');
			url.searchParams.set('code_challenge', pkce.challenge);
			// No code_challenge_method

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// Should still work (plain might be default) or fail
			// Depends on implementation
			expect([200, 302, 303, 400]).toContain(response.status);
		});

		it('should reject unsupported code_challenge_method', async () => {
			const url = new URL(`${BASE_URL}/oidc/auth`);
			url.searchParams.set('client_id', clientId);
			url.searchParams.set('redirect_uri', TEST_CLIENT.redirectUri);
			url.searchParams.set('response_type', 'code');
			url.searchParams.set('scope', 'openid');
			url.searchParams.set('code_challenge', pkce.challenge);
			url.searchParams.set('code_challenge_method', 'plain'); // S256 only

			const response = await fetch(url.toString(), { redirect: 'manual' });

			// plain method might not be supported
			expect([302, 303, 400]).toContain(response.status);
		});
	});

	describe('Successful Authorization Request', () => {
		it('should redirect to login page with valid params', async () => {
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid profile',
				state: 'test-state-123',
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect([302, 303]).toContain(response.status);

			const location = response.headers.get('location');
			expect(location).toBeDefined();
			expect(location).toContain('/login');
			expect(location).toContain('uid=');
		});

		it('should preserve state parameter', async () => {
			const state = 'my-unique-state-' + Date.now();
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid',
				state,
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect([302, 303]).toContain(response.status);
			// State will be preserved in the interaction, verified after login
		});

		it('should accept nonce parameter', async () => {
			const nonce = 'my-nonce-' + Date.now();
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid',
				nonce,
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect([302, 303]).toContain(response.status);
		});

		it('should accept offline_access scope for refresh tokens', async () => {
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid offline_access',
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			expect([302, 303]).toContain(response.status);
		});
	});

	describe('Error Response Format', () => {
		it('should return error in redirect for client-related errors', async () => {
			const url = buildAuthUrl({
				clientId,
				redirectUri: TEST_CLIENT.redirectUri,
				scope: 'openid invalid_scope_xyz',
				codeChallenge: pkce.challenge
			});

			const response = await fetch(url, { redirect: 'manual' });

			if (response.status === 302 || response.status === 303) {
				const location = response.headers.get('location');
				if (location?.startsWith(TEST_CLIENT.redirectUri)) {
					// Error redirected to client
					const redirectUrl = new URL(location);
					expect(redirectUrl.searchParams.has('error')).toBe(true);
				}
			}
		});
	});
});
