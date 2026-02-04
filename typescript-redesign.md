# Nostr-OIDC TypeScript 재설계

## 1. 기술 스택

| 레이어 | 기술 |
|--------|------|
| Runtime | Bun |
| Framework | SvelteKit |
| UI | Shadcn-Svelte + Tailwind |
| DB | SQLite (Drizzle ORM) |
| OIDC | `oidc-provider` (node-oidc-provider) |
| Nostr | `nostr-tools` |
| Validation | Zod |
| Auth | Custom Nostr Signature + OIDC |

---

## 2. 프로젝트 구조

```
nostr-oidc/
├── package.json
├── bun.lockb
├── drizzle.config.ts
├── svelte.config.js
├── vite.config.ts
├── tailwind.config.js
│
├── src/
│   ├── app.html
│   ├── app.css
│   │
│   ├── lib/
│   │   ├── components/         # Shadcn-Svelte 컴포넌트
│   │   │   └── ui/
│   │   │       ├── button/
│   │   │       ├── card/
│   │   │       ├── input/
│   │   │       ├── table/
│   │   │       └── ...
│   │   │
│   │   ├── server/             # 서버 전용 코드
│   │   │   ├── db/
│   │   │   │   ├── index.ts        # DB 연결
│   │   │   │   ├── schema.ts       # Drizzle 스키마
│   │   │   │   └── migrations/
│   │   │   │
│   │   │   ├── oidc/
│   │   │   │   ├── provider.ts     # OIDC Provider 설정
│   │   │   │   ├── adapter.ts      # DB Adapter
│   │   │   │   └── claims.ts       # Custom claims
│   │   │   │
│   │   │   ├── nostr/
│   │   │   │   ├── verify.ts       # 서명 검증
│   │   │   │   └── keys.ts         # 키 유틸리티
│   │   │   │
│   │   │   ├── vertex/
│   │   │   │   └── checker.ts      # WoT 검증
│   │   │   │
│   │   │   ├── auth/
│   │   │   │   ├── session.ts      # 세션 관리
│   │   │   │   └── api-key.ts      # API 키 관리
│   │   │   │
│   │   │   └── services/
│   │   │       ├── user.service.ts
│   │   │       ├── client.service.ts
│   │   │       └── config.service.ts
│   │   │
│   │   ├── schemas/            # Zod 스키마 (공유)
│   │   │   ├── user.ts
│   │   │   ├── client.ts
│   │   │   └── config.ts
│   │   │
│   │   └── utils/
│   │       ├── crypto.ts
│   │       └── errors.ts
│   │
│   └── routes/
│       ├── +layout.svelte
│       ├── +page.svelte            # Landing
│       │
│       ├── login/
│       │   ├── +page.svelte        # 로그인 UI
│       │   └── +page.server.ts     # 로그인 처리
│       │
│       ├── oidc/                   # OIDC 엔드포인트
│       │   ├── [...path]/
│       │   │   └── +server.ts      # oidc-provider 위임
│       │   └── callback/
│       │       └── +server.ts
│       │
│       ├── device/
│       │   ├── +page.svelte
│       │   └── +page.server.ts
│       │
│       ├── admin/
│       │   ├── +layout.svelte      # Admin 레이아웃
│       │   ├── +layout.server.ts   # Auth 체크
│       │   ├── +page.svelte        # Dashboard
│       │   │
│       │   ├── login/
│       │   │   └── +page.svelte
│       │   │
│       │   ├── users/
│       │   │   ├── +page.svelte
│       │   │   ├── +page.server.ts
│       │   │   ├── [id]/
│       │   │   │   ├── +page.svelte
│       │   │   │   └── +page.server.ts
│       │   │   └── new/
│       │   │       └── +page.svelte
│       │   │
│       │   ├── clients/
│       │   │   ├── +page.svelte
│       │   │   ├── [id]/+page.svelte
│       │   │   └── new/+page.svelte
│       │   │
│       │   ├── apikeys/
│       │   │   └── +page.svelte
│       │   │
│       │   └── settings/
│       │       └── +page.svelte    # Configuration
│       │
│       └── api/
│           └── admin/
│               ├── users/
│               │   ├── +server.ts          # GET, POST
│               │   └── [pubkey]/+server.ts # GET, PUT, DELETE
│               ├── clients/
│               │   └── +server.ts
│               └── apikeys/
│                   └── +server.ts
│
├── static/
└── tests/
```

