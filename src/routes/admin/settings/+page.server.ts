import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { configService } from '$lib/server/services/config.service';
import { updateConfigSchema, setNsecSchema } from '$lib/schemas/config';
import { ZodError } from 'zod';

export const load: PageServerLoad = async () => {
	const config = await configService.get();
	return { config };
};

export const actions: Actions = {
	updateConfig: async ({ request }) => {
		const formData = await request.formData();

		const data = {
			maxClients: parseInt(formData.get('maxClients') as string) || undefined,
			maxUsers: parseInt(formData.get('maxUsers') as string) || undefined,
			registrationType: formData.get('registrationType') as string
		};

		try {
			const validated = updateConfigSchema.parse(data);
			await configService.update(validated);
			return { success: true };
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, { error: error.issues[0]?.message || 'Validation error' });
			}
			console.error('Failed to update config:', error);
			return fail(500, { error: 'Failed to update settings' });
		}
	},

	updateNsec: async ({ request }) => {
		const formData = await request.formData();
		const nsec = formData.get('nsec') as string;

		if (!nsec || nsec.trim() === '') {
			return { success: true };
		}

		try {
			const validated = setNsecSchema.parse({ nsec });
			await configService.setNsec(validated.nsec);
			return { success: true };
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, { error: error.issues[0]?.message || 'Invalid nsec format' });
			}
			console.error('Failed to update nsec:', error);
			return fail(500, { error: 'Failed to update nsec' });
		}
	},

	clearNsec: async () => {
		try {
			await configService.clearNsec();
			return { success: true };
		} catch (error) {
			console.error('Failed to clear nsec:', error);
			return fail(500, { error: 'Failed to clear nsec' });
		}
	}
};
