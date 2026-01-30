/**
 * OIDC Discovery Endpoint Tests
 *
 * Tests for:
 * - /.well-known/openid-configuration
 * - /oidc/jwks
 *
 * Run: bun test tests/oidc/discovery.test.ts
 */

import { describe, it, expect } from 'bun:test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';

describe('OIDC Discovery', () => {
	describe('GET /.well-known/openid-configuration', () => {
		it('should return valid openid-configuration', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);

			expect(response.status).toBe(200);
			expect(response.headers.get('content-type')).toContain('application/json');

			const config = await response.json();

			// Required fields per OpenID Connect Discovery 1.0
			expect(config.issuer).toBe(BASE_URL);
			expect(config.authorization_endpoint).toBe(`${BASE_URL}/oidc/auth`);
			expect(config.token_endpoint).toBe(`${BASE_URL}/oidc/token`);
			expect(config.jwks_uri).toBe(`${BASE_URL}/oidc/jwks`);
			expect(config.response_types_supported).toBeArray();
			expect(config.subject_types_supported).toBeArray();
			expect(config.id_token_signing_alg_values_supported).toBeArray();
		});

		it('should include userinfo endpoint', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.userinfo_endpoint).toBe(`${BASE_URL}/oidc/me`);
		});

		it('should support required scopes', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.scopes_supported).toContain('openid');
			expect(config.scopes_supported).toContain('profile');
		});

		it('should support authorization_code grant', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.grant_types_supported).toContain('authorization_code');
		});

		it('should support refresh_token grant', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.grant_types_supported).toContain('refresh_token');
		});

		it('should support device_code grant', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.grant_types_supported).toContain('urn:ietf:params:oauth:grant-type:device_code');
			expect(config.device_authorization_endpoint).toBe(`${BASE_URL}/oidc/device/auth`);
		});

		it('should support PKCE with S256', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.code_challenge_methods_supported).toContain('S256');
		});

		it('should include token introspection endpoint', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.introspection_endpoint).toBe(`${BASE_URL}/oidc/token/introspection`);
		});

		it('should include token revocation endpoint', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.revocation_endpoint).toBe(`${BASE_URL}/oidc/token/revocation`);
		});

		it('should include end session endpoint', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.end_session_endpoint).toBe(`${BASE_URL}/oidc/session/end`);
		});

		it('should support expected claims', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.claims_supported).toContain('sub');
			expect(config.claims_supported).toContain('preferred_username');
		});

		it('should support RS256 for id_token signing', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.id_token_signing_alg_values_supported).toContain('RS256');
		});

		it('should support token endpoint auth methods', async () => {
			const response = await fetch(`${BASE_URL}/.well-known/openid-configuration`);
			const config = await response.json();

			expect(config.token_endpoint_auth_methods_supported).toBeArray();
			expect(config.token_endpoint_auth_methods_supported.length).toBeGreaterThan(0);
		});
	});

	describe('GET /oidc/jwks', () => {
		it('should return valid JWKS', async () => {
			const response = await fetch(`${BASE_URL}/oidc/jwks`);

			expect(response.status).toBe(200);
			// RFC 7517: application/jwk-set+json is the correct media type for JWKS
			const contentType = response.headers.get('content-type') || '';
			expect(contentType.includes('json')).toBe(true);

			const jwks = await response.json();

			expect(jwks.keys).toBeArray();
			expect(jwks.keys.length).toBeGreaterThan(0);
		});

		it('should contain RSA public key', async () => {
			const response = await fetch(`${BASE_URL}/oidc/jwks`);
			const jwks = await response.json();

			const rsaKey = jwks.keys.find((k: any) => k.kty === 'RSA');
			expect(rsaKey).toBeDefined();

			// RSA public key required fields
			expect(rsaKey.kty).toBe('RSA');
			expect(rsaKey.n).toBeDefined(); // modulus
			expect(rsaKey.e).toBeDefined(); // exponent
			expect(rsaKey.kid).toBeDefined(); // key id
			expect(rsaKey.use).toBe('sig'); // signature use
		});

		it('should have alg field for signing keys', async () => {
			const response = await fetch(`${BASE_URL}/oidc/jwks`);
			const jwks = await response.json();

			const sigKey = jwks.keys.find((k: any) => k.use === 'sig');
			expect(sigKey).toBeDefined();
			expect(sigKey.alg).toBe('RS256');
		});

		it('should not expose private key components', async () => {
			const response = await fetch(`${BASE_URL}/oidc/jwks`);
			const jwks = await response.json();

			for (const key of jwks.keys) {
				// Private RSA components should not be present
				expect(key.d).toBeUndefined();
				expect(key.p).toBeUndefined();
				expect(key.q).toBeUndefined();
				expect(key.dp).toBeUndefined();
				expect(key.dq).toBeUndefined();
				expect(key.qi).toBeUndefined();
			}
		});
	});
});
