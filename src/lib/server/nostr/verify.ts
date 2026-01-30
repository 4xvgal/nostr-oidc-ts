import { verifySignature, validateEvent } from 'nostr-tools';
import type { Event } from 'nostr-tools';

export interface NostrAuthEvent extends Event {
	kind: number;
	pubkey: string;
	created_at: number;
	content: string;
	tags: string[][];
	sig: string;
}

export function verifyNostrSignature(event: Event): boolean {
	try {
		const isValid = validateEvent(event);
		if (!isValid) return false;

		return verifySignature(event);
	} catch {
		return false;
	}
}

export function extractPubkey(event: Event): string {
	return event.pubkey;
}

export function pubkeyToBytes(hex: string): Buffer {
	return Buffer.from(hex, 'hex');
}

export function bytesToPubkey(bytes: Buffer): string {
	return bytes.toString('hex');
}

export function isValidEventTimestamp(event: Event, maxAgeSeconds: number = 300): boolean {
	const now = Math.floor(Date.now() / 1000);
	const eventTime = event.created_at;
	return Math.abs(now - eventTime) <= maxAgeSeconds;
}

export function verifyAuthEvent(
	event: Event,
	expectedChallenge?: string
): { valid: boolean; pubkey?: string; error?: string } {
	if (event.kind !== 22242) {
		return { valid: false, error: 'Invalid event kind. Expected 22242.' };
	}

	if (!verifyNostrSignature(event)) {
		return { valid: false, error: 'Invalid signature.' };
	}

	if (!isValidEventTimestamp(event)) {
		return { valid: false, error: 'Event timestamp too old or in the future.' };
	}

	if (expectedChallenge) {
		const challengeTag = event.tags.find((tag) => tag[0] === 'challenge');
		if (!challengeTag || challengeTag[1] !== expectedChallenge) {
			return { valid: false, error: 'Challenge mismatch.' };
		}
	}

	return { valid: true, pubkey: event.pubkey };
}

export function createAuthChallenge(): string {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
}
