import type { RequestEvent } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import { apiKeyService } from './api-key';

export async function requireApiKey(event: RequestEvent): Promise<Response | null> {
	const authHeader = event.request.headers.get('Authorization');

	if (!authHeader) {
		return json({ error: 'Missing Authorization header' }, { status: 401 });
	}

	const [type, key] = authHeader.split(' ');

	if (type !== 'Bearer' || !key) {
		return json({ error: 'Invalid Authorization header format. Use: Bearer <api_key>' }, { status: 401 });
	}

	const isValid = await apiKeyService.validate(key);

	if (!isValid) {
		return json({ error: 'Invalid or inactive API key' }, { status: 401 });
	}

	return null;
}
