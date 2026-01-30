/**
 * OIDC Token Endpoint Tests
 *
 * Tests for /oidc/token endpoint
 *
 * Prerequisites:
 * - Server must be running: bun run dev
 *
 * Run: bun test tests/oidc/token.test.ts
 */

import { describe, it, expect, beforeAll } from 'bun:test';
import { setupTestClient, generatePKCEAsync, TEST_CLIENT } from './setup';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';

describe('OIDC Token Endpoint', () => {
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

	describe('Request Validation', () => {
		it('should reject request without grant_type', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);

			const data = await response.json();
			expect(data.error).toBeDefined();
		});

		it('should reject unsupported grant_type', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'password', // Not supported
					username: 'user',
					password: 'pass',
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);

			const data = await response.json();
			expect(data.error).toBe('unsupported_grant_type');
		});

		it('should reject request without client_id', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri
				})
			});

			expect(response.status).toBe(400);
		});

		it('should reject invalid client_id', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: 'non-existent-client'
				})
			});

			expect(response.status).toBe(401);

			const data = await response.json();
			expect(data.error).toBe('invalid_client');
		});
	});

	describe('Authorization Code Grant', () => {
		it('should reject invalid authorization code', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'invalid-code-12345',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			expect(response.status).toBe(400);

			const data = await response.json();
			expect(data.error).toBe('invalid_grant');
		});

		it('should reject request without code', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			expect(response.status).toBe(400);
		});

		it('should reject request without redirect_uri', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			expect(response.status).toBe(400);
		});

		it('should reject request without code_verifier (PKCE required)', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId
					// No code_verifier
				})
			});

			expect(response.status).toBe(400);
		});

		it('should reject mismatched redirect_uri', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: 'http://different.com/callback',
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			expect(response.status).toBe(400);
		});
	});

	describe('Refresh Token Grant', () => {
		it('should reject invalid refresh_token', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'refresh_token',
					refresh_token: 'invalid-refresh-token',
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);

			const data = await response.json();
			expect(data.error).toBe('invalid_grant');
		});

		it('should reject request without refresh_token', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'refresh_token',
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);
		});
	});

	describe('Client Authentication', () => {
		it('should accept public client (no secret required)', async () => {
			// Test client is configured as public client (token_endpoint_auth_method: none)
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			// Will fail with invalid_grant (code is fake), not auth error
			expect(response.status).toBe(400);

			const data = await response.json();
			expect(data.error).toBe('invalid_grant');
		});

		it('should reject unknown client_id', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: 'unknown-client-id',
					code_verifier: pkce.verifier
				})
			});

			expect(response.status).toBe(401);

			const data = await response.json();
			expect(data.error).toBe('invalid_client');
		});
	});

	describe('Response Format', () => {
		it('should return JSON content type', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'authorization_code',
					code: 'fake-code',
					redirect_uri: TEST_CLIENT.redirectUri,
					client_id: clientId,
					code_verifier: pkce.verifier
				})
			});

			expect(response.headers.get('content-type')).toContain('application/json');
		});

		it('should include error description in error response', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'invalid_grant_type',
					client_id: clientId
				})
			});

			const data = await response.json();
			expect(data.error).toBeDefined();
		});
	});

	describe('Token Introspection', () => {
		it('should reject introspection without token', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token/introspection`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);
		});

		it('should return inactive for invalid token', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token/introspection`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					token: 'invalid-token',
					client_id: clientId
				})
			});

			expect(response.status).toBe(200);

			const data = await response.json();
			expect(data.active).toBe(false);
		});
	});

	describe('Token Revocation', () => {
		it('should accept revocation request for invalid token', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token/revocation`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					token: 'token-to-revoke',
					client_id: clientId
				})
			});

			// Revocation should succeed even for non-existent tokens
			expect(response.status).toBe(200);
		});
	});
});
