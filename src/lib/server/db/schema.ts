import { sqliteTable, text, integer, blob } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
	id: text('id').primaryKey(),
	npub: blob('npub', { mode: 'buffer' }).notNull().unique(),
	preferredLanguage: text('preferred_language').default('en'),
	isAdmin: integer('is_admin', { mode: 'boolean' }).default(false),
	active: integer('active', { mode: 'boolean' }).default(true),
	createdAt: integer('created_at', { mode: 'timestamp' })
});

export const clients = sqliteTable('clients', {
	id: text('id').primaryKey(),
	secretHash: text('secret_hash'),
	redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>(),
	grantTypes: text('grant_types', { mode: 'json' }).$type<string[]>(),
	responseTypes: text('response_types', { mode: 'json' }).$type<string[]>(),
	applicationType: text('application_type').default('web'),
	tokenEndpointAuthMethod: text('token_endpoint_auth_method')
});

export const authRequests = sqliteTable('auth_requests', {
	id: text('id').primaryKey(),
	clientId: text('client_id').notNull(),
	redirectUri: text('redirect_uri').notNull(),
	scope: text('scope').notNull(),
	state: text('state'),
	nonce: text('nonce'),
	codeChallenge: text('code_challenge'),
	codeChallengeMethod: text('code_challenge_method'),
	userId: text('user_id'),
	done: integer('done', { mode: 'boolean' }).default(false),
	expiresAt: integer('expires_at', { mode: 'timestamp' })
});

export const tokens = sqliteTable('tokens', {
	id: text('id').primaryKey(),
	grantId: text('grant_id'),
	kind: text('kind').notNull(),
	payload: text('payload', { mode: 'json' }),
	expiresAt: integer('expires_at', { mode: 'timestamp' }),
	consumedAt: integer('consumed_at', { mode: 'timestamp' })
});

export const apiKeys = sqliteTable('api_keys', {
	id: text('id').primaryKey(),
	label: text('label').notNull(),
	keyPrefix: text('key_prefix').notNull(),
	keyHash: text('key_hash').notNull().unique(),
	createdBy: text('created_by').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp' }),
	lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
	isActive: integer('is_active', { mode: 'boolean' }).default(true)
});

export const configuration = sqliteTable('configuration', {
	id: integer('id').primaryKey().default(1),
	maxClients: integer('max_clients').default(5),
	maxUsers: integer('max_users').default(1000),
	registrationType: text('registration_type').default('manual'),
	nsecEncrypted: blob('nsec_encrypted', { mode: 'buffer' }),
	encryptionKey: blob('encryption_key', { mode: 'buffer' }),
	updatedAt: integer('updated_at', { mode: 'timestamp' })
});

export const deviceCodes = sqliteTable('device_codes', {
	deviceCode: text('device_code').primaryKey(),
	userCode: text('user_code').notNull().unique(),
	clientId: text('client_id').notNull(),
	scope: text('scope'),
	userId: text('user_id'),
	expiresAt: integer('expires_at', { mode: 'timestamp' }),
	status: text('status').default('pending'),
	payload: text('payload', { mode: 'json' }).$type<Record<string, unknown>>()
});
