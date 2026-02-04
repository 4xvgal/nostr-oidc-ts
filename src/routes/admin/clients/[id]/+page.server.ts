import type { PageServerLoad, Actions } from './$types';
import { fail, redirect, error } from '@sveltejs/kit';
import { clientService } from '$lib/server/services/client.service';
import { resetProvider } from '$lib/server/oidc/provider';

export const load: PageServerLoad = async ({ params }) => {
	const client = await clientService.findById(params.id);

	if (!client) {
		throw error(404, 'Client not found');
	}

	return { client };
};

export const actions: Actions = {
	update: async ({ params, request }) => {
		const formData = await request.formData();
		const redirectUris = formData.getAll('redirectUris') as string[];
		const grantTypes = formData.getAll('grantTypes') as string[];

		const data = {
			redirectUris: redirectUris.filter((uri) => uri.trim() !== ''),
			grantTypes,
			applicationType: formData.get('applicationType') as string
		};

		try {
			await clientService.update(params.id, data);
			resetProvider();
			return { success: true };
		} catch (e) {
			console.error('Failed to update client:', e);
			return fail(500, { error: 'Failed to update client' });
		}
	},

	resetSecret: async ({ params }) => {
		try {
			const result = await clientService.resetSecret(params.id);
			resetProvider();
			return { newSecret: result.secret };
		} catch (e) {
			console.error('Failed to reset secret:', e);
			return fail(500, { error: 'Failed to reset secret' });
		}
	},

	delete: async ({ params }) => {
		try {
			await clientService.delete(params.id);
			resetProvider();
			throw redirect(303, '/admin/clients');
		} catch (e) {
			if (e && typeof e === 'object' && 'status' in e) {
				throw e;
			}
			console.error('Failed to delete client:', e);
			return fail(500, { error: 'Failed to delete client' });
		}
	}
};
