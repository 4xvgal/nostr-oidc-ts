import type { PageServerLoad } from './$types';
import { clientService } from '$lib/server/services/client.service';

export const load: PageServerLoad = async () => {
	const clients = await clientService.list();
	return { clients };
};
