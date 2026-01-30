/**
 * User API CRUD Tests
 *
 * Prerequisites:
 * 1. Server must be running: bun run dev
 * 2. Set ADMIN_NSEC environment variable (nsec1... or hex private key)
 * 3. Optionally set TEST_BASE_URL (default: http://localhost:5173)
 *
 * Run: ADMIN_NSEC=nsec1... bun test tests/api/users.test.ts
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { getPublicKey, nip19 } from 'nostr-tools';

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5173';
const ADMIN_NSEC = process.env.ADMIN_NSEC;

if (!ADMIN_NSEC) {
	throw new Error('ADMIN_NSEC environment variable is required');
}

function nsecToHex(nsec: string): string {
	if (nsec.startsWith('nsec1')) {
		const decoded = nip19.decode(nsec);
		if (decoded.type === 'nsec') {
			return decoded.data as string;
		}
	}
	return nsec;
}

async function createApiKey(baseUrl: string): Promise<string> {
	const response = await fetch(`${baseUrl}/api/internal/create-test-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ nsec: ADMIN_NSEC })
	});

	if (!response.ok) {
		throw new Error(`Failed to create API key: ${response.status}`);
	}

	const data = await response.json();
	return data.apiKey;
}

describe('User API CRUD', () => {
	let apiKey: string;
	let adminPubkeyHex: string;
	let testUserPubkey: string;

	beforeAll(async () => {
		const privateKeyHex = nsecToHex(ADMIN_NSEC!);
		adminPubkeyHex = getPublicKey(privateKeyHex);

		try {
			apiKey = await createApiKey(BASE_URL);
		} catch {
			console.error(
				'Failed to create API key via internal endpoint.',
				'Make sure the server is running and /api/internal/create-test-key is available.',
				'Alternatively, create an API key manually and set it as API_KEY env var.'
			);

			if (process.env.API_KEY) {
				apiKey = process.env.API_KEY;
			} else {
				throw new Error('No API key available. Set API_KEY env var or ensure test endpoint works.');
			}
		}

		const testPrivateKeyHex = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
		testUserPubkey = getPublicKey(testPrivateKeyHex);

		console.log('Test setup complete');
		console.log('Admin pubkey:', adminPubkeyHex.slice(0, 16) + '...');
		console.log('Test user pubkey:', testUserPubkey.slice(0, 16) + '...');
	});

	afterAll(async () => {
		try {
			await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				method: 'DELETE',
				headers: { Authorization: `Bearer ${apiKey}` }
			});
		} catch {
			// Ignore cleanup errors
		}
		console.log('Test cleanup complete');
	});

	describe('Authentication', () => {
		it('should reject requests without API key', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`);
			expect(response.status).toBe(401);

			const data = await response.json();
			expect(data.error).toBe('Unauthorized');
		});

		it('should reject requests with invalid API key', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				headers: {
					Authorization: 'Bearer invalid_key'
				}
			});
			expect(response.status).toBe(401);

			const data = await response.json();
			expect(data.error).toBe('Unauthorized');
		});

		it('should reject requests with invalid API key format', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				headers: {
					Authorization: 'Bearer ak_invalid123'
				}
			});
			expect(response.status).toBe(401);

			const data = await response.json();
			expect(data.error).toBe('Invalid API Key');
		});
	});

	describe('POST /api/admin/users - Create User', () => {
		it('should create a new user', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					npub: testUserPubkey,
					preferredLanguage: 'ko',
					isAdmin: false
				})
			});

			expect(response.status).toBe(201);

			const user = await response.json();
			expect(user.npubHex).toBe(testUserPubkey);
			expect(user.preferredLanguage).toBe('ko');
			expect(user.isAdmin).toBe(false);
			expect(user.active).toBe(true);
		});

		it('should reject duplicate user creation', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					npub: testUserPubkey
				})
			});

			expect(response.status).toBe(409);

			const data = await response.json();
			expect(data.error).toBe('User with this npub already exists');
		});

		it('should reject invalid npub format', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					npub: 'invalid_pubkey'
				})
			});

			expect(response.status).toBe(400);
		});
	});

	describe('GET /api/admin/users - List Users', () => {
		it('should list all users', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users`, {
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});

			expect(response.status).toBe(200);

			const users = await response.json();
			expect(Array.isArray(users)).toBe(true);
			expect(users.length).toBeGreaterThanOrEqual(1);

			const testUser = users.find((u: any) => u.npubHex === testUserPubkey);
			expect(testUser).toBeDefined();
		});
	});

	describe('GET /api/admin/users/:pubkey - Get User', () => {
		it('should get a user by pubkey', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});

			expect(response.status).toBe(200);

			const user = await response.json();
			expect(user.npubHex).toBe(testUserPubkey);
			expect(user.preferredLanguage).toBe('ko');
		});

		it('should return 404 for non-existent user', async () => {
			const fakeKey = '0'.repeat(64);
			const response = await fetch(`${BASE_URL}/api/admin/users/${fakeKey}`, {
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});

			expect(response.status).toBe(404);
		});
	});

	describe('PUT /api/admin/users/:pubkey - Update User', () => {
		it('should update user preferences', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					preferredLanguage: 'ja',
					active: false
				})
			});

			expect(response.status).toBe(200);

			const user = await response.json();
			expect(user.preferredLanguage).toBe('ja');
			expect(user.active).toBe(false);
		});

		it('should update admin status', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					isAdmin: true,
					active: true
				})
			});

			expect(response.status).toBe(200);

			const user = await response.json();
			expect(user.isAdmin).toBe(true);
			expect(user.active).toBe(true);
		});

		it('should return 404 for non-existent user', async () => {
			const fakeKey = '0'.repeat(64);
			const response = await fetch(`${BASE_URL}/api/admin/users/${fakeKey}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey}`
				},
				body: JSON.stringify({
					preferredLanguage: 'en'
				})
			});

			expect(response.status).toBe(404);
		});
	});

	describe('DELETE /api/admin/users/:pubkey - Delete User', () => {
		it('should delete a user', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				method: 'DELETE',
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});

			expect(response.status).toBe(204);

			const checkResponse = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});
			expect(checkResponse.status).toBe(404);
		});

		it('should return 404 for already deleted user', async () => {
			const response = await fetch(`${BASE_URL}/api/admin/users/${testUserPubkey}`, {
				method: 'DELETE',
				headers: {
					Authorization: `Bearer ${apiKey}`
				}
			});

			expect(response.status).toBe(404);
		});
	});
});
