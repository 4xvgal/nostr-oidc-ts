import type { Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { userService } from '$lib/server/services/user.service';
import { createUserSchema } from '$lib/schemas/user';
import { ZodError } from 'zod';

export const actions: Actions = {
	default: async ({ request }) => {
		const formData = await request.formData();

		const data = {
			npub: formData.get('npub') as string,
			preferredLanguage: formData.get('preferredLanguage') as string || 'en',
			isAdmin: formData.has('isAdmin')
		};

		try {
			const validated = createUserSchema.parse(data);

			const existing = await userService.findByNpub(validated.npub);
			if (existing) {
				return fail(400, { error: 'User with this npub already exists' });
			}

			await userService.create(validated);
			throw redirect(303, '/admin/users');
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, { error: error.issues[0]?.message || 'Validation error' });
			}
			if (error && typeof error === 'object' && 'status' in error) {
				throw error;
			}
			console.error('Failed to create user:', error);
			return fail(500, { error: 'Failed to create user' });
		}
	}
};
