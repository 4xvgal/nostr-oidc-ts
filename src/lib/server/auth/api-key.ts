import { db } from '../db';
import { apiKeys } from '../db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID, randomBytes, createHash } from 'crypto';

const KEY_PREFIX = 'ak_';
const KEY_LENGTH = 48;

function generateApiKey(): string {
	const randomPart = randomBytes(KEY_LENGTH / 2).toString('hex');
	return KEY_PREFIX + randomPart;
}

function hashKey(key: string): string {
	return createHash('sha256').update(key).digest('hex');
}

function getKeyPrefix(key: string): string {
	return key.substring(0, KEY_PREFIX.length + 8);
}

export const apiKeyService = {
	async create(label: string, createdBy: string) {
		const id = randomUUID();
		const fullKey = generateApiKey();
		const keyPrefix = getKeyPrefix(fullKey);
		const keyHash = hashKey(fullKey);

		await db.insert(apiKeys).values({
			id,
			label,
			keyPrefix,
			keyHash,
			createdBy,
			createdAt: new Date(),
			isActive: true
		});

		return {
			id,
			label,
			keyPrefix,
			fullKey,
			createdAt: new Date()
		};
	},

	async validate(key: string): Promise<boolean> {
		if (!key.startsWith(KEY_PREFIX)) {
			return false;
		}

		const keyHash = hashKey(key);
		const apiKey = await db.query.apiKeys.findFirst({
			where: eq(apiKeys.keyHash, keyHash)
		});

		if (!apiKey || !apiKey.isActive) {
			return false;
		}

		await db
			.update(apiKeys)
			.set({ lastUsedAt: new Date() })
			.where(eq(apiKeys.id, apiKey.id));

		return true;
	},

	async list(createdBy?: string) {
		if (createdBy) {
			return db.select().from(apiKeys).where(eq(apiKeys.createdBy, createdBy));
		}
		return db.select().from(apiKeys);
	},

	async delete(id: string) {
		await db.delete(apiKeys).where(eq(apiKeys.id, id));
	},

	async deactivate(id: string) {
		await db.update(apiKeys).set({ isActive: false }).where(eq(apiKeys.id, id));
	},

	async activate(id: string) {
		await db.update(apiKeys).set({ isActive: true }).where(eq(apiKeys.id, id));
	},

	async findById(id: string) {
		return db.query.apiKeys.findFirst({
			where: eq(apiKeys.id, id)
		});
	}
};
