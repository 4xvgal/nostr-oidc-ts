import { nip19 } from 'nostr-tools';
import { ADMIN_PUBKEY } from '$env/static/private';
import { userService } from './services/user.service';

let initialized = false;

function parsePubkey(input: string): string | null {
	// Already hex format
	if (/^[0-9a-fA-F]{64}$/.test(input)) {
		return input.toLowerCase();
	}

	// npub format
	if (input.startsWith('npub1')) {
		try {
			const decoded = nip19.decode(input);
			if (decoded.type === 'npub') {
				return decoded.data;
			}
		} catch {
			return null;
		}
	}

	return null;
}

export async function initializeServer() {
	if (initialized) return;
	initialized = true;

	try {
		console.log('[init] Starting server initialization...');

		const adminPubkeyInput = ADMIN_PUBKEY;
		console.log('[init] ADMIN_PUBKEY from env:', adminPubkeyInput ? adminPubkeyInput.substring(0, 20) + '...' : 'not set');

		if (adminPubkeyInput) {
			const adminPubkey = parsePubkey(adminPubkeyInput);
			console.log('[init] Parsed pubkey (hex):', adminPubkey);

			if (!adminPubkey) {
				console.error('[init] ADMIN_PUBKEY must be a 64-character hex string or npub format');
				return;
			}

			const existing = await userService.findByNpub(adminPubkey);

			if (!existing) {
				console.log('[init] Creating admin user from ADMIN_PUBKEY...');
				await userService.create({
					npub: adminPubkey,
					isAdmin: true
				});
				console.log('[init] Admin user created successfully');
			} else if (!existing.isAdmin) {
				console.log('[init] Updating existing user to admin...');
				await userService.update(existing.id, { isAdmin: true });
				console.log('[init] User updated to admin');
			} else {
				console.log('[init] Admin user already exists');
			}
		} else {
			const admins = await userService.listAdmins();
			if (admins.length === 0) {
				console.warn('[init] No ADMIN_PUBKEY set and no admin users exist!');
				console.warn('[init] Set ADMIN_PUBKEY in .env to create an admin user');
			}
		}

		console.log('[init] Server initialization complete');
	} catch (error) {
		console.error('[init] Error during initialization:', error);
	}
}
