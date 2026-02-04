import { db } from '../db';
import { clients } from '../db/schema';
import { eq, ne } from 'drizzle-orm';
import { randomUUID, randomBytes, createHash } from 'crypto';

const ADMIN_CLIENT_ID = 'admin';

function generateClientId(): string {
	return randomUUID().replace(/-/g, '').substring(0, 16);
}

function generateClientSecret(): string {
	return randomBytes(32).toString('hex');
}

function hashSecret(secret: string): string {
	return createHash('sha256').update(secret).digest('hex');
}

export const clientService = {
	async create(data: {
		id?: string;
		redirectUris: string[];
		grantTypes?: string[];
		responseTypes?: string[];
		applicationType?: string;
		tokenEndpointAuthMethod?: string;
	}) {
		const id = data.id || generateClientId();
		const isPublicClient = data.tokenEndpointAuthMethod === 'none';

		// Public clients don't need a secret
		const secret = isPublicClient ? null : generateClientSecret();
		const secretHash = secret ? hashSecret(secret) : null;

		await db.insert(clients).values({
			id,
			secretHash,
			redirectUris: data.redirectUris,
			grantTypes: data.grantTypes ?? ['authorization_code', 'refresh_token'],
			responseTypes: data.responseTypes ?? ['code'],
			applicationType: data.applicationType ?? 'web',
			tokenEndpointAuthMethod: data.tokenEndpointAuthMethod ?? 'client_secret_basic'
		});

		const client = await this.findById(id);

		return {
			...client,
			secret
		};
	},

	async createPublic(data: {
		id?: string;
		redirectUris: string[];
		grantTypes?: string[];
		responseTypes?: string[];
		applicationType?: string;
	}) {
		return this.create({
			...data,
			tokenEndpointAuthMethod: 'none'
		});
	},

	async findById(id: string) {
		return db.query.clients.findFirst({
			where: eq(clients.id, id)
		});
	},

	async update(
		id: string,
		data: Partial<{
			redirectUris: string[];
			grantTypes: string[];
			responseTypes: string[];
			applicationType: string;
			tokenEndpointAuthMethod: string;
		}>
	) {
		await db.update(clients).set(data).where(eq(clients.id, id));
		return this.findById(id);
	},

	async delete(id: string) {
		if (id === ADMIN_CLIENT_ID) {
			throw new Error('Cannot delete admin client');
		}
		await db.delete(clients).where(eq(clients.id, id));
	},

	async list() {
		return db.select().from(clients).where(ne(clients.id, ADMIN_CLIENT_ID));
	},

	async listAll() {
		return db.select().from(clients);
	},

	async validateSecret(id: string, secret: string): Promise<boolean> {
		const client = await this.findById(id);
		if (!client) return false;

		const hash = hashSecret(secret);
		return client.secretHash === hash;
	},

	async resetSecret(id: string) {
		const secret = generateClientSecret();
		const secretHash = hashSecret(secret);

		await db.update(clients).set({ secretHash }).where(eq(clients.id, id));

		return { secret };
	}
};
