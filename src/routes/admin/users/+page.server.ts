import type { PageServerLoad } from './$types';
import { userService } from '$lib/server/services/user.service';

export const load: PageServerLoad = async () => {
	const users = await userService.list();
	return { users };
};
