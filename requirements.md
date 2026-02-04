# Nostr-OIDC2 기능 요구사항

## 1. 핵심 기능

### 1.1 OIDC Provider

Zitadel OIDC 라이브러리 기반 OpenID Connect Provider 구현.

**지원 플로우:**
- Authorization Code Flow with PKCE
- Device Authorization Flow (RFC 8628)
- Refresh Token Grant
- Token Revocation

**OIDC 엔드포인트:**
| 엔드포인트 | 설명 |
|-----------|------|
| `/.well-known/openid-configuration` | Discovery |
| `/authorize` | Authorization |
| `/token` | Token |
| `/userinfo` | User info |
| `/introspect` | Token introspection |
| `/revoke` | Token revocation |
| `/end_session` | Logout |
| `/device_authorization` | Device auth |

**지원 Scope:**
- `openid` (필수)
- `profile`
- `email`
- `phone`
- `address`
- `offline_access` (refresh token 요청)

**토큰 TTL:**
- Access Token: 5분
- Refresh Token: 5시간
- ID Token: 1시간
- Device Code: 5분

---

### 1.2 Nostr 통합

**인증 방식:**
- Nostr 개인키(nsec)로 서명
- 공개키(npub)를 사용자 식별자로 사용
- Schnorr 서명 검증

**사용 라이브러리:**
- `btcsuite/btcd` - Schnorr 공개키 연산
- `go-nostr` - Nostr 프로토콜 구현
- `libsecret` - 시스템 키체인 비밀 저장

---

### 1.3 사용자 관리

**등록 모드:**
- **Manual**: 관리자가 직접 사용자 생성
- **Open**: WoT (Web of Trust) 검증 후 자가 등록

**User 모델:**
```
User {
  ID: UUID
  Npub: 32-byte 공개키 (unique)
  PreferredLanguage: language.Tag
  IsAdmin: boolean
  Active: boolean
}
```

**User 연산:**
- 생성 (CRUD)
- ID 또는 npub로 조회
- 수정 (언어, 관리자/활성 상태)
- 삭제
- 전체 조회, 관리자만 조회

---

### 1.4 클라이언트/애플리케이션 관리

**Client 모델:**
```
Client {
  ID: string
  Secret: string (해시됨)
  RedirectURIs: []string
  ApplicationType: native | web
  AuthMethod: none | client_secret_basic | client_secret_post
  ResponseTypes: []string
  GrantTypes: []string
  AccessTokenType: Bearer
  DevMode: boolean
  ClockSkew: time.Duration
  PostLogoutRedirectURIGlobs: []string
  RedirectURIGlobs: []string
}
```

**Client 연산:**
- 생성
- 설정 수정
- 목록 조회 (admin client 제외)
- ID로 조회

---

### 1.5 API 키 관리

**APIKey 모델:**
```
APIKey {
  ID: UUID
  Label: string
  KeyPrefix: string (앞 10자)
  KeyHash: SHA-256 해시
  CreatedAt: timestamp
  LastUsedAt: timestamp
  CreatedBy: user ID
  IsActive: boolean
}
```

**키 형식:** `ak_` + 48자 hex (192-bit 엔트로피)

**연산:**
- 생성 (전체 키는 1회만 표시)
- 검증
- 목록 조회
- 삭제/비활성화

---

## 2. 데이터 모델

### 2.1 Token

```
Token {
  ID: string
  ApplicationID: string (client FK)
  Subject: string (user ID)
  RefreshTokenID: string
  Audience: []string
  Expiration: timestamp
  Scopes: []string
}
```

### 2.2 RefreshToken

```
RefreshToken {
  ID: string
  Token: string
  AuthTime: timestamp
  AMR: []string
  Audience: []string
  UserID: string
  ApplicationID: string
  Expiration: timestamp
  Scopes: []string
  AccessToken: string (token ID)
}
```

### 2.3 AuthRequest

```
AuthRequest {
  ID: UUID
  CreationDate: timestamp
  ApplicationID: string
  CallbackURI: string
  TransferState: string
  Prompt: []string
  UiLocales: []language.Tag
  LoginHint: string
  MaxAuthAge: duration
  UserID: string
  Scopes: []string
  ResponseType: string
  ResponseMode: string
  Nonce: string
  CodeChallenge: string
  CodeChallengeMethod: string
  Code: string
  Done: boolean
  AuthTime: timestamp
}
```

### 2.4 DeviceAuthorizationEntry

```
DeviceAuthorizationEntry {
  DeviceCode: string
  UserCode: string (unique)
  ClientID: string
  Scopes: []string
  Expires: timestamp
  Done: boolean
  Denied: boolean
  Subject: string (user ID)
  AMR: []string
  Audience: []string
}
```

### 2.5 Configuration

```
Configuration {
  MaxClients: uint64
  MaxUsers: uint64
  RegistrationType: "open" | "manual"
  Nsec: []byte (암호화됨)
  EncryptionKey: [32]byte
  LastUpdated: timestamp
}
```

### 2.6 관계

