import type { Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { clientService } from '$lib/server/services/client.service';
import { createClientSchema } from '$lib/schemas/client';
import { resetProvider } from '$lib/server/oidc/provider';
import { ZodError } from 'zod';

export const actions: Actions = {
	default: async ({ request }) => {
		const formData = await request.formData();

		const redirectUris = formData.getAll('redirectUris') as string[];
		const grantTypes = formData.getAll('grantTypes') as string[];

		const data = {
			id: (formData.get('id') as string) || undefined,
			redirectUris: redirectUris.filter((uri) => uri.trim() !== ''),
			grantTypes,
			applicationType: formData.get('applicationType') as string,
			tokenEndpointAuthMethod: formData.get('tokenEndpointAuthMethod') as string
		};

		try {
			const validated = createClientSchema.parse(data);
			const result = await clientService.create(validated);
			resetProvider();

			return {
				success: true,
				clientId: result?.id,
				secret: result?.secret
			};
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, { error: error.issues[0]?.message || 'Validation error' });
			}
			console.error('Failed to create client:', error);
			return fail(500, { error: 'Failed to create client' });
		}
	}
};
