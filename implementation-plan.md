# Nostr-OIDC TypeScript Implementation Plan

## CONTEXT
- Source: Go-based OIDC provider with Nostr authentication
- Target: SvelteKit + Bun + SQLite (Drizzle ORM) + oidc-provider
- Reference: `requirements.md`, `typescript-redesign.md`

---

## PHASE_1: PROJECT_SETUP

### TASK_1.1: INIT_PROJECT
```bash
cd nostr-oidc && bun create svelte@latest . --template=skeleton --typescript
bun add -D drizzle-kit tailwindcss autoprefixer
bun add drizzle-orm better-sqlite3 oidc-provider nostr-tools zod
```

**FILES_TO_CREATE:**
- `package.json` - dependencies as specified in typescript-redesign.md section 10
- `drizzle.config.ts` - SQLite config pointing to `./data/nostr-oidc.db`
- `svelte.config.js` - adapter-node, alias `$lib`
- `vite.config.ts` - standard SvelteKit config
- `tailwind.config.js` - shadcn-svelte preset
- `.env` - `DATABASE_URL`, `OIDC_ISSUER`

**VALIDATION:** `bun run dev` starts without error

---

### TASK_1.2: SHADCN_SETUP
```bash
bunx shadcn-svelte@latest init
bunx shadcn-svelte@latest add button card input table alert dialog form label select
```

**FILES_TO_CREATE:**
- `src/lib/components/ui/button/` - Button component
- `src/lib/components/ui/card/` - Card component
- `src/lib/components/ui/input/` - Input component
- `src/lib/components/ui/table/` - Table component
- `src/lib/components/ui/alert/` - Alert component
- `src/app.css` - Tailwind imports + CSS variables

**VALIDATION:** Import `Button` from `$lib/components/ui/button` works

---

### TASK_1.3: DB_SCHEMA
**FILE:** `src/lib/server/db/schema.ts`

```typescript
// TABLES (exact schema from typescript-redesign.md section 3):
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),  // UUID
  npub: blob('npub').notNull().unique(),  // 32-byte
  preferredLanguage: text('preferred_language').default('en'),
  isAdmin: integer('is_admin', { mode: 'boolean' }).default(false),
  active: integer('active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }),
});

export const clients = sqliteTable('clients', {
  id: text('id').primaryKey(),
  secretHash: text('secret_hash').notNull(),
  redirectUris: text('redirect_uris', { mode: 'json' }).$type<string[]>(),
  grantTypes: text('grant_types', { mode: 'json' }).$type<string[]>(),
  responseTypes: text('response_types', { mode: 'json' }).$type<string[]>(),
  applicationType: text('application_type').default('web'),
  tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
});

export const authRequests = sqliteTable('auth_requests', { /* ... */ });
export const tokens = sqliteTable('tokens', { /* ... */ });
export const apiKeys = sqliteTable('api_keys', { /* ... */ });
export const configuration = sqliteTable('configuration', { /* ... */ });
export const deviceCodes = sqliteTable('device_codes', { /* ... */ });
```

**FILE:** `src/lib/server/db/index.ts`
```typescript
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

const sqlite = new Database(process.env.DATABASE_URL || './data/nostr-oidc.db');
export const db = drizzle(sqlite, { schema });
```

**RUN:** `bun run drizzle-kit generate:sqlite && bun run drizzle-kit push:sqlite`

**VALIDATION:** `SELECT * FROM users;` returns empty result

---

## PHASE_2: OIDC_PROVIDER

### TASK_2.1: OIDC_ADAPTER
**FILE:** `src/lib/server/oidc/adapter.ts`