```
Users ←(1:N)→ Tokens
Users ←(1:N)→ RefreshTokens
Users ←(1:N)→ APIKeys
Users ←(1:N)→ AuthRequests
Users ←(1:N)→ DeviceAuthorizations

Clients ←(1:N)→ Tokens
Clients ←(1:N)→ RefreshTokens
Clients ←(1:N)→ AuthRequests
Clients ←(1:N)→ DeviceAuthorizations

Tokens ←(1:1)→ RefreshTokens
```

---

## 3. 인증 플로우

### 3.1 Authorization Code Flow with PKCE

1. Client가 `/authorize` 요청
   - `client_id`, `response_type=code`, `redirect_uri`
   - `scope`, `state`, `code_challenge`, `code_challenge_method=S256`

2. `/login?authRequestID=xxx`로 리다이렉트

3. 사용자가 Nostr 서명으로 인증

4. 서버에서:
   - 서명 검증
   - `CheckUserNpub()`로 사용자 조회
   - 없으면 정책에 따라 자동 등록 또는 거부

5. 인증 성공 시 authorization code 발급

6. Client가 `/token`에서 code를 토큰으로 교환

7. ID token, access token, refresh token 반환

### 3.2 로그인 시 사용자 처리 (신규)

```
로그인 시도
  → 사용자 존재? → 인증 성공
  → 사용자 없음?
      → manual 모드? → "User not registered. Please contact the administrator."
      → open 모드?
          → WoT 검증 통과? → 자동 등록 + 인증 성공
          → WoT 검증 실패? → "Your npub does not have enough web of trust"
```

### 3.3 Device Authorization Flow

1. Device가 `/device_authorization` 요청
2. `device_code`, `user_code`, `verification_uri` 반환
3. 사용자가 `/device?user_code=XXXX`에서 인증
4. Device가 `/token` 폴링
5. 인증 완료 시 토큰 반환

### 3.4 Refresh Token Flow

1. `/token`에 `grant_type=refresh_token` 요청
2. 기존 refresh token 검증
3. 새 access token + refresh token 발급
4. 기존 refresh token 삭제

---

## 4. Admin 기능

### 4.1 인증되지 않은 라우트
- `GET /admin/` - Dashboard
- `GET /admin/login` - Admin 로그인
- `GET /admin/oidc/callback` - OIDC 콜백

### 4.2 인증 필요 라우트

**사용자 관리:**
- `GET /admin/users` - 목록
- `GET /admin/add_user` - 추가 폼
- `POST /admin/add_user` - 생성
- `GET /admin/user/{id}` - 수정 폼
- `POST /admin/user/{id}` - 수정
- `DELETE /admin/users-api/{pubkey}` - 삭제

**클라이언트 관리:**
- `GET /admin/clients` - 목록
- `GET /admin/add_client` - 추가 폼
- `POST /admin/add_client` - 생성
- `GET /admin/client/{id}` - 수정 폼
- `POST /admin/client/{id}` - 수정

**설정 관리:**
- `GET /admin/configuration` - 설정 페이지
- `PUT /admin/configuration` - 설정 수정

**API 키 관리:**
- `GET /admin/apikeys` - 목록
- `POST /admin/apikeys` - 생성
- `DELETE /admin/apikeys/{id}` - 삭제

---

## 5. 외부 연동

### 5.1 Vertex (Web of Trust)

**목적:** Open 모드 등록 시 스팸 방지

**연동:**
- Relay: `wss://relay.vertexlab.io`
- Query Event: Kind 5312
- Response Event: Kind 6312 또는 7000

**플로우:**
1. 사용자가 open 모드에서 가입 시도
2. `vertex.NpubHasEnoughReputation(npub)` 호출
3. Kind 5312 이벤트 생성, admin nsec로 서명
4. Vertex relay에 발행
5. 응답에서 rank 확인
6. 기준 충족 시 가입 허용

### 5.2 System Keychain (libsecret)

**저장 대상:**
- Client secrets
- Vertex용 admin nsec
- API key 검증용 해시

---

## 6. REST API

### API Key 인증 필요

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/admin/users` | 사용자 목록 |
| POST | `/api/admin/users` | 사용자 생성 |
| GET | `/api/admin/users/{pubkey}` | 사용자 조회 |
| PUT | `/api/admin/users/{pubkey}` | 사용자 수정 |
| DELETE | `/api/admin/users/{pubkey}` | 사용자 삭제 |

**인증 헤더:** `Authorization: Bearer ak_<48-hex-chars>`

---

## 7. 보안 요구사항

1. Nostr 서명 기반 인증 (비수탁형)
2. PKCE 필수 (authorization code 가로채기 방지)
3. Refresh token으로 장기 세션
4. 토큰 폐기 기능
5. API 키 해시 저장
6. 시스템 키체인에 비밀 저장
7. 토큰 만료 (access: 5분, refresh: 5시간, ID: 1시간)
8. state 파라미터로 CSRF 방지

---

## 8. 설정 옵션

| 항목 | 설명 | 기본값 |
|------|------|--------|
| `max_clients` | 최대 OAuth 클라이언트 수 | 5 |
| `max_users` | 최대 사용자 수 | 1000 |
| `registration_type` | 등록 방식 | "manual" |
| `nsec` | Vertex용 admin 개인키 | - |
| `encryption_key` | 토큰 암호화 키 (32바이트) | 자동 생성 |