---

## 3. 데이터베이스 스키마 (Drizzle)

```typescript
// src/lib/server/db/schema.ts
import { sqliteTable, text, integer, blob } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  npub: blob('npub').notNull().unique(),  // 32-byte pubkey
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

export const authRequests = sqliteTable('auth_requests', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  scope: text('scope').notNull(),
  state: text('state'),
  nonce: text('nonce'),
  codeChallenge: text('code_challenge'),
  codeChallengeMethod: text('code_challenge_method'),
  userId: text('user_id'),
  done: integer('done', { mode: 'boolean' }).default(false),
  expiresAt: integer('expires_at', { mode: 'timestamp' }),
});

export const tokens = sqliteTable('tokens', {
  id: text('id').primaryKey(),
  grantId: text('grant_id'),
  kind: text('kind').notNull(), // 'AccessToken', 'RefreshToken', etc.
  payload: text('payload', { mode: 'json' }),
  expiresAt: integer('expires_at', { mode: 'timestamp' }),
  consumedAt: integer('consumed_at', { mode: 'timestamp' }),
});

export const apiKeys = sqliteTable('api_keys', {
  id: text('id').primaryKey(),
  label: text('label').notNull(),
  keyPrefix: text('key_prefix').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  createdBy: text('created_by').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }),
  lastUsedAt: integer('last_used_at', { mode: 'timestamp' }),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
});

export const configuration = sqliteTable('configuration', {
  id: integer('id').primaryKey().default(1),
  maxClients: integer('max_clients').default(5),
  maxUsers: integer('max_users').default(1000),
  registrationType: text('registration_type').default('manual'), // 'open' | 'manual'
  nsecEncrypted: blob('nsec_encrypted'),
  encryptionKey: blob('encryption_key'),
  updatedAt: integer('updated_at', { mode: 'timestamp' }),
});

export const deviceCodes = sqliteTable('device_codes', {
  deviceCode: text('device_code').primaryKey(),
  userCode: text('user_code').notNull().unique(),
  clientId: text('client_id').notNull(),
  scope: text('scope'),
  userId: text('user_id'),
  expiresAt: integer('expires_at', { mode: 'timestamp' }),
  status: text('status').default('pending'), // 'pending' | 'approved' | 'denied'
});
```

---

## 4. 핵심 모듈 설계

### 4.1 OIDC Provider (oidc-provider)

```typescript
// src/lib/server/oidc/provider.ts
import Provider from 'oidc-provider';
import { createAdapter } from './adapter';

export function createOIDCProvider(issuer: string) {
  const provider = new Provider(issuer, {
    adapter: createAdapter,

    clients: [], // DB에서 로드

    pkce: {
      required: () => true,
      methods: ['S256'],
    },

    features: {
      devInteractions: { enabled: false },
      deviceFlow: { enabled: true },
      revocation: { enabled: true },
      introspection: { enabled: true },
    },

    ttl: {
      AccessToken: 5 * 60,        // 5분
      RefreshToken: 5 * 60 * 60,  // 5시간
      IdToken: 60 * 60,           // 1시간
      DeviceCode: 5 * 60,         // 5분
    },

    scopes: ['openid', 'profile', 'email', 'offline_access'],

    claims: {
      openid: ['sub'],
      profile: ['preferred_username', 'locale'],
      email: ['email'],
    },

    findAccount: async (ctx, id) => {
      // DB에서 user 조회
      const user = await userService.findById(id);
      if (!user) return undefined;

      return {
        accountId: user.id,
        async claims() {
          return {
            sub: user.id,
            preferred_username: user.npubHex,
            locale: user.preferredLanguage,
            is_admin: user.isAdmin,
          };
        },
      };
    },

    interactions: {
      url: (ctx, interaction) => `/login?uid=${interaction.uid}`,
    },
  });

  return provider;
}
```

### 4.2 Nostr 서명 검증

