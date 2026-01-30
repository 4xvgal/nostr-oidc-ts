// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

interface NostrEvent {
	kind: number;
	created_at: number;
	tags: string[][];
	content: string;
	pubkey?: string;
	id?: string;
	sig?: string;
}

interface NostrExtension {
	getPublicKey(): Promise<string>;
	signEvent(event: NostrEvent): Promise<NostrEvent>;
	getRelays?(): Promise<Record<string, { read: boolean; write: boolean }>>;
	nip04?: {
		encrypt(pubkey: string, plaintext: string): Promise<string>;
		decrypt(pubkey: string, ciphertext: string): Promise<string>;
	};
}

declare global {
	interface Window {
		nostr?: NostrExtension;
	}

	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