```typescript
// Implement oidc-provider Adapter interface
// Methods required:
// - upsert(id, payload, expiresIn)
// - find(id)
// - findByUserCode(userCode) - for device flow
// - findByUid(uid) - for interactions
// - consume(id)
// - destroy(id)
// - revokeByGrantId(grantId)

export function createAdapter(name: string) {
  // name = 'AccessToken' | 'RefreshToken' | 'AuthorizationCode' | 'DeviceCode' | ...
  // Map to tokens table with `kind` column
  return {
    async upsert(id: string, payload: object, expiresIn: number) {
      // INSERT OR REPLACE INTO tokens
    },
    async find(id: string) {
      // SELECT FROM tokens WHERE id = ? AND kind = ?
    },
    // ... other methods
  };
}
```

**VALIDATION:** Unit test adapter CRUD operations

---

### TASK_2.2: OIDC_PROVIDER_CONFIG
**FILE:** `src/lib/server/oidc/provider.ts`

```typescript
import Provider from 'oidc-provider';
import { createAdapter } from './adapter';
import { userService } from '../services/user.service';

export function createOIDCProvider(issuer: string) {
  return new Provider(issuer, {
    adapter: createAdapter,
    pkce: { required: () => true, methods: ['S256'] },
    features: {
      devInteractions: { enabled: false },
      deviceFlow: { enabled: true },
      revocation: { enabled: true },
      introspection: { enabled: true },
    },
    ttl: {
      AccessToken: 5 * 60,       // 5 min
      RefreshToken: 5 * 60 * 60, // 5 hours
      IdToken: 60 * 60,          // 1 hour
      DeviceCode: 5 * 60,        // 5 min
    },
    scopes: ['openid', 'profile', 'email', 'offline_access'],
    findAccount: async (ctx, id) => { /* return user from DB */ },
    interactions: { url: (ctx, interaction) => `/login?uid=${interaction.uid}` },
  });
}
```

**VALIDATION:** GET `/.well-known/openid-configuration` returns valid JSON

---

### TASK_2.3: OIDC_ROUTES
**FILE:** `src/routes/oidc/[...path]/+server.ts`

```typescript
import type { RequestHandler } from './$types';
import { provider } from '$lib/server/oidc/provider';

// Delegate all OIDC routes to oidc-provider
export const GET: RequestHandler = async ({ request }) => {
  return provider.callback()(request);
};

export const POST: RequestHandler = async ({ request }) => {
  return provider.callback()(request);
};
```

**ENDPOINTS_EXPOSED:**
- `GET/POST /oidc/authorize`
- `POST /oidc/token`
- `GET /oidc/userinfo`
- `POST /oidc/revoke`
- `POST /oidc/introspect`
- `GET /oidc/end_session`
- `POST /oidc/device/authorization`

**VALIDATION:** Authorization code flow completes with test client

---

## PHASE_3: NOSTR_AUTH

### TASK_3.1: NOSTR_VERIFY
**FILE:** `src/lib/server/nostr/verify.ts`

```typescript
import { verifyEvent } from 'nostr-tools';
import type { Event } from 'nostr-tools';

export function verifyNostrSignature(event: Event): boolean {
  return verifyEvent(event);
}

export function extractPubkey(event: Event): string {
  return event.pubkey; // 32-byte hex
}

export function pubkeyToBytes(hex: string): Uint8Array {
  return new Uint8Array(hex.match(/.{1,2}/g)!.map(b => parseInt(b, 16)));
}
```

**VALIDATION:** `verifyNostrSignature(validEvent)` returns true

---

### TASK_3.2: LOGIN_SERVER
**FILE:** `src/routes/login/+page.server.ts`

```typescript
export const load: PageServerLoad = async ({ url, locals }) => {
  const uid = url.searchParams.get('uid');
  const interaction = await locals.oidc.interactionDetails(uid);
  return { uid, prompt: interaction.prompt };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    // 1. Parse event JSON from form
    // 2. verifyNostrSignature(event)
    // 3. userService.findByNpub(pubkey)
    // 4. If !user:
    //    - config.registrationType === 'manual' -> fail(403, 'User not registered')
    //    - config.registrationType === 'open':
    //      - vertexChecker.hasEnoughReputation(pubkey) -> auto-register
    //      - else fail(403, 'Not enough web of trust')
    // 5. locals.oidc.interactionFinished(uid, { accountId: user.id })
    // 6. redirect to callback
  }
};
```

