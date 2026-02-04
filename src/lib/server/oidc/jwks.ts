/**
 * JWKS (JSON Web Key Set) Management
 * Generates and persists RSA and EC keys for signing tokens
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { generateKeyPairSync, createPrivateKey, createPublicKey } from 'crypto';
import { join } from 'path';

const DATA_DIR = process.env.DATA_DIR || './data';
const JWKS_FILE = join(DATA_DIR, 'jwks.json');

interface JWK {
	kty: string;
	kid: string;
	use: string;
	alg: string;
	// RSA fields
	n?: string;
	e?: string;
	d?: string;
	p?: string;
	q?: string;
	dp?: string;
	dq?: string;
	qi?: string;
	// EC fields
	crv?: string;
	x?: string;
	y?: string;
}

interface JWKS {
	keys: JWK[];
}

function generateKeyId(): string {
	return `sig-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
}

function generateRSAKeyPair(): { publicKey: JWK; privateKey: JWK } {
	const { publicKey, privateKey } = generateKeyPairSync('rsa', {
		modulusLength: 2048,
		publicKeyEncoding: { type: 'spki', format: 'pem' },
		privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
	});

	const kid = generateKeyId();

	// Convert PEM to JWK format
	const pubKeyObj = createPublicKey(publicKey);
	const privKeyObj = createPrivateKey(privateKey);

	const pubJwk = pubKeyObj.export({ format: 'jwk' }) as JWK;
	const privJwk = privKeyObj.export({ format: 'jwk' }) as JWK;

	return {
		publicKey: {
			...pubJwk,
			kid,
			use: 'sig',
			alg: 'RS256'
		},
		privateKey: {
			...privJwk,
			kid,
			use: 'sig',
			alg: 'RS256'
		}
	};
}

function generateECKeyPair(): { publicKey: JWK; privateKey: JWK } {
	const { publicKey, privateKey } = generateKeyPairSync('ec', {
		namedCurve: 'P-256',
		publicKeyEncoding: { type: 'spki', format: 'pem' },
		privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
	});

	const kid = generateKeyId();

	// Convert PEM to JWK format
	const pubKeyObj = createPublicKey(publicKey);
	const privKeyObj = createPrivateKey(privateKey);

	const pubJwk = pubKeyObj.export({ format: 'jwk' }) as JWK;
	const privJwk = privKeyObj.export({ format: 'jwk' }) as JWK;

	return {
		publicKey: {
			...pubJwk,
			kid,
			use: 'sig',
			alg: 'ES256'
		},
		privateKey: {
			...privJwk,
			kid,
			use: 'sig',
			alg: 'ES256'
		}
	};
}

export function loadOrGenerateJWKS(): JWKS {
	// Ensure data directory exists
	if (!existsSync(DATA_DIR)) {
		mkdirSync(DATA_DIR, { recursive: true });
	}

	// Try to load existing JWKS
	if (existsSync(JWKS_FILE)) {
		try {
			const content = readFileSync(JWKS_FILE, 'utf-8');
			const jwks = JSON.parse(content) as JWKS;

			if (jwks.keys && jwks.keys.length > 0) {
				// Check if EC key exists, if not add one (migration for existing installations)
				const hasECKey = jwks.keys.some((key) => key.kty === 'EC' && key.alg === 'ES256');

				if (!hasECKey) {
					console.log('[jwks] Existing JWKS missing EC key, adding one...');
					const { privateKey: ecPrivateKey } = generateECKeyPair();
					jwks.keys.push(ecPrivateKey);

					// Save updated JWKS
					writeFileSync(JWKS_FILE, JSON.stringify(jwks, null, 2));
					console.log('[jwks] Added EC key to existing JWKS');
				}

				console.log('[jwks] Loaded JWKS with', jwks.keys.length, 'key(s)');
				return jwks;
			}
		} catch (error) {
			console.error('[jwks] Failed to load existing JWKS, generating new one:', error);
		}
	}

	// Generate new key pairs (both RSA and EC)
	console.log('[jwks] Generating new RSA and EC key pairs...');
	const { privateKey: rsaPrivateKey } = generateRSAKeyPair();
	const { privateKey: ecPrivateKey } = generateECKeyPair();

	const jwks: JWKS = {
		keys: [rsaPrivateKey, ecPrivateKey]
	};

	// Save to file
	writeFileSync(JWKS_FILE, JSON.stringify(jwks, null, 2));
	console.log('[jwks] Saved new JWKS to', JWKS_FILE);

	return jwks;
}

export function getPublicJWKS(jwks: JWKS): JWKS {
	// Return only public key components
	return {
		keys: jwks.keys.map((key) => {
			if (key.kty === 'EC') {
				// EC key public components
				return {
					kty: key.kty,
					kid: key.kid,
					use: key.use,
					alg: key.alg,
					crv: key.crv,
					x: key.x,
					y: key.y
				};
			} else {
				// RSA key public components
				return {
					kty: key.kty,
					kid: key.kid,
					use: key.use,
					alg: key.alg,
					n: key.n,
					e: key.e
				};
			}
		})
	};
}

export function getKeyByAlgorithm(jwks: JWKS, alg: 'ES256' | 'RS256'): JWK | undefined {
	return jwks.keys.find((key) => key.alg === alg);
}
