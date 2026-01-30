import { z } from 'zod';

export const registrationTypeSchema = z.enum(['manual', 'open']);

export const updateConfigSchema = z.object({
	maxClients: z.number().int().min(1).max(1000).optional(),
	maxUsers: z.number().int().min(1).max(100000).optional(),
	registrationType: registrationTypeSchema.optional()
});

export const setNsecSchema = z.object({
	nsec: z
		.string()
		.min(1)
		.regex(/^nsec1[a-z0-9]+$/, 'Must be a valid nsec (bech32 encoded)')
});

export type UpdateConfigInput = z.infer<typeof updateConfigSchema>;
export type SetNsecInput = z.infer<typeof setNsecSchema>;
