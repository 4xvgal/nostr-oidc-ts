import type { RequestHandler } from './$types';
import { getProvider } from '$lib/server/oidc/provider';

export const GET: RequestHandler = async () => {
	const provider = await getProvider();
	const issuer = provider.issuer;

	const config = {
		issuer,
		authorization_endpoint: `${issuer}/oidc/auth`,
		token_endpoint: `${issuer}/oidc/token`,
		userinfo_endpoint: `${issuer}/oidc/me`,
		jwks_uri: `${issuer}/oidc/jwks`,
		registration_endpoint: undefined,
		scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
		response_types_supported: ['code'],
		response_modes_supported: ['query', 'fragment'],
		grant_types_supported: [
			'authorization_code',
			'refresh_token',
			'urn:ietf:params:oauth:grant-type:device_code'
		],
		subject_types_supported: ['public'],
		id_token_signing_alg_values_supported: ['ES256', 'RS256'],
		token_endpoint_auth_methods_supported: [
			'client_secret_basic',
			'client_secret_post',
			'none'
		],
		claims_supported: ['sub', 'preferred_username', 'locale', 'email'],
		code_challenge_methods_supported: ['S256'],
		introspection_endpoint: `${issuer}/oidc/token/introspection`,
		revocation_endpoint: `${issuer}/oidc/token/revocation`,
		device_authorization_endpoint: `${issuer}/oidc/device/auth`,
		end_session_endpoint: `${issuer}/oidc/session/end`
	};

	return new Response(JSON.stringify(config), {
		headers: {
			'Content-Type': 'application/json'
		}
	});
};
