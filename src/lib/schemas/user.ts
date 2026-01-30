import { z } from 'zod';

export const pubkeySchema = z
	.string()
	.min(1, 'Public key is required')
	.refine(
		(val) => {
			const trimmed = val.trim();
			// hex format (64 chars)
			if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return true;
			// npub format
			if (trimmed.startsWith('npub1') && trimmed.length === 63) return true;
			return false;
		},
		{ message: 'Must be a valid npub (npub1...) or 64-character hex string' }
	);

export const createUserSchema = z.object({
	npub: pubkeySchema,
	preferredLanguage: z.string().min(2).max(10).default('en'),
	isAdmin: z.boolean().default(false),
	active: z.boolean().default(true)
});

export const updateUserSchema = z.object({
	preferredLanguage: z.string().min(2).max(10).optional(),
	isAdmin: z.boolean().optional(),
	active: z.boolean().optional()
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
