import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { userService } from '$lib/server/services/user.service';
import { createUserSchema } from '$lib/schemas/user';
import { ZodError } from 'zod';

export const GET: RequestHandler = async () => {
	try {
		const users = await userService.list();
		return json(users);
	} catch (error) {
		console.error('Failed to list users:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const validated = createUserSchema.parse(body);

		const existing = await userService.findByNpub(validated.npub);
		if (existing) {
			return json({ error: 'User with this npub already exists' }, { status: 409 });
		}

		const user = await userService.create(validated);
		return json(user, { status: 201 });
	} catch (error) {
		if (error instanceof ZodError) {
			return json({ error: 'Validation error', details: error.issues }, { status: 400 });
		}
		console.error('Failed to create user:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};
