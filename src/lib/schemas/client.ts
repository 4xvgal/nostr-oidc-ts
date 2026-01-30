import { z } from 'zod';

export const redirectUriSchema = z.string().url();

export const grantTypeSchema = z.enum([
	'authorization_code',
	'refresh_token',
	'urn:ietf:params:oauth:grant-type:device_code'
]);

export const responseTypeSchema = z.enum(['code']);

export const applicationTypeSchema = z.enum(['web', 'native']);

export const tokenEndpointAuthMethodSchema = z.enum([
	'client_secret_basic',
	'client_secret_post',
	'none'
]);

export const createClientSchema = z.object({
	id: z
		.string()
		.min(1)
		.max(64)
		.regex(/^[a-zA-Z0-9_-]+$/)
		.optional(),
	redirectUris: z.array(redirectUriSchema).min(1),
	grantTypes: z.array(grantTypeSchema).default(['authorization_code', 'refresh_token']),
	responseTypes: z.array(responseTypeSchema).default(['code']),
	applicationType: applicationTypeSchema.default('web'),
	tokenEndpointAuthMethod: tokenEndpointAuthMethodSchema.default('client_secret_basic')
});

export const updateClientSchema = z.object({
	redirectUris: z.array(redirectUriSchema).min(1).optional(),
	grantTypes: z.array(grantTypeSchema).optional(),
	responseTypes: z.array(responseTypeSchema).optional(),
	applicationType: applicationTypeSchema.optional(),
	tokenEndpointAuthMethod: tokenEndpointAuthMethodSchema.optional()
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
