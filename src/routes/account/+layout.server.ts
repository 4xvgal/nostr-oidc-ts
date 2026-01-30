import type { LayoutServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';

export const load: LayoutServerLoad = async ({ url, cookies }) => {
	if (url.pathname === '/account/login') {
		return {};
	}

	const sessionToken = cookies.get('user_session');

	if (!sessionToken) {
		throw redirect(303, '/account/login');
	}

	try {
		const sessionData = JSON.parse(
			Buffer.from(sessionToken, 'base64').toString('utf-8')
		);

		if (!sessionData.userId) {
			throw redirect(303, '/account/login');
		}

		if (sessionData.expiresAt && new Date(sessionData.expiresAt) < new Date()) {
			cookies.delete('user_session', { path: '/' });
			throw redirect(303, '/account/login');
		}

		return {
			user: {
				id: sessionData.userId,
				npubHex: sessionData.npubHex,
				isAdmin: sessionData.isAdmin
			}
		};
	} catch (error) {
		if (error && typeof error === 'object' && 'status' in error) {
			throw error;
		}
		cookies.delete('user_session', { path: '/' });
		throw redirect(303, '/account/login');
	}
};
