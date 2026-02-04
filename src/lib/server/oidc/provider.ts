import Provider, {
	type Configuration,
	type FindAccount,
	type KoaContextWithOIDC,
	type ClientMetadata
} from 'oidc-provider';
import { createAdapter } from './adapter';
import { loadOrGenerateJWKS } from './jwks';
import { userService } from '../services/user.service';
import { clientService } from '../services/client.service';

const ISSUER = process.env.OIDC_ISSUER || 'http://localhost:5173';

// Load JWKS at startup
const jwks = loadOrGenerateJWKS();

const configuration: Configuration = {
	adapter: createAdapter,

	clients: [],

	jwks,

	// Route all OIDC endpoints under /oidc prefix
	routes: {
		authorization: '/oidc/auth',
		token: '/oidc/token',
		userinfo: '/oidc/me',
		jwks: '/oidc/jwks',
		registration: '/oidc/reg',
		revocation: '/oidc/token/revocation',
		introspection: '/oidc/token/introspection',
		end_session: '/oidc/session/end',
		code_verification: '/device',
		device_authorization: '/oidc/device/auth'
	},

	pkce: {
		required: () => true
	},

	features: {
		devInteractions: { enabled: false },
		deviceFlow: {
			enabled: true,
			successSource: async (ctx: KoaContextWithOIDC) => {
				ctx.body = `
					<!DOCTYPE html>
					<html>
					<head><title>Device Authorized</title></head>
					<body>
						<h1>Device Authorized</h1>
						<p>You can close this window and return to your device.</p>
					</body>
					</html>
				`;
			}
		},
		revocation: { enabled: true },
		introspection: { enabled: true },
		resourceIndicators: {
			enabled: true,
			defaultResource(_ctx) {
				return ISSUER;
			},
			getResourceServerInfo(_ctx, resourceIndicator) {
				return {
					scope: 'openid profile email offline_access',
					audience: resourceIndicator,
					accessTokenFormat: 'jwt',
					accessTokenTTL: 5 * 60
				};
			},
			useGrantedResource(_ctx, _model) {
				return true;
			}
		}
	},

	ttl: {
		AccessToken: 5 * 60,
		RefreshToken: 5 * 60 * 60,
		IdToken: 60 * 60,
		DeviceCode: 5 * 60,
		AuthorizationCode: 60,
		Session: 24 * 60 * 60,
		Interaction: 60 * 60,
		Grant: 24 * 60 * 60
	},

	scopes: ['openid', 'profile', 'email', 'offline_access'],

	claims: {
		openid: ['sub'],
		profile: ['preferred_username', 'locale'],
		email: ['email']
	},

	findAccount: (async (_ctx, id) => {
		const user = await userService.findById(id);
		if (!user) return undefined;

		return {
			accountId: user.id,
			async claims(_use, _scope) {
				return {
					sub: user.id,
					preferred_username: user.npubHex,
					locale: user.preferredLanguage,
					is_admin: user.isAdmin
				};
			}
		};
	}) as FindAccount,

	interactions: {
		url: (_ctx, interaction) => `/login?uid=${interaction.uid}`
	},

	cookies: {
		keys: [process.env.COOKIE_SECRET || 'nostr-oidc-cookie-secret-key-change-in-production']
	},

	async loadExistingGrant(ctx) {
		const grantId =
			(ctx.oidc.result && ctx.oidc.result.consent && ctx.oidc.result.consent.grantId) ||
			ctx.oidc.session!.grantIdFor(ctx.oidc.client!.clientId);

		if (grantId) {
			return ctx.oidc.provider.Grant.find(grantId);
		}

		if (ctx.oidc.client!.applicationType === 'native') {
			const grant = new ctx.oidc.provider.Grant({
				clientId: ctx.oidc.client!.clientId,
				accountId: ctx.oidc.session!.accountId
			});

			grant.addOIDCScope('openid profile email offline_access');

			await grant.save();
			return grant;
		}

		return undefined;
	},

	async renderError(ctx, _out, error) {
		ctx.type = 'html';
		ctx.body = `
			<!DOCTYPE html>
			<html>
			<head><title>Error</title></head>
			<body>
				<h1>Error</h1>
				<pre>${JSON.stringify(error, null, 2)}</pre>
			</body>
			</html>
		`;
	}
};

let providerInstance: Provider | null = null;

export async function getProvider(): Promise<Provider> {
	if (providerInstance) {
		return providerInstance;
	}

	const clients = await clientService.listAll();

	const clientsForProvider: ClientMetadata[] = clients.map((client) => {
		const isPublicClient = client.tokenEndpointAuthMethod === 'none';

		const metadata: ClientMetadata = {
			client_id: client.id,
			redirect_uris: client.redirectUris || [],
			grant_types: (client.grantTypes || ['authorization_code', 'refresh_token']) as ClientMetadata['grant_types'],
			response_types: (client.responseTypes || ['code']) as ClientMetadata['response_types'],
			application_type: (client.applicationType || 'web') as ClientMetadata['application_type'],
			token_endpoint_auth_method: (client.tokenEndpointAuthMethod || 'client_secret_basic') as ClientMetadata['token_endpoint_auth_method']
		};

		// Only include client_secret for confidential clients
		if (!isPublicClient && client.secretHash) {
			metadata.client_secret = client.secretHash;
		}

		return metadata;
	});

	const finalConfig: Configuration = {
		...configuration,
		clients: clientsForProvider
	};

	providerInstance = new Provider(ISSUER, finalConfig);

	providerInstance.proxy = true;

	// Add error listener for debugging
	providerInstance.on('grant.error', (ctx, error) => {
		console.error('[oidc:grant.error]', {
			error: error.message,
			error_description: error.error_description,
			error_detail: error.error_detail,
			grant_type: ctx.oidc?.params?.grant_type,
			client_id: ctx.oidc?.params?.client_id
		});
	});

	providerInstance.on('server_error', (ctx, error) => {
		console.error('[oidc:server_error]', error);
	});

	return providerInstance;
}

export function resetProvider(): void {
	providerInstance = null;
}
