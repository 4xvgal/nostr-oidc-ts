import type { LayoutServerLoad } from './$types';
import { redirect } from '@sveltejs/kit';

export const load: LayoutServerLoad = async ({ url, cookies }) => {
	if (url.pathname === '/admin/login') {
		return {};
	}

	const sessionToken = cookies.get('admin_session');

	if (!sessionToken) {
		throw redirect(303, '/admin/login');
	}

	try {
		const sessionData = JSON.parse(
			Buffer.from(sessionToken, 'base64').toString('utf-8')
		);

		if (!sessionData.userId || !sessionData.isAdmin) {
			throw redirect(303, '/admin/login');
		}

		if (sessionData.expiresAt && new Date(sessionData.expiresAt) < new Date()) {
			cookies.delete('admin_session', { path: '/' });
			throw redirect(303, '/admin/login');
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
		cookies.delete('admin_session', { path: '/' });
		throw redirect(303, '/admin/login');
	}
};