**VALIDATION:** Login with Nostr extension completes authorization

---

### TASK_3.3: LOGIN_UI
**FILE:** `src/routes/login/+page.svelte`

```svelte
<script lang="ts">
  // 1. Call window.nostr.signEvent() on button click
  // 2. Submit signed event JSON via form
  // 3. Show error from form?.error
</script>

<Card>
  <CardHeader><CardTitle>Login with Nostr</CardTitle></CardHeader>
  <CardContent>
    {#if form?.error}<Alert variant="destructive">{form.error}</Alert>{/if}
    <form method="POST">
      <input type="hidden" name="uid" value={data.uid} />
      <input type="hidden" name="event" bind:value={eventJson} />
      <Button on:click={signWithNostr}>Sign with Nostr Extension</Button>
    </form>
  </CardContent>
</Card>
```

**VALIDATION:** UI renders, Nostr extension popup appears on click

---

### TASK_3.4: VERTEX_WOT
**FILE:** `src/lib/server/vertex/checker.ts`

```typescript
const VERTEX_RELAY = 'wss://relay.vertexlab.io';
const QUERY_KIND = 5312;
const RESPONSE_KIND = 6312;

export class VertexChecker {
  constructor(private adminSecretKey: Uint8Array) {}

  async hasEnoughReputation(npubHex: string): Promise<boolean> {
    // 1. Create kind 5312 event with ['param', 'target', npubHex]
    // 2. Sign with adminSecretKey
    // 3. Publish to VERTEX_RELAY
    // 4. Subscribe for kind 6312/7000 response
    // 5. Parse response.content JSON, check rank > 0
    // 6. Return boolean
  }
}
```

**VALIDATION:** `hasEnoughReputation(knownGoodNpub)` returns true

---

## PHASE_4: SERVICES

### TASK_4.1: USER_SERVICE
**FILE:** `src/lib/server/services/user.service.ts`

```typescript
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export const userService = {
  async create(data: { npub: string; preferredLanguage?: string; isAdmin?: boolean }) {
    const id = randomUUID();
    await db.insert(users).values({ id, npub: pubkeyToBytes(data.npub), ...data });
    return this.findById(id);
  },

  async findById(id: string) {
    return db.query.users.findFirst({ where: eq(users.id, id) });
  },

  async findByNpub(npubHex: string) {
    return db.query.users.findFirst({ where: eq(users.npub, pubkeyToBytes(npubHex)) });
  },

  async update(id: string, data: Partial<{ preferredLanguage: string; isAdmin: boolean; active: boolean }>) {
    await db.update(users).set(data).where(eq(users.id, id));
  },

  async delete(id: string) {
    await db.delete(users).where(eq(users.id, id));
  },

  async list() {
    return db.select().from(users);
  },

  async listAdmins() {
    return db.select().from(users).where(eq(users.isAdmin, true));
  },
};
```

**VALIDATION:** CRUD operations work via unit tests

---

### TASK_4.2: CLIENT_SERVICE
**FILE:** `src/lib/server/services/client.service.ts`

```typescript
// Methods:
// - create(data) -> generate ID, hash secret, store
// - findById(id) -> return client metadata for oidc-provider
// - update(id, data)
// - delete(id)
// - list() -> exclude admin client
// - validateSecret(id, secret) -> compare hash
```

**VALIDATION:** Create client, verify secret hash matches

---

### TASK_4.3: CONFIG_SERVICE
**FILE:** `src/lib/server/services/config.service.ts`

```typescript
// Methods:
// - get() -> return config (singleton row id=1)
// - update(data) -> maxClients, maxUsers, registrationType
// - getNsec() -> decrypt nsecEncrypted with encryptionKey
// - setNsec(nsec) -> encrypt and store
```

