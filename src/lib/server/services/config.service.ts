import { db } from '../db';
import { configuration } from '../db/schema';
import { eq } from 'drizzle-orm';
import { randomBytes, createCipheriv, createDecipheriv } from 'crypto';

const CONFIG_ID = 1;
const ENCRYPTION_ALGORITHM = 'aes-256-gcm';

function encrypt(text: string, key: Buffer): Buffer {
	const iv = randomBytes(16);
	const cipher = createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
	const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
	const authTag = cipher.getAuthTag();
	return Buffer.concat([iv, authTag, encrypted]);
}

function decrypt(data: Buffer, key: Buffer): string {
	const iv = data.subarray(0, 16);
	const authTag = data.subarray(16, 32);
	const encrypted = data.subarray(32);
	const decipher = createDecipheriv(ENCRYPTION_ALGORITHM, key, iv);
	decipher.setAuthTag(authTag);
	return decipher.update(encrypted) + decipher.final('utf8');
}

export const configService = {
	async get() {
		let config = await db.query.configuration.findFirst({
			where: eq(configuration.id, CONFIG_ID)
		});

		if (!config) {
			const encryptionKey = randomBytes(32);
			await db.insert(configuration).values({
				id: CONFIG_ID,
				maxClients: 5,
				maxUsers: 1000,
				registrationType: 'manual',
				encryptionKey,
				updatedAt: new Date()
			});
			config = await db.query.configuration.findFirst({
				where: eq(configuration.id, CONFIG_ID)
			});
		}

		return {
			id: config!.id,
			maxClients: config!.maxClients,
			maxUsers: config!.maxUsers,
			registrationType: config!.registrationType as 'open' | 'manual',
			hasNsec: !!config!.nsecEncrypted,
			updatedAt: config!.updatedAt
		};
	},

	async update(data: Partial<{ maxClients: number; maxUsers: number; registrationType: string }>) {
		await db
			.update(configuration)
			.set({
				...data,
				updatedAt: new Date()
			})
			.where(eq(configuration.id, CONFIG_ID));

		return this.get();
	},

	async getNsec(): Promise<string | null> {
		const config = await db.query.configuration.findFirst({
			where: eq(configuration.id, CONFIG_ID)
		});

		if (!config?.nsecEncrypted || !config?.encryptionKey) {
			return null;
		}

		try {
			return decrypt(config.nsecEncrypted, config.encryptionKey);
		} catch {
			return null;
		}
	},

	async setNsec(nsec: string) {
		let config = await db.query.configuration.findFirst({
			where: eq(configuration.id, CONFIG_ID)
		});

		let encryptionKey = config?.encryptionKey;
		if (!encryptionKey) {
			encryptionKey = randomBytes(32);
		}

		const nsecEncrypted = encrypt(nsec, encryptionKey);

		await db
			.update(configuration)
			.set({
				nsecEncrypted,
				encryptionKey,
				updatedAt: new Date()
			})
			.where(eq(configuration.id, CONFIG_ID));
	},

	async clearNsec() {
		await db
			.update(configuration)
			.set({
				nsecEncrypted: null,
				updatedAt: new Date()
			})
			.where(eq(configuration.id, CONFIG_ID));
	}
};