```typescript
// src/lib/server/nostr/verify.ts
import { verifyEvent, getPublicKey } from 'nostr-tools';
import type { Event } from 'nostr-tools';

export function verifyNostrSignature(event: Event): boolean {
  return verifyEvent(event);
}

export function extractPubkeyFromEvent(event: Event): string {
  return event.pubkey;
}

export function pubkeyToBytes(pubkeyHex: string): Uint8Array {
  return new Uint8Array(
    pubkeyHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16))
  );
}
```

### 4.3 Vertex WoT 검증

```typescript
// src/lib/server/vertex/checker.ts
import { SimplePool, finalizeEvent, type Event } from 'nostr-tools';

const VERTEX_RELAY = 'wss://relay.vertexlab.io';
const VERTEX_QUERY_KIND = 5312;
const VERTEX_RESPONSE_KIND = 6312;

export class VertexChecker {
  private pool: SimplePool;
  private adminSecretKey: Uint8Array;

  constructor(nsecBytes: Uint8Array) {
    this.pool = new SimplePool();
    this.adminSecretKey = nsecBytes;
  }

  async hasEnoughReputation(npubHex: string): Promise<boolean> {
    const queryEvent = finalizeEvent({
      kind: VERTEX_QUERY_KIND,
      created_at: Math.floor(Date.now() / 1000),
      tags: [
        ['param', 'target', npubHex],
        ['param', 'limit', '1'],
      ],
      content: '',
    }, this.adminSecretKey);

    await this.pool.publish([VERTEX_RELAY], queryEvent);

    const responses = await this.pool.querySync(
      [VERTEX_RELAY],
      {
        kinds: [VERTEX_RESPONSE_KIND, 7000],
        '#e': [queryEvent.id],
      },
      { maxWait: 5000 }
    );

    for (const response of responses) {
      try {
        const result = JSON.parse(response.content);
        if (result.rank && result.rank > 0) {
          return true;
        }
      } catch {}
    }

    return false;
  }
}
```

### 4.4 로그인 플로우

```typescript
// src/routes/login/+page.server.ts
import type { Actions, PageServerLoad } from './$types';
import { verifyNostrSignature, extractPubkeyFromEvent } from '$lib/server/nostr/verify';
import { userService } from '$lib/server/services/user.service';
import { configService } from '$lib/server/services/config.service';
import { vertexChecker } from '$lib/server/vertex/checker';
import { fail, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
  const uid = url.searchParams.get('uid');
  // interaction 정보 로드
  return { uid };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    const formData = await request.formData();
    const eventJson = formData.get('event') as string;
    const uid = formData.get('uid') as string;

    const event = JSON.parse(eventJson);

    // 1. 서명 검증
    if (!verifyNostrSignature(event)) {
      return fail(400, { error: 'Invalid signature' });
    }

    const pubkey = extractPubkeyFromEvent(event);

    // 2. 사용자 조회
    let user = await userService.findByNpub(pubkey);

    if (!user) {
      // 3. 설정 확인
      const config = await configService.get();

      if (config.registrationType === 'manual') {
        return fail(403, {
          error: 'User not registered. Please contact the administrator.'
        });
      }

      // 4. Open 모드: WoT 검증
      const hasReputation = await vertexChecker.hasEnoughReputation(pubkey);
      if (!hasReputation) {
        return fail(403, {
          error: 'Your npub does not have enough web of trust'
        });
      }

      // 5. 자동 등록
      user = await userService.create({
        npub: pubkey,
        preferredLanguage: 'en',
        isAdmin: false,
        active: true,
      });
    }

    // 6. OIDC interaction 완료
    const result = await locals.oidc.interactionFinished(
      uid,
      { accountId: user.id },
      { mergeWithLastSubmission: false }
    );

    throw redirect(303, result.redirectTo);
  },
};
```

---

## 5. UI 컴포넌트 (Shadcn-Svelte)

### 5.1 로그인 페이지

