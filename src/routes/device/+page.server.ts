import type { PageServerLoad, Actions } from './$types';
import { fail } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { deviceCodes } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { verifyNostrSignature, isValidEventTimestamp } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import { configService } from '$lib/server/services/config.service';
import { getProvider } from '$lib/server/oidc/provider';
import type { Event } from 'nostr-tools';

export const load: PageServerLoad = async ({ url }) => {
	const userCode = url.searchParams.get('user_code');

	if (!userCode) {
		return { needsCode: true };
	}

	// oidc-provider returns user_code with hyphen (e.g., JBSC-XVTL)
	// but stores it without hyphen (e.g., JBSCXVTL)
	const normalizedUserCode = userCode.replace(/-/g, '');

	const device = await db.query.deviceCodes.findFirst({
		where: eq(deviceCodes.userCode, normalizedUserCode)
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

		const normalizedUserCode = userCode.replace(/-/g, '');

		const device = await db.query.deviceCodes.findFirst({
			where: eq(deviceCodes.userCode, normalizedUserCode)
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

		// Create Grant for oidc-provider
		const provider = await getProvider();
		const grant = new provider.Grant({
			clientId: device.clientId,
			accountId: user.id
		});

		// Add scopes from the device code request
		const scopes = device.scope || 'openid';
		grant.addOIDCScope(scopes);
		grant.addResourceScope(provider.issuer, scopes);

		const grantId = await grant.save();
		console.log(`[device:approve] Created grant ${grantId} for user ${user.id}`);

		// Update device code with userId, status, and grantId in payload
		// Set resource to issuer so oidc-provider issues JWT access tokens
		const existingPayload = (device.payload || {}) as Record<string, unknown>;
		const updatedPayload = {
			...existingPayload,
			grantId,
			accountId: user.id,
			resource: provider.issuer
		};

		await db
			.update(deviceCodes)
			.set({
				userId: user.id,
				status: 'approved',
				payload: updatedPayload
			})
			.where(eq(deviceCodes.userCode, normalizedUserCode));

		return { success: true };
	},

	deny: async ({ request }) => {
		const formData = await request.formData();
		const userCode = formData.get('user_code') as string;

		if (!userCode) {
			return fail(400, { error: 'Missing user code' });
		}

		const normalizedUserCode = userCode.replace(/-/g, '');

		await db
			.update(deviceCodes)
			.set({ status: 'denied' })
			.where(eq(deviceCodes.userCode, normalizedUserCode));

		return { success: true, denied: true };
	}
};
