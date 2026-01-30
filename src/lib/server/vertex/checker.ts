import { getEventHash, signEvent, type Event } from 'nostr-tools';
import WebSocket from 'ws';

const VERTEX_RELAY = 'wss://relay.vertexlab.io';
const QUERY_KIND = 5312;
const RESPONSE_KIND = 6312;
const ERROR_KIND = 7000;
const TIMEOUT_MS = 30000;

interface VertexResponse {
	rank: number;
	source: string;
	target: string;
}

export class VertexChecker {
	private adminSecretKey: Uint8Array;
	private adminPubkey: string;

	constructor(adminSecretKey: Uint8Array, adminPubkey: string) {
		this.adminSecretKey = adminSecretKey;
		this.adminPubkey = adminPubkey;
	}

	async hasEnoughReputation(targetNpubHex: string): Promise<boolean> {
		try {
			const response = await this.queryVertex(targetNpubHex);
			return response !== null && response.rank > 0;
		} catch (error) {
			console.error('Vertex check failed:', error);
			return false;
		}
	}

	private async queryVertex(targetNpubHex: string): Promise<VertexResponse | null> {
		return new Promise((resolve, reject) => {
			const ws = new WebSocket(VERTEX_RELAY);
			let timeoutId: ReturnType<typeof setTimeout>;

			const cleanup = () => {
				clearTimeout(timeoutId);
				if (ws.readyState === WebSocket.OPEN) {
					ws.close();
				}
			};

			timeoutId = setTimeout(() => {
				cleanup();
				reject(new Error('Vertex query timeout'));
			}, TIMEOUT_MS);

			ws.on('open', async () => {
				try {
					const queryEvent = await this.createQueryEvent(targetNpubHex);

					const subscriptionId = crypto.randomUUID().substring(0, 8);
					ws.send(
						JSON.stringify([
							'REQ',
							subscriptionId,
							{
								kinds: [RESPONSE_KIND, ERROR_KIND],
								'#e': [queryEvent.id],
								limit: 1
							}
						])
					);

					ws.send(JSON.stringify(['EVENT', queryEvent]));
				} catch (err) {
					cleanup();
					reject(err);
				}
			});

			ws.on('message', (data: Buffer) => {
				try {
					const message = JSON.parse(data.toString());

					if (message[0] === 'EVENT') {
						const event = message[2] as Event;

						if (event.kind === ERROR_KIND) {
							cleanup();
							resolve(null);
							return;
						}

						if (event.kind === RESPONSE_KIND) {
							try {
								const content = JSON.parse(event.content) as VertexResponse;
								cleanup();
								resolve(content);
							} catch {
								cleanup();
								resolve(null);
							}
						}
					}
				} catch {
					// Ignore parse errors for other message types
				}
			});

			ws.on('error', (err) => {
				cleanup();
				reject(err);
			});

			ws.on('close', () => {
				clearTimeout(timeoutId);
			});
		});
	}

	private async createQueryEvent(targetNpubHex: string): Promise<Event> {
		const event: Omit<Event, 'id' | 'sig'> & { id?: string; sig?: string } = {
			kind: QUERY_KIND,
			pubkey: this.adminPubkey,
			created_at: Math.floor(Date.now() / 1000),
			tags: [
				['param', 'target', targetNpubHex],
				['param', 'source', this.adminPubkey]
			],
			content: ''
		};

		event.id = getEventHash(event as Event);
		event.sig = signEvent(event as Event, Buffer.from(this.adminSecretKey).toString('hex'));

		return event as Event;
	}
}

export function createVertexChecker(
	adminSecretKey: Uint8Array,
	adminPubkey: string
): VertexChecker {
	return new VertexChecker(adminSecretKey, adminPubkey);
}