```svelte
<!-- src/routes/login/+page.svelte -->
<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { Card } from '$lib/components/ui/card';
  import { Alert } from '$lib/components/ui/alert';
  import { enhance } from '$app/forms';

  export let data;
  export let form;

  let signing = false;
  let eventJson = '';

  async function signWithNostr() {
    if (!window.nostr) {
      alert('Nostr extension not found. Please install nos2x or similar.');
      return;
    }

    signing = true;
    try {
      const event = await window.nostr.signEvent({
        kind: 22242, // Auth kind
        created_at: Math.floor(Date.now() / 1000),
        tags: [],
        content: data.uid,
      });
      eventJson = JSON.stringify(event);

      // 자동 제출
      document.getElementById('login-form')?.requestSubmit();
    } catch (e) {
      console.error('Signing failed:', e);
    } finally {
      signing = false;
    }
  }
</script>

<div class="min-h-screen flex items-center justify-center bg-background">
  <Card.Root class="w-[400px] p-6">
    <Card.Header>
      <Card.Title>Login with Nostr</Card.Title>
      <Card.Description>
        Sign in using your Nostr identity
      </Card.Description>
    </Card.Header>

    <Card.Content>
      {#if form?.error}
        <Alert variant="destructive" class="mb-4">
          {form.error}
        </Alert>
      {/if}

      <form id="login-form" method="POST" use:enhance>
        <input type="hidden" name="uid" value={data.uid} />
        <input type="hidden" name="event" bind:value={eventJson} />

        <Button
          type="button"
          class="w-full"
          on:click={signWithNostr}
          disabled={signing}
        >
          {signing ? 'Signing...' : 'Sign with Nostr Extension'}
        </Button>
      </form>
    </Card.Content>
  </Card.Root>
</div>
```

---

## 6. 인증 플로우 다이어그램

### 6.1 Authorization Code Flow with PKCE

```
┌─────────┐      ┌─────────┐      ┌─────────┐      ┌─────────┐
│  Client │      │  OIDC   │      │  Login  │      │  Nostr  │
│   App   │      │Provider │      │   UI    │      │Extension│
└────┬────┘      └────┬────┘      └────┬────┘      └────┬────┘
     │                │                │                │
     │ 1. /authorize  │                │                │
     │───────────────>│                │                │
     │                │                │                │
     │                │ 2. Redirect    │                │
     │                │   /login?uid=  │                │
     │<───────────────│                │                │
     │                │                │                │
     │ 3. GET /login  │                │                │
     │────────────────────────────────>│                │
     │                │                │                │
     │                │                │ 4. Sign Event  │
     │                │                │───────────────>│
     │                │                │                │
     │                │                │ 5. Signed Event│
     │                │                │<───────────────│
     │                │                │                │
     │                │ 6. POST /login │                │
     │                │   (event JSON) │                │
     │                │<───────────────│                │
     │                │                │                │
     │                │ 7. Verify sig  │                │
     │                │    Check user  │                │
     │                │    (auto-reg?) │                │
     │                │                │                │
     │ 8. Redirect    │                │                │
     │   /callback    │                │                │
     │   ?code=xxx    │                │                │
     │<───────────────│                │                │
     │                │                │                │
     │ 9. POST /token │                │                │
     │   (code +      │                │                │
     │    verifier)   │                │                │
     │───────────────>│                │                │
     │                │                │                │
     │ 10. Tokens     │                │                │
     │   (id, access, │                │                │
     │    refresh)    │                │                │
     │<───────────────│                │                │
     │                │                │                │
```

### 6.2 로그인 시 사용자 처리 플로우

```
                    ┌─────────────────┐
                    │  Login Request  │
                    │ (Nostr Signed)  │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ Verify Signature│
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  User Exists?   │
                    └────────┬────────┘
                             │
              ┌──────────────┴──────────────┐
              │ YES                         │ NO
              ▼                             ▼
     ┌────────────────┐           ┌─────────────────┐
     │ Authentication │           │ Check Config    │
     │    Success     │           │RegistrationType │
     └────────────────┘           └────────┬────────┘
                                           │
                            ┌──────────────┴──────────────┐
                            │ manual                      │ open
                            ▼                             ▼
                   ┌─────────────────┐          ┌─────────────────┐
                   │     ERROR       │          │   WoT Check     │
                   │ "User not       │          │    (Vertex)     │
                   │  registered..." │          └────────┬────────┘
                   └─────────────────┘                   │
                                            ┌────────────┴────────────┐
                                            │ FAIL                    │ PASS
                                            ▼                         ▼
                                   ┌─────────────────┐      ┌─────────────────┐
                                   │     ERROR       │      │  Auto Register  │
                                   │ "Not enough     │      │   + Auth OK     │
                                   │  web of trust"  │      └─────────────────┘
                                   └─────────────────┘
```

