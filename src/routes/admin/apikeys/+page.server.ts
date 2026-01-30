import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { apiKeyService } from '$lib/server/auth/api-key';

export const load: PageServerLoad = async () => {
	const apiKeys = await apiKeyService.list();
	return { apiKeys };
};

function getUserIdFromSession(cookies: { get: (name: string) => string | undefined }): string {
	const sessionToken = cookies.get('admin_session');
	if (!sessionToken) return 'unknown';
	try {
		const sessionData = JSON.parse(Buffer.from(sessionToken, 'base64').toString('utf-8'));
		return sessionData.userId || 'unknown';
	} catch {
		return 'unknown';
	}
}

export const actions: Actions = {
	create: async ({ request, cookies }) => {
		const userId = getUserIdFromSession(cookies);
		const formData = await request.formData();
		const label = formData.get('label') as string;

		if (!label || label.trim() === '') {
			return fail(400, { error: 'Label is required' });
		}

		try {
			const result = await apiKeyService.create(label.trim(), userId);
			return { fullKey: result.fullKey };
		} catch (e) {
			console.error('Failed to create API key:', e);
			return fail(500, { error: 'Failed to create API key' });
		}
	},

	delete: async ({ request }) => {
		const formData = await request.formData();
		const id = formData.get('id') as string;

		if (!id) {
			return fail(400, { error: 'Invalid API key ID' });
		}

		try {
			await apiKeyService.delete(id);
			return { success: true };
		} catch (e) {
			console.error('Failed to delete API key:', e);
			return fail(500, { error: 'Failed to delete API key' });
		}
	}
};
