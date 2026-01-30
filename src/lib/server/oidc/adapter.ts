import { db } from '../db';
import { tokens, deviceCodes } from '../db/schema';
import { eq, and, lte } from 'drizzle-orm';
import type { Adapter, AdapterPayload } from 'oidc-provider';

const models = [
	'Session',
	'AccessToken',
	'AuthorizationCode',
	'RefreshToken',
	'DeviceCode',
	'ClientCredentials',
	'Client',
	'InitialAccessToken',
	'RegistrationAccessToken',
	'Interaction',
	'ReplayDetection',
	'PushedAuthorizationRequest',
	'Grant',
	'BackchannelAuthenticationRequest'
];

function isDeviceCode(name: string): boolean {
	return name === 'DeviceCode';
}

export function createAdapter(name: string): Adapter {
	if (!models.includes(name)) {
		throw new Error(`Unknown model: ${name}`);
	}

	return {
		async upsert(id: string, payload: AdapterPayload, expiresIn: number): Promise<void> {
			const expiresAt = new Date(Date.now() + expiresIn * 1000);

			if (isDeviceCode(name)) {
				const existing = await db.query.deviceCodes.findFirst({
					where: eq(deviceCodes.deviceCode, id)
				});

				if (existing) {
					await db
						.update(deviceCodes)
						.set({
							userCode: payload.userCode as string,
							clientId: payload.clientId as string,
							scope: payload.scope as string,
							userId: payload.accountId as string | undefined,
							status: payload.error ? 'denied' : payload.accountId ? 'approved' : 'pending',
							expiresAt
						})
						.where(eq(deviceCodes.deviceCode, id));
				} else {
					await db.insert(deviceCodes).values({
						deviceCode: id,
						userCode: payload.userCode as string,
						clientId: payload.clientId as string,
						scope: payload.scope as string,
						userId: payload.accountId as string | undefined,
						status: 'pending',
						expiresAt
					});
				}
			} else {
				const existing = await db.query.tokens.findFirst({
					where: and(eq(tokens.id, id), eq(tokens.kind, name))
				});

				if (existing) {
					await db
						.update(tokens)
						.set({
							payload: payload as object,
							grantId: payload.grantId as string | undefined,
							expiresAt
						})
						.where(and(eq(tokens.id, id), eq(tokens.kind, name)));
				} else {
					await db.insert(tokens).values({
						id,
						kind: name,
						payload: payload as object,
						grantId: payload.grantId as string | undefined,
						expiresAt
					});
				}
			}
		},

		async find(id: string): Promise<AdapterPayload | undefined> {
			if (isDeviceCode(name)) {
				const result = await db.query.deviceCodes.findFirst({
					where: eq(deviceCodes.deviceCode, id)
				});

				if (!result || (result.expiresAt && result.expiresAt < new Date())) {
					return undefined;
				}

				return {
					userCode: result.userCode,
					clientId: result.clientId,
					scope: result.scope ?? undefined,
					accountId: result.userId ?? undefined
				} as AdapterPayload;
			}

			const result = await db.query.tokens.findFirst({
				where: and(eq(tokens.id, id), eq(tokens.kind, name))
			});

			if (!result || (result.expiresAt && result.expiresAt < new Date())) {
				return undefined;
			}

			const payload = result.payload as AdapterPayload;
			if (result.consumedAt) {
				payload.consumed = true;
			}

			return payload;
		},

		async findByUserCode(userCode: string): Promise<AdapterPayload | undefined> {
			if (!isDeviceCode(name)) {
				return undefined;
			}

			const result = await db.query.deviceCodes.findFirst({
				where: eq(deviceCodes.userCode, userCode)
			});

			if (!result || (result.expiresAt && result.expiresAt < new Date())) {
				return undefined;
			}

			return {
				userCode: result.userCode,
				clientId: result.clientId,
				scope: result.scope ?? undefined,
				accountId: result.userId ?? undefined,
				deviceCode: result.deviceCode
			} as AdapterPayload;
		},

		async findByUid(uid: string): Promise<AdapterPayload | undefined> {
			const result = await db.query.tokens.findFirst({
				where: eq(tokens.id, uid)
			});

			if (!result || (result.expiresAt && result.expiresAt < new Date())) {
				return undefined;
			}

			const payload = result.payload as AdapterPayload;
			if (result.consumedAt) {
				payload.consumed = true;
			}

			return payload;
		},

		async consume(id: string): Promise<void> {
			if (isDeviceCode(name)) {
				return;
			}

			await db
				.update(tokens)
				.set({ consumedAt: new Date() })
				.where(and(eq(tokens.id, id), eq(tokens.kind, name)));
		},

		async destroy(id: string): Promise<void> {
			if (isDeviceCode(name)) {
				await db.delete(deviceCodes).where(eq(deviceCodes.deviceCode, id));
			} else {
				await db.delete(tokens).where(and(eq(tokens.id, id), eq(tokens.kind, name)));
			}
		},

		async revokeByGrantId(grantId: string): Promise<void> {
			await db.delete(tokens).where(eq(tokens.grantId, grantId));
		}
	};
}

export async function cleanupExpiredTokens(): Promise<void> {
	const now = new Date();

	await db.delete(tokens).where(lte(tokens.expiresAt, now));
	await db.delete(deviceCodes).where(lte(deviceCodes.expiresAt, now));
}
