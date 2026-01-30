import type { PageServerLoad } from './$types';
import { userService } from '$lib/server/services/user.service';
import { clientService } from '$lib/server/services/client.service';
import { apiKeyService } from '$lib/server/auth/api-key';

export const load: PageServerLoad = async () => {
	const [users, clients, apiKeys] = await Promise.all([
		userService.list(),
		clientService.list(),
		apiKeyService.list()
	]);

	return {
		stats: {
			users: users.length,
			clients: clients.length,
			apiKeys: apiKeys.filter((k) => k.isActive).length
		}
	};
};