**VALIDATION:** Update registrationType, verify persisted

---

### TASK_4.4: APIKEY_SERVICE
**FILE:** `src/lib/server/auth/api-key.ts`

```typescript
// Key format: 'ak_' + 48 hex chars (192-bit)
// Methods:
// - create(label, createdBy) -> { id, fullKey (show once), keyPrefix }
// - validate(key) -> hash and compare, update lastUsedAt
// - list(createdBy?) -> return all keys (no hash)
// - delete(id)
// - deactivate(id)
```

**VALIDATION:** Create key, validate same key, fail on invalid key

---

## PHASE_5: ADMIN_UI

### TASK_5.1: ADMIN_LAYOUT
**FILE:** `src/routes/admin/+layout.server.ts`

```typescript
export const load: PageServerLoad = async ({ locals, url }) => {
  // Skip auth check for /admin/login
  if (url.pathname === '/admin/login') return {};

  // Check session cookie or OIDC token
  const user = await locals.getUser();
  if (!user || !user.isAdmin) {
    throw redirect(303, '/admin/login');
  }
  return { user };
};
```

**FILE:** `src/routes/admin/+layout.svelte`
- Sidebar navigation (Users, Clients, API Keys, Settings)
- User dropdown (logout)

**VALIDATION:** Unauthenticated access redirects to /admin/login

---

### TASK_5.2: ADMIN_LOGIN
**FILE:** `src/routes/admin/login/+page.svelte`

```svelte
<!-- Reuse Nostr login, but check isAdmin after auth -->
<Button on:click={() => window.location.href = '/oidc/authorize?...'}>
  Login with Nostr
</Button>
```

**FILE:** `src/routes/admin/oidc/callback/+server.ts`
- Exchange code for tokens
- Verify user.isAdmin
- Set session cookie
- Redirect to /admin

**VALIDATION:** Admin login flow works, non-admin rejected

---

### TASK_5.3: USERS_CRUD
**FILES:**
- `src/routes/admin/users/+page.svelte` - Table listing all users
- `src/routes/admin/users/+page.server.ts` - load: userService.list()
- `src/routes/admin/users/new/+page.svelte` - Form: npub, language, isAdmin
- `src/routes/admin/users/new/+page.server.ts` - actions.create
- `src/routes/admin/users/[id]/+page.svelte` - Edit form
- `src/routes/admin/users/[id]/+page.server.ts` - load, actions.update, actions.delete

**UI_ELEMENTS:**
- Table: ID, Npub (truncated), Language, Admin badge, Active badge, Actions
- Form: Input(npub), Select(language), Checkbox(isAdmin), Checkbox(active)

**VALIDATION:** Create, edit, delete user via UI

---

### TASK_5.4: CLIENTS_CRUD
**FILES:**
- `src/routes/admin/clients/+page.svelte`
- `src/routes/admin/clients/+page.server.ts`
- `src/routes/admin/clients/new/+page.svelte`
- `src/routes/admin/clients/[id]/+page.svelte`

**FORM_FIELDS:**
- ID (auto-generated or custom)
- Redirect URIs (multi-input)
- Grant Types (multi-select: authorization_code, refresh_token, device_code)
- Response Types (multi-select: code)
- Application Type (select: web, native)
- Token Endpoint Auth Method (select: none, client_secret_basic, client_secret_post)

**VALIDATION:** Create client, secret shown once, can update redirect URIs

---

### TASK_5.5: APIKEYS_PAGE
**FILE:** `src/routes/admin/apikeys/+page.svelte`

```svelte
<!-- List: Label, Prefix, Created, Last Used, Actions -->
<!-- Create dialog: Label input -> show full key once -->
<!-- Delete confirmation dialog -->
```

**FILE:** `src/routes/admin/apikeys/+page.server.ts`
- load: apiKeyService.list()
- actions.create, actions.delete

**VALIDATION:** Create API key, full key displayed, can delete

---

