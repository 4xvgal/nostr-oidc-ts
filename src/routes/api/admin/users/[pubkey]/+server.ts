import type { RequestHandler } from './$types';
import { json } from '@sveltejs/kit';
import { userService } from '$lib/server/services/user.service';
import { updateUserSchema, pubkeySchema } from '$lib/schemas/user';
import { ZodError } from 'zod';

export const GET: RequestHandler = async ({ params }) => {
	try {
		const pubkey = pubkeySchema.parse(params.pubkey);
		const user = await userService.findByNpub(pubkey);

		if (!user) {
			return json({ error: 'User not found' }, { status: 404 });
		}

		return json(user);
	} catch (error) {
		if (error instanceof ZodError) {
			return json({ error: 'Invalid pubkey format' }, { status: 400 });
		}
		console.error('Failed to get user:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};

export const PUT: RequestHandler = async ({ params, request }) => {
	try {
		const pubkey = pubkeySchema.parse(params.pubkey);
		const body = await request.json();
		const validated = updateUserSchema.parse(body);

		const existing = await userService.findByNpub(pubkey);
		if (!existing) {
			return json({ error: 'User not found' }, { status: 404 });
		}

		const user = await userService.updateByNpub(pubkey, validated);
		return json(user);
	} catch (error) {
		if (error instanceof ZodError) {
			return json({ error: 'Validation error', details: error.issues }, { status: 400 });
		}
		console.error('Failed to update user:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ params }) => {
	try {
		const pubkey = pubkeySchema.parse(params.pubkey);

		const existing = await userService.findByNpub(pubkey);
		if (!existing) {
			return json({ error: 'User not found' }, { status: 404 });
		}

		await userService.deleteByNpub(pubkey);
		return new Response(null, { status: 204 });
	} catch (error) {
		if (error instanceof ZodError) {
			return json({ error: 'Invalid pubkey format' }, { status: 400 });
		}
		console.error('Failed to delete user:', error);
		return json({ error: 'Internal server error' }, { status: 500 });
	}
};
