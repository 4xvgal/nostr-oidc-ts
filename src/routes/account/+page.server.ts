import type { PageServerLoad, Actions } from './$types';
import type { Cookies } from '@sveltejs/kit';
import { fail, redirect } from '@sveltejs/kit';
import { userService } from '$lib/server/services/user.service';

function getUserFromSession(cookies: Cookies) {
	const sessionToken = cookies.get('user_session');
	if (!sessionToken) return null;

	try {
		const sessionData = JSON.parse(
			Buffer.from(sessionToken, 'base64').toString('utf-8')
		);

		if (!sessionData.userId) return null;
		if (sessionData.expiresAt && new Date(sessionData.expiresAt) < new Date()) return null;

		return {
			id: sessionData.userId,
			npubHex: sessionData.npubHex,
			isAdmin: sessionData.isAdmin
		};
	} catch {
		return null;
	}
}

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();

	if (!user) {
		throw redirect(303, '/account/login');
	}

	const fullUser = await userService.findById(user.id);

	if (!fullUser) {
		throw redirect(303, '/account/login');
	}

	return {
		profile: {
			id: fullUser.id,
			npubHex: fullUser.npubHex,
			preferredLanguage: fullUser.preferredLanguage,
			isAdmin: fullUser.isAdmin,
			active: fullUser.active,
			createdAt: fullUser.createdAt?.toISOString() ?? null
		}
	};
};

export const actions: Actions = {
	updateLanguage: async ({ request, cookies }) => {
		const user = getUserFromSession(cookies);

		if (!user) {
			return fail(401, { error: 'Not authenticated' });
		}

		const formData = await request.formData();
		const language = formData.get('language') as string;

		if (!language) {
			return fail(400, { error: 'Language is required' });
		}

		try {
			await userService.update(user.id, { preferredLanguage: language });
			return { success: true, message: 'Language updated successfully' };
		} catch (e) {
			console.error('Failed to update language:', e);
			return fail(500, { error: 'Failed to update language' });
		}
	},

	deleteAccount: async ({ cookies }) => {
		const user = getUserFromSession(cookies);

		if (!user) {
			return fail(401, { error: 'Not authenticated' });
		}

		try {
			await userService.delete(user.id);
			cookies.delete('user_session', { path: '/' });
			throw redirect(303, '/?deleted=true');
		} catch (error) {
			if (error && typeof error === 'object' && 'status' in error) {
				throw error;
			}
			console.error('Failed to delete account:', error);
			return fail(500, { error: 'Failed to delete account' });
		}
	}
};