---

## 7. API 엔드포인트 요약

### 7.1 OIDC 표준 엔드포인트

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/.well-known/openid-configuration` | Discovery |
| GET/POST | `/oidc/authorize` | Authorization |
| POST | `/oidc/token` | Token |
| GET | `/oidc/userinfo` | User info |
| POST | `/oidc/revoke` | Token revocation |
| POST | `/oidc/introspect` | Token introspection |
| POST | `/oidc/device/authorization` | Device auth |

### 7.2 인증 UI 라우트

| Method | Path | Description |
|--------|------|-------------|
| GET | `/login` | 로그인 페이지 |
| POST | `/login` | Nostr 서명 제출 |
| GET | `/device` | Device 인증 페이지 |
| POST | `/device` | Device 인증 완료 |

### 7.3 Admin UI 라우트

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin` | Dashboard |
| GET | `/admin/login` | Admin 로그인 |
| GET | `/admin/users` | 사용자 목록 |
| GET | `/admin/users/new` | 사용자 추가 폼 |
| GET | `/admin/users/[id]` | 사용자 수정 폼 |
| GET | `/admin/clients` | 클라이언트 목록 |
| GET | `/admin/clients/new` | 클라이언트 추가 폼 |
| GET | `/admin/clients/[id]` | 클라이언트 수정 폼 |
| GET | `/admin/apikeys` | API 키 관리 |
| GET | `/admin/settings` | 설정 |

### 7.4 REST API (API Key 인증)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/users` | 사용자 목록 |
| POST | `/api/admin/users` | 사용자 생성 |
| GET | `/api/admin/users/[pubkey]` | 사용자 조회 |
| PUT | `/api/admin/users/[pubkey]` | 사용자 수정 |
| DELETE | `/api/admin/users/[pubkey]` | 사용자 삭제 |
| GET | `/api/admin/clients` | 클라이언트 목록 |
| POST | `/api/admin/clients` | 클라이언트 생성 |
| GET | `/api/admin/apikeys` | API 키 목록 |
| POST | `/api/admin/apikeys` | API 키 생성 |
| DELETE | `/api/admin/apikeys/[id]` | API 키 삭제 |

---

## 8. 환경 변수

```env
# .env
DATABASE_URL=./data/nostr-oidc.db
OIDC_ISSUER=http://localhost:3000

# 선택적 (production)
ENCRYPTION_KEY=<32-byte-hex>
```

---

## 9. 구현 순서

### Phase 1: 기본 설정
1. Bun + SvelteKit 프로젝트 초기화
2. Shadcn-Svelte 설정
3. Drizzle ORM + SQLite 설정
4. 기본 레이아웃 및 테마

### Phase 2: OIDC Provider
1. oidc-provider 통합
2. DB Adapter 구현
3. 클라이언트 관리
4. 토큰 관리

### Phase 3: Nostr 인증
1. Nostr 서명 검증
2. 로그인 UI
3. 사용자 자동 등록 (open 모드)
4. Vertex WoT 통합

### Phase 4: Admin
1. Admin 인증 (OIDC)
2. 사용자 CRUD UI
3. 클라이언트 CRUD UI
4. 설정 UI

### Phase 5: API
1. API 키 관리
2. REST API 엔드포인트
3. API 미들웨어

### Phase 6: Device Flow
1. Device authorization
2. User code 입력 UI
3. Polling 및 토큰 발급

---

## 10. 패키지 의존성

```json
{
  "dependencies": {
    "@sveltejs/kit": "^2.0.0",
    "svelte": "^4.0.0",
    "oidc-provider": "^8.0.0",
    "nostr-tools": "^2.0.0",
    "drizzle-orm": "^0.29.0",
    "better-sqlite3": "^9.0.0",
    "zod": "^3.22.0",
    "bits-ui": "^0.11.0",
    "tailwind-variants": "^0.1.0",
    "clsx": "^2.0.0",
    "tailwind-merge": "^2.0.0"
  },
  "devDependencies": {
    "@sveltejs/adapter-node": "^2.0.0",
    "drizzle-kit": "^0.20.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.0.0",
    "typescript": "^5.0.0"
  }
}
```
