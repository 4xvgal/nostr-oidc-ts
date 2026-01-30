import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { nip19 } from 'nostr-tools';

function hexToBytes(hex: string): Buffer {
	return Buffer.from(hex, 'hex');
}

function bytesToHex(bytes: Buffer): string {
	return bytes.toString('hex');
}

function parsePubkey(input: string): string | null {
	const trimmed = input.trim();

	// Already hex format (64 chars)
	if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
		return trimmed.toLowerCase();
	}

	// npub format
	if (trimmed.startsWith('npub1')) {
		try {
			const decoded = nip19.decode(trimmed);
			if (decoded.type === 'npub') {
				return decoded.data;
			}
		} catch {
			return null;
		}
	}

	return null;
}

export const userService = {
	async create(data: { npub: string; preferredLanguage?: string; isAdmin?: boolean }) {
		const pubkeyHex = parsePubkey(data.npub);
		if (!pubkeyHex) {
			throw new Error('Invalid pubkey format. Use hex (64 chars) or npub format.');
		}

		const id = randomUUID();
		const npubBytes = hexToBytes(pubkeyHex);

		await db.insert(users).values({
			id,
			npub: npubBytes,
			preferredLanguage: data.preferredLanguage ?? 'en',
			isAdmin: data.isAdmin ?? false,
			active: true,
			createdAt: new Date()
		});

		return this.findById(id);
	},

	async findById(id: string) {
		const result = await db.query.users.findFirst({
			where: eq(users.id, id)
		});

		if (!result) return null;

		return {
			...result,
			npubHex: bytesToHex(result.npub)
		};
	},

	async findByNpub(npubInput: string) {
		const pubkeyHex = parsePubkey(npubInput);
		if (!pubkeyHex) return null;

		const npubBytes = hexToBytes(pubkeyHex);
		const result = await db.query.users.findFirst({
			where: eq(users.npub, npubBytes)
		});

		if (!result) return null;

		return {
			...result,
			npubHex: bytesToHex(result.npub)
		};
	},

	async update(
		id: string,
		data: Partial<{ preferredLanguage: string; isAdmin: boolean; active: boolean }>
	) {
		await db.update(users).set(data).where(eq(users.id, id));
		return this.findById(id);
	},

	async updateByNpub(
		npubHex: string,
		data: Partial<{ preferredLanguage: string; isAdmin: boolean; active: boolean }>
	) {
		const npubBytes = hexToBytes(npubHex);
		await db.update(users).set(data).where(eq(users.npub, npubBytes));
		return this.findByNpub(npubHex);
	},

	async delete(id: string) {
		await db.delete(users).where(eq(users.id, id));
	},

	async deleteByNpub(npubHex: string) {
		const npubBytes = hexToBytes(npubHex);
		await db.delete(users).where(eq(users.npub, npubBytes));
	},

	async list() {
		const results = await db.select().from(users);
		return results.map((result) => ({
			...result,
			npubHex: bytesToHex(result.npub)
		}));
	},

	async listAdmins() {
		const results = await db.select().from(users).where(eq(users.isAdmin, true));
		return results.map((result) => ({
			...result,
			npubHex: bytesToHex(result.npub)
		}));
	}
};