### TASK_5.6: SETTINGS_PAGE
**FILE:** `src/routes/admin/settings/+page.svelte`

**FORM_FIELDS:**
- Max Clients (number input)
- Max Users (number input)
- Registration Type (select: manual, open)
- Admin Nsec (password input, for Vertex)

**FILE:** `src/routes/admin/settings/+page.server.ts`
- load: configService.get()
- actions.update

**VALIDATION:** Update registration type, verify behavior changes

---

## PHASE_6: REST_API

### TASK_6.1: API_MIDDLEWARE
**FILE:** `src/hooks.server.ts`

```typescript
export const handle: Handle = async ({ event, resolve }) => {
  // For /api/admin/* routes:
  if (event.url.pathname.startsWith('/api/admin/')) {
    const authHeader = event.request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ak_')) {
      return new Response('Unauthorized', { status: 401 });
    }
    const key = authHeader.slice(7);
    const valid = await apiKeyService.validate(key);
    if (!valid) {
      return new Response('Invalid API Key', { status: 401 });
    }
  }
  return resolve(event);
};
```

**VALIDATION:** API call without key returns 401, with valid key returns 200

---

### TASK_6.2: USERS_API
**FILE:** `src/routes/api/admin/users/+server.ts`

```typescript
export const GET: RequestHandler = async () => {
  const users = await userService.list();
  return json(users);
};

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  // Validate with Zod
  const user = await userService.create(body);
  return json(user, { status: 201 });
};
```

**FILE:** `src/routes/api/admin/users/[pubkey]/+server.ts`

```typescript
export const GET: RequestHandler = async ({ params }) => {
  const user = await userService.findByNpub(params.pubkey);
  if (!user) return new Response('Not Found', { status: 404 });
  return json(user);
};

export const PUT: RequestHandler = async ({ params, request }) => {
  const body = await request.json();
  await userService.updateByNpub(params.pubkey, body);
  return json({ success: true });
};

export const DELETE: RequestHandler = async ({ params }) => {
  await userService.deleteByNpub(params.pubkey);
  return new Response(null, { status: 204 });
};
```

**VALIDATION:** curl commands work with API key header

---

### TASK_6.3: ZOD_SCHEMAS
**FILE:** `src/lib/schemas/user.ts`

```typescript
import { z } from 'zod';

export const createUserSchema = z.object({
  npub: z.string().length(64).regex(/^[0-9a-f]+$/),
  preferredLanguage: z.string().default('en'),
  isAdmin: z.boolean().default(false),
  active: z.boolean().default(true),
});

export const updateUserSchema = createUserSchema.partial().omit({ npub: true });
```

**FILE:** `src/lib/schemas/client.ts`
**FILE:** `src/lib/schemas/config.ts`

**VALIDATION:** Invalid input returns 400 with Zod error details

---

## PHASE_7: DEVICE_FLOW

### TASK_7.1: DEVICE_AUTH_ENDPOINT
Handled by oidc-provider automatically at `POST /oidc/device/authorization`

**Response:**
```json
{
  "device_code": "...",
  "user_code": "ABCD-EFGH",
  "verification_uri": "http://localhost:3000/device",
  "expires_in": 300
}
```

**VALIDATION:** POST returns device_code and user_code

---

### TASK_7.2: DEVICE_UI
**FILE:** `src/routes/device/+page.svelte`

```svelte
<!-- Input for user_code if not in URL -->
<!-- Display client info -->
<!-- Approve/Deny buttons -->
<!-- Nostr signature required to approve -->
```

**FILE:** `src/routes/device/+page.server.ts`

```typescript
export const load: PageServerLoad = async ({ url }) => {
  const userCode = url.searchParams.get('user_code');
  if (!userCode) return { needsCode: true };

  const device = await oidcAdapter.findByUserCode(userCode);
  if (!device) return { error: 'Invalid code' };

  return { userCode, clientId: device.clientId, scopes: device.scopes };
};

export const actions: Actions = {
  approve: async ({ request }) => {
    // Verify Nostr signature
    // Update device code status to 'approved'
    // Set subject to user.id
  },
  deny: async ({ request }) => {
    // Update device code status to 'denied'
  }
};
```

