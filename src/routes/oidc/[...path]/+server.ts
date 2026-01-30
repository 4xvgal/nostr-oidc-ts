import type { RequestHandler } from './$types';
import { getProvider } from '$lib/server/oidc/provider';

async function handleOIDCRequest(request: Request, pathSuffix: string): Promise<Response> {
	const provider = await getProvider();

	const url = new URL(request.url);
	const path = `/oidc/${pathSuffix}`;

	const headers: Record<string, string> = {};
	request.headers.forEach((value, key) => {
		headers[key] = value;
	});

	// Parse body based on content-type
	let parsedBody: Record<string, any> | undefined;
	let rawBody: string | null = null;

	if (request.method !== 'GET' && request.method !== 'HEAD') {
		const contentType = request.headers.get('content-type') || '';
		rawBody = await request.text();

		if (contentType.includes('application/x-www-form-urlencoded')) {
			parsedBody = Object.fromEntries(new URLSearchParams(rawBody));
		} else if (contentType.includes('application/json')) {
			try {
				parsedBody = JSON.parse(rawBody);
			} catch {
				parsedBody = {};
			}
		}
	}

	return new Promise((resolve) => {
		const mockReq = {
			method: request.method,
			url: path + url.search,
			headers,
			body: parsedBody, // Pre-parsed body for oidc-provider
			socket: { encrypted: url.protocol === 'https:' },
			connection: { encrypted: url.protocol === 'https:' },
			on: (event: string, handler: (chunk?: Buffer) => void) => {
				if (event === 'data' && rawBody) {
					handler(Buffer.from(rawBody));
				}
				if (event === 'end') {
					handler();
				}
			}
		};

		let responseStatus = 200;
		const responseHeaders: Record<string, string | string[]> = {};
		const chunks: Buffer[] = [];

		const mockRes = {
			statusCode: 200,
			setHeader: (name: string, value: string | string[]) => {
				responseHeaders[name.toLowerCase()] = value;
			},
			getHeader: (name: string) => responseHeaders[name.toLowerCase()],
			removeHeader: (name: string) => {
				delete responseHeaders[name.toLowerCase()];
			},
			writeHead: (status: number, headers?: Record<string, string | string[]>) => {
				responseStatus = status;
				if (headers) {
					Object.entries(headers).forEach(([key, value]) => {
						responseHeaders[key.toLowerCase()] = value;
					});
				}
			},
			write: (chunk: string | Buffer) => {
				chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
			},
			end: (chunk?: string | Buffer) => {
				if (chunk) {
					chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
				}

				const resHeaders = new Headers();
				Object.entries(responseHeaders).forEach(([key, value]) => {
					if (Array.isArray(value)) {
						value.forEach((v) => resHeaders.append(key, v));
					} else {
						resHeaders.set(key, value);
					}
				});

				resolve(
					new Response(Buffer.concat(chunks), {
						status: responseStatus,
						headers: resHeaders
					})
				);
			}
		};

		Object.defineProperty(mockRes, 'statusCode', {
			get: () => responseStatus,
			set: (val: number) => {
				responseStatus = val;
			}
		});

		provider.callback()(mockReq as any, mockRes as any);
	});
}

export const GET: RequestHandler = async ({ request, params }) => {
	return handleOIDCRequest(request, params.path || '');
};

export const POST: RequestHandler = async ({ request, params }) => {
	return handleOIDCRequest(request, params.path || '');
};
