import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { deviceCodes } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { verifyNostrSignature, isValidEventTimestamp } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import { configService } from '$lib/server/services/config.service';
import type { Event } from 'nostr-tools';

export const load: PageServerLoad = async ({ url }) => {
	const userCode = url.searchParams.get('user_code');

	if (!userCode) {
		return { needsCode: true };
	}

	const device = await db.query.deviceCodes.findFirst({
		where: eq(deviceCodes.userCode, userCode)
	});

	if (!device) {
		return { error: 'Invalid or expired device code' };
	}

	if (device.expiresAt && device.expiresAt < new Date()) {
		return { error: 'Device code has expired' };
	}

	if (device.status !== 'pending') {
		return { error: `Device code already ${device.status}` };
	}

	return {
		userCode: device.userCode,
		clientId: device.clientId,
		scopes: device.scope
	};
};

export const actions: Actions = {
	approve: async ({ request }) => {
		const formData = await request.formData();
		const userCode = formData.get('user_code') as string;
		const eventJson = formData.get('event') as string;

		if (!userCode || !eventJson) {
			return fail(400, { error: 'Missing required fields' });
		}

		const device = await db.query.deviceCodes.findFirst({
			where: eq(deviceCodes.userCode, userCode)
		});

		if (!device || device.status !== 'pending') {
			return fail(400, { error: 'Invalid or already processed device code' });
		}

		let event: Event;
		try {
			event = JSON.parse(eventJson);
		} catch {
			return fail(400, { error: 'Invalid event JSON' });
		}

		if (!verifyNostrSignature(event)) {
			return fail(400, { error: 'Invalid signature' });
		}

		if (!isValidEventTimestamp(event)) {
			return fail(400, { error: 'Event timestamp too old or in the future' });
		}

		let user = await userService.findByNpub(event.pubkey);

		if (!user) {
			const config = await configService.get();

			if (config.registrationType === 'manual') {
				return fail(403, { error: 'User not registered' });
			}

			try {
				user = await userService.create({ npub: event.pubkey });
			} catch {
				return fail(500, { error: 'Failed to create user' });
			}
		}

		if (!user || !user.active) {
			return fail(403, { error: 'User account is disabled' });
		}

		await db
			.update(deviceCodes)
			.set({
				userId: user.id,
				status: 'approved'
			})
			.where(eq(deviceCodes.userCode, userCode));

		return { success: true };
	},

	deny: async ({ request }) => {
		const formData = await request.formData();
		const userCode = formData.get('user_code') as string;

		if (!userCode) {
			return fail(400, { error: 'Missing user code' });
		}

		await db
			.update(deviceCodes)
			.set({ status: 'denied' })
			.where(eq(deviceCodes.userCode, userCode));

		return { success: true, denied: true };
	}
};
