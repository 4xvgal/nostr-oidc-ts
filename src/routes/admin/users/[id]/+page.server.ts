import type { PageServerLoad, Actions } from './$types';
import { fail, redirect, error } from '@sveltejs/kit';
import { userService } from '$lib/server/services/user.service';

export const load: PageServerLoad = async ({ params }) => {
	const user = await userService.findById(params.id);

	if (!user) {
		throw error(404, 'User not found');
	}

	return { user };
};

export const actions: Actions = {
	update: async ({ params, request }) => {
		const formData = await request.formData();

		const data = {
			preferredLanguage: formData.get('preferredLanguage') as string,
			isAdmin: formData.has('isAdmin'),
			active: formData.has('active')
		};

		try {
			await userService.update(params.id, data);
			return { success: true };
		} catch (e) {
			console.error('Failed to update user:', e);
			return fail(500, { error: 'Failed to update user' });
		}
	},

	delete: async ({ params }) => {
		try {
			await userService.delete(params.id);
			throw redirect(303, '/admin/users');
		} catch (e) {
			if (e && typeof e === 'object' && 'status' in e) {
				throw e;
			}
			console.error('Failed to delete user:', e);
			return fail(500, { error: 'Failed to delete user' });
		}
	}
};
