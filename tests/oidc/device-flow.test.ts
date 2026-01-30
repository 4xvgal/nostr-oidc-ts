/**
 * OIDC Device Flow Tests
 *
 * Tests for Device Authorization Grant (RFC 8628)
 * - /oidc/device/auth - Device authorization endpoint
 * - /oidc/token - Token endpoint with device_code grant
 *
 * Prerequisites:
 * - Server must be running: bun run dev
 *
 * Run: bun test tests/oidc/device-flow.test.ts
 */

import { describe, it, expect, beforeAll } from 'bun:test';
import { setupTestClient, TEST_CLIENT } from './setup';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';

describe('OIDC Device Flow', () => {
	let clientId: string;
	let clientSecret: string;

	beforeAll(async () => {
		const client = await setupTestClient();
		clientId = client.id;
		clientSecret = client.secret;

		console.log('Test client setup:', clientId);
	});

	describe('Device Authorization Endpoint', () => {
		it('should initiate device authorization', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid profile'
				})
			});

			expect(response.status).toBe(200);
			expect(response.headers.get('content-type')).toContain('application/json');

			const data = await response.json();

			// Required fields per RFC 8628
			expect(data.device_code).toBeDefined();
			expect(typeof data.device_code).toBe('string');

			expect(data.user_code).toBeDefined();
			expect(typeof data.user_code).toBe('string');

			expect(data.verification_uri).toBeDefined();
			expect(typeof data.verification_uri).toBe('string');

			expect(data.expires_in).toBeDefined();
			expect(typeof data.expires_in).toBe('number');
			expect(data.expires_in).toBeGreaterThan(0);

			// interval is optional per RFC 8628
			if (data.interval !== undefined) {
				expect(typeof data.interval).toBe('number');
			}
		});

		it('should include verification_uri_complete', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const data = await response.json();

			// verification_uri_complete includes user_code in URL
			if (data.verification_uri_complete) {
				expect(data.verification_uri_complete).toContain(data.user_code);
			}
		});

		it('should reject request without client_id', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					scope: 'openid'
				})
			});

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		it('should reject invalid client_id', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: 'non-existent-client',
					scope: 'openid'
				})
			});

			expect(response.status).toBeGreaterThanOrEqual(400);
		});

		it('should generate unique device codes', async () => {
			const responses = await Promise.all([
				fetch(`${BASE_URL}/oidc/device/auth`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
					body: new URLSearchParams({ client_id: clientId, scope: 'openid' })
				}),
				fetch(`${BASE_URL}/oidc/device/auth`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
					body: new URLSearchParams({ client_id: clientId, scope: 'openid' })
				})
			]);

			const [data1, data2] = await Promise.all(responses.map((r) => r.json()));

			expect(data1.device_code).not.toBe(data2.device_code);
			expect(data1.user_code).not.toBe(data2.user_code);
		});

		it('should accept request with minimal scope', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			expect(response.status).toBe(200);
		});

		it('should accept request with multiple scopes', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid profile email offline_access'
				})
			});

			expect(response.status).toBe(200);
		});
	});

	describe('Device Token Polling', () => {
		it('should return authorization_pending for unused device_code', async () => {
			// First, get a device code
			const authResponse = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const authData = await authResponse.json();

			// Poll for token (user hasn't authorized yet)
			const tokenResponse = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
					device_code: authData.device_code,
					client_id: clientId
				})
			});

			expect(tokenResponse.status).toBe(400);

			const tokenData = await tokenResponse.json();
			expect(tokenData.error).toBe('authorization_pending');
		});

		it('should reject invalid device_code', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
					device_code: 'invalid-device-code',
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);

			const data = await response.json();
			// Should be invalid_grant or expired_token
			expect(['invalid_grant', 'expired_token']).toContain(data.error);
		});

		it('should reject request without device_code', async () => {
			const response = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
					client_id: clientId
				})
			});

			expect(response.status).toBe(400);
		});

		it('should reject device_code from different client', async () => {
			// Get device code with our client
			const authResponse = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const authData = await authResponse.json();

			// Try to use it with a different (non-existent) client
			const tokenResponse = await fetch(`${BASE_URL}/oidc/token`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
					device_code: authData.device_code,
					client_id: 'different-client'
				})
			});

			expect(tokenResponse.status).toBeGreaterThanOrEqual(400);
		});
	});

	describe('User Code Format', () => {
		it('should generate user-friendly user_code', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const data = await response.json();

			// User code should be easy to type
			// Usually uppercase alphanumeric, often with hyphen
			expect(data.user_code.length).toBeGreaterThanOrEqual(4);
			expect(data.user_code.length).toBeLessThanOrEqual(20);

			// Should not contain confusing characters (0, O, 1, I, L)
			// This is implementation-dependent
		});
	});

	describe('Verification URI', () => {
		it('should return valid verification_uri', async () => {
			const response = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const data = await response.json();

			// Should be a valid URL
			const url = new URL(data.verification_uri);
			expect(url.protocol).toMatch(/^https?:$/);
		});

		it('should have accessible verification page', async () => {
			const authResponse = await fetch(`${BASE_URL}/oidc/device/auth`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: new URLSearchParams({
					client_id: clientId,
					scope: 'openid'
				})
			});

			const authData = await authResponse.json();

			// Verification page should be accessible
			const pageResponse = await fetch(authData.verification_uri);
			expect([200, 302, 303]).toContain(pageResponse.status);
		});
	});
});
