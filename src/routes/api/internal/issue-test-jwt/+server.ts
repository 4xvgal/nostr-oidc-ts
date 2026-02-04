/**
 * Internal endpoint for issuing test JWTs
 * Only available in development mode
 *
 * Used to test OIDC <-> Cashu Mint integration without full OAuth flow
 */
import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { SignJWT, importJWK } from 'jose';
import { loadOrGenerateJWKS, getKeyByAlgorithm } from '$lib/server/oidc/jwks';

const ISSUER = process.env.OIDC_ISSUER || 'http://localhost:5173';

type SupportedAlgorithm = 'ES256' | 'RS256';

export const POST: RequestHandler = async ({ request }) => {
	if (!dev) {
		return json({ error: 'This endpoint is only available in development mode' }, { status: 403 });
	}

	try {
		const body = await request.json().catch(() => ({}));
		const { sub, aud, expiresIn, alg, client_id } = body as {
			sub?: string;
			aud?: string;
			expiresIn?: number;
			alg?: SupportedAlgorithm;
			client_id?: string;
		};

		// Default to ES256 for NUT-21 compliance
		const algorithm: SupportedAlgorithm = alg === 'RS256' ? 'RS256' : 'ES256';
		const clientId = client_id || 'nut21-wallet';

		// Load JWKS (same keys used by OIDC Provider)
		const jwks = loadOrGenerateJWKS();
		const privateKeyJwk = getKeyByAlgorithm(jwks, algorithm);

		if (!privateKeyJwk) {
			return json({ error: `No ${algorithm} signing key available` }, { status: 500 });
		}

		const privateKey = await importJWK(privateKeyJwk, algorithm);

		// Build JWT
		const now = Math.floor(Date.now() / 1000);
		const exp = expiresIn || 300; // default 5 minutes

		const accessToken = await new SignJWT({
			scope: 'openid profile',
			client_id: clientId,
			azp: clientId
		})
			.setProtectedHeader({ alg: algorithm, kid: privateKeyJwk.kid })
			.setIssuer(ISSUER)
			.setSubject(sub || 'test-user')
			.setAudience(aud || 'cashu-mint')
			.setIssuedAt(now)
			.setExpirationTime(now + exp)
			.setJti(`test-${Date.now()}`)
			.sign(privateKey);

		return json({
			access_token: accessToken,
			token_type: 'Bearer',
			expires_in: exp,
			issuer: ISSUER,
			algorithm
		});
	} catch (error) {
		console.error('Failed to issue test JWT:', error);
		return json({ error: 'Failed to issue JWT' }, { status: 500 });
	}
};

export const GET: RequestHandler = async () => {
	if (!dev) {
		return json({ error: 'This endpoint is only available in development mode' }, { status: 403 });
	}

	return json({
		description: 'Issue test JWT for OIDC <-> Mint integration testing',
		usage: {
			method: 'POST',
			body: {
				sub: '(optional) subject - user identifier',
				aud: '(optional) audience - mint identifier',
				client_id: '(optional) client identifier, default: nut21-wallet',
				expiresIn: '(optional) expiration in seconds, default 300',
				alg: '(optional) signing algorithm: ES256 (default, NUT-21 compliant) or RS256'
			}
		},
		example: {
			curl: 'curl -X POST http://localhost:5173/api/internal/issue-test-jwt -H "Content-Type: application/json" -d \'{"sub": "user-123"}\''
		}
	});
};