**VALIDATION:** Device flow e2e: request code, enter on UI, approve, poll gets tokens

---

## DEPENDENCY_GRAPH

```
PHASE_1 (Setup)
    └── TASK_1.1 (Init)
          └── TASK_1.2 (Shadcn)
                └── TASK_1.3 (DB Schema)

PHASE_2 (OIDC) depends on PHASE_1
    └── TASK_2.1 (Adapter) depends on TASK_1.3
          └── TASK_2.2 (Provider) depends on TASK_2.1
                └── TASK_2.3 (Routes) depends on TASK_2.2

PHASE_3 (Nostr) depends on PHASE_2
    └── TASK_3.1 (Verify) - standalone
    └── TASK_3.2 (Login Server) depends on TASK_2.3, TASK_3.1, TASK_4.1
    └── TASK_3.3 (Login UI) depends on TASK_3.2
    └── TASK_3.4 (Vertex) depends on TASK_3.1

PHASE_4 (Services) depends on PHASE_1
    └── TASK_4.1 (User) depends on TASK_1.3
    └── TASK_4.2 (Client) depends on TASK_1.3
    └── TASK_4.3 (Config) depends on TASK_1.3
    └── TASK_4.4 (APIKey) depends on TASK_1.3

PHASE_5 (Admin UI) depends on PHASE_3, PHASE_4
    └── TASK_5.1 (Layout) depends on TASK_4.1
    └── TASK_5.2 (Login) depends on TASK_5.1, TASK_2.3
    └── TASK_5.3 (Users) depends on TASK_5.1, TASK_4.1
    └── TASK_5.4 (Clients) depends on TASK_5.1, TASK_4.2
    └── TASK_5.5 (APIKeys) depends on TASK_5.1, TASK_4.4
    └── TASK_5.6 (Settings) depends on TASK_5.1, TASK_4.3

PHASE_6 (REST API) depends on PHASE_4
    └── TASK_6.1 (Middleware) depends on TASK_4.4
    └── TASK_6.2 (Users API) depends on TASK_6.1, TASK_4.1
    └── TASK_6.3 (Zod) - standalone, used by TASK_6.2

PHASE_7 (Device) depends on PHASE_2, PHASE_3
    └── TASK_7.1 (Endpoint) - handled by oidc-provider
    └── TASK_7.2 (UI) depends on TASK_2.3, TASK_3.1
```

---

## EXECUTION_ORDER

```
1. TASK_1.1 -> TASK_1.2 -> TASK_1.3
2. TASK_4.1, TASK_4.2, TASK_4.3, TASK_4.4 (parallel)
3. TASK_2.1 -> TASK_2.2 -> TASK_2.3
4. TASK_3.1 -> TASK_3.4 (parallel with TASK_3.2 prep)
5. TASK_3.2 -> TASK_3.3
6. TASK_6.3 -> TASK_6.1 -> TASK_6.2
7. TASK_5.1 -> TASK_5.2 -> TASK_5.3, TASK_5.4, TASK_5.5, TASK_5.6 (parallel)
8. TASK_7.2
```

---

## TESTING_CHECKLIST

- [ ] `bun run dev` starts without error
- [ ] `GET /.well-known/openid-configuration` returns valid discovery doc
- [ ] Authorization code flow with PKCE completes
- [ ] Nostr extension login works
- [ ] User auto-registration in open mode with WoT check
- [ ] User rejection in manual mode for unknown npub
- [ ] Admin UI accessible only to admin users
- [ ] CRUD operations for Users, Clients, API Keys
- [ ] REST API responds correctly with valid API key
- [ ] REST API returns 401 without/invalid API key
- [ ] Device flow: request -> user approval -> token polling
- [ ] Token refresh works
- [ ] Token revocation works
