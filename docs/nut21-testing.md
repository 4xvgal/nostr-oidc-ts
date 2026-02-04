# NUT-21 OIDC Testing Guide

이 문서는 nostr-oidc-ts 서버에서 NUT-21 호환 OIDC 플로우를 테스트하는 방법을 설명합니다.

## 사전 요구사항

- 서버 실행: `bun run dev`
- NIP-07 브라우저 확장 (nos2x, Alby 등) - Device Flow 테스트 시 필요

---

## 1. Device Code Flow 테스트

NUT-21에서 권장하는 인증 방식입니다. Public client (client_secret 없음)로 동작합니다.

### Step 1: Device Code 요청

```bash
curl -X POST http://localhost:5173/oidc/device/auth \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=nut21-wallet&scope=openid profile"
```

**응답 예시:**
```json
{
  "device_code": "5seSFEZssxbPcg7MzDbFoG0rLvmvsMe_iJ8Y2p0v4kj",
  "user_code": "QJKD-HNNM",
  "verification_uri": "http://localhost:5173/device",
  "verification_uri_complete": "http://localhost:5173/device?user_code=QJKD-HNNM",
  "expires_in": 300
}
```

### Step 2: 사용자 인증

1. 브라우저에서 `verification_uri_complete` URL 열기
2. NIP-07 확장으로 Nostr 서명
3. "Device authorized successfully!" 확인

### Step 3: 토큰 요청

```bash
curl -X POST http://localhost:5173/oidc/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=nut21-wallet&grant_type=urn:ietf:params:oauth:grant-type:device_code&device_code=<DEVICE_CODE>"
```

**응답 예시:**
```json
{
  "access_token": "49MYbGnW_Y7_j-y-GZlMYDL1X56lK_7h48Mn_ZqEWEq",
  "token_type": "Bearer",
  "expires_in": 300,
  "id_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6InNpZy0xNzY..."
}
```

> **참고:** `client_secret` 없이 요청합니다 (NUT-21 public client).

### Step 4: 토큰 검증

**Userinfo 조회:**
```bash
curl http://localhost:5173/oidc/me \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

**Introspection:**
```bash
curl -X POST http://localhost:5173/oidc/token/introspection \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "token=<ACCESS_TOKEN>&client_id=nut21-wallet"
```

---

## 2. Internal Test JWT 엔드포인트

개발/테스트 환경에서 전체 OAuth 플로우 없이 바로 JWT를 발급받을 수 있습니다.

> **주의:** 이 엔드포인트는 `bun run dev` (개발 모드)에서만 사용 가능합니다.

### 기본 사용법

```bash
curl -X POST http://localhost:5173/api/internal/issue-test-jwt \
  -H "Content-Type: application/json" \
  -d '{"sub": "test-user"}'
```

**응답 예시:**
```json
{
  "access_token": "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6InNpZy0xNzY....",
  "token_type": "Bearer",
  "expires_in": 300,
  "issuer": "http://localhost:5173",
  "algorithm": "ES256"
}
```

### 파라미터

| 파라미터 | 설명 | 기본값 |
|----------|------|--------|
| `sub` | Subject (사용자 ID) | `"test-user"` |
| `aud` | Audience (대상) | `"cashu-mint"` |
| `expiresIn` | 만료 시간 (초) | `300` |
| `alg` | 서명 알고리즘 (`ES256` 또는 `RS256`) | `ES256` |

### 예시: RS256 알고리즘으로 발급

```bash
curl -X POST http://localhost:5173/api/internal/issue-test-jwt \
  -H "Content-Type: application/json" \
  -d '{"sub": "user-123", "aud": "my-mint", "alg": "RS256", "expiresIn": 600}'
```

### 예시: 커스텀 사용자로 발급

```bash
curl -X POST http://localhost:5173/api/internal/issue-test-jwt \
  -H "Content-Type: application/json" \
  -d '{"sub": "npub1abc123...", "aud": "cashu-mint"}'
```

### 엔드포인트 정보 확인

```bash
curl http://localhost:5173/api/internal/issue-test-jwt
```

---

## 3. OIDC Discovery 및 JWKS 확인

### Discovery 엔드포인트

```bash
curl http://localhost:5173/.well-known/openid-configuration | jq
```

**주요 필드:**
```json
{
  "issuer": "http://localhost:5173",
  "token_endpoint": "http://localhost:5173/oidc/token",
  "device_authorization_endpoint": "http://localhost:5173/oidc/device/auth",
  "id_token_signing_alg_values_supported": ["ES256", "RS256"],
  "token_endpoint_auth_methods_supported": ["client_secret_basic", "client_secret_post", "none"]
}
```

### JWKS 엔드포인트

```bash
curl http://localhost:5173/oidc/jwks | jq '.keys[] | {alg, kty, kid}'
```

**응답 예시:**
```json
{"alg": "RS256", "kty": "RSA", "kid": "sig-1234567890-abc123"}
{"alg": "ES256", "kty": "EC", "kid": "sig-1234567890-def456"}
```

---

## 4. 전체 테스트 스크립트

```bash
#!/bin/bash
set -e

BASE_URL="http://localhost:5173"

echo "=== 1. Discovery 확인 ==="
curl -s "$BASE_URL/.well-known/openid-configuration" | jq '{
  issuer,
  id_token_signing_alg_values_supported,
  token_endpoint_auth_methods_supported
}'

echo -e "\n=== 2. JWKS 확인 ==="
curl -s "$BASE_URL/oidc/jwks" | jq '.keys[] | {alg, kty}'

echo -e "\n=== 3. Test JWT 발급 (ES256) ==="
RESPONSE=$(curl -s -X POST "$BASE_URL/api/internal/issue-test-jwt" \
  -H "Content-Type: application/json" \
  -d '{"sub": "test-user"}')
echo "$RESPONSE" | jq '{algorithm, token_type, expires_in}'

ACCESS_TOKEN=$(echo "$RESPONSE" | jq -r '.access_token')

echo -e "\n=== 4. Device Code 요청 ==="
curl -s -X POST "$BASE_URL/oidc/device/auth" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=nut21-wallet&scope=openid profile" | jq

echo -e "\n=== 완료 ==="
echo "Test JWT: ${ACCESS_TOKEN:0:50}..."
```

---

## 5. Mint 엔드포인트 접근 예시

OIDC 토큰을 사용해서 NUT-21 호환 Mint에 접근하는 방법입니다.

> **참고:** 아래 예시는 NUT-21을 지원하는 Mint (예: cdk-mintd)가 `http://localhost:3338`에서 실행 중이라고 가정합니다.

### 토큰 준비

```bash
# 방법 1: Device Flow로 토큰 받기
# (위의 Device Code Flow 섹션 참고)

# 방법 2: Test 엔드포인트로 바로 발급 (개발용)
ACCESS_TOKEN=$(curl -s -X POST http://localhost:5173/api/internal/issue-test-jwt \
  -H "Content-Type: application/json" \
  -d '{"sub": "my-user-id", "aud": "cashu-mint"}' | jq -r '.access_token')

echo "Token: $ACCESS_TOKEN"
```

### Mint Info 조회

```bash
MINT_URL="http://localhost:3338"

curl "$MINT_URL/v1/info" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### Mint Quote 요청 (ecash 발급 견적)

Lightning invoice로 ecash를 발급받기 위한 quote 요청:

```bash
curl -X POST "$MINT_URL/v1/mint/quote/bolt11" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 1000,
    "unit": "sat"
  }'
```

**응답 예시:**
```json
{
  "quote": "abc123...",
  "request": "lnbc1000n1pj...",
  "state": "UNPAID",
  "expiry": 1770020000
}
```

### Mint 실행 (ecash 발급)

Quote의 Lightning invoice를 결제한 후 ecash 발급:

```bash
curl -X POST "$MINT_URL/v1/mint/bolt11" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "quote": "abc123...",
    "outputs": [
      {
        "amount": 1,
        "id": "00abc123",
        "B_": "02..."
      }
    ]
  }'
```

### Melt Quote 요청 (ecash 소각 견적)

ecash를 Lightning으로 출금하기 위한 quote 요청:

```bash
curl -X POST "$MINT_URL/v1/melt/quote/bolt11" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "request": "lnbc1000n1pj...",
    "unit": "sat"
  }'
```

**응답 예시:**
```json
{
  "quote": "def456...",
  "amount": 1000,
  "fee_reserve": 10,
  "state": "UNPAID",
  "expiry": 1770020000
}
```

### Melt 실행 (ecash 소각)

ecash를 소각하고 Lightning으로 출금:

```bash
curl -X POST "$MINT_URL/v1/melt/bolt11" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "quote": "def456...",
    "inputs": [
      {
        "amount": 1,
        "id": "00abc123",
        "secret": "...",
        "C": "02..."
      }
    ]
  }'
```
### 전체 Mint 테스트 스크립트

```bash
#!/bin/bash
set -e

OIDC_URL="http://localhost:5173"
MINT_URL="http://localhost:3338"

echo "=== 1. OIDC 토큰 발급 ==="
ACCESS_TOKEN=$(curl -s -X POST "$OIDC_URL/api/internal/issue-test-jwt" \
  -H "Content-Type: application/json" \
  -d '{"sub": "test-user", "aud": "cashu-mint"}' | jq -r '.access_token')

echo "Token: ${ACCESS_TOKEN:0:50}..."

echo -e "\n=== 2. Mint Info 조회 ==="
curl -s "$MINT_URL/v1/info" \
  -H "Authorization: Bearer $ACCESS_TOKEN" | jq

echo -e "\n=== 3. Mint Quote 요청 ==="
QUOTE_RESPONSE=$(curl -s -X POST "$MINT_URL/v1/mint/quote/bolt11" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount": 1000, "unit": "sat"}')

echo "$QUOTE_RESPONSE" | jq

QUOTE_ID=$(echo "$QUOTE_RESPONSE" | jq -r '.quote')
INVOICE=$(echo "$QUOTE_RESPONSE" | jq -r '.request')

echo -e "\n=== 결과 ==="
echo "Quote ID: $QUOTE_ID"
echo "Invoice: ${INVOICE:0:50}..."
echo ""
echo "다음 단계: Lightning invoice를 결제한 후 mint 실행"
```

---

### 플로우 다이어그램

```
┌─────────────────────────────────────────────────────────────────────┐
│                         NUT-21 Mint Flow                            │
└─────────────────────────────────────────────────────────────────────┘

  Wallet                    OIDC Provider              Mint
    │                            │                       │
    │  1. Device Code 요청       │                       │
    │───────────────────────────▶│                       │
    │                            │                       │
    │  2. User Code + URI        │                       │
    │◀───────────────────────────│                       │
    │                            │                       │
    │        [사용자가 브라우저에서 Nostr로 인증]         │
    │                            │                       │
    │  3. Token 요청             │                       │
    │───────────────────────────▶│                       │
    │                            │                       │
    │  4. Access Token           │                       │
    │◀───────────────────────────│                       │
    │                            │                       │
    │  5. Mint Quote + Token     │                       │
    │────────────────────────────────────────────────────▶
    │                            │                       │
    │                            │  6. Token 검증        │
    │                            │◀──────────────────────│
    │                            │  (introspection/JWKS) │
    │                            │                       │
    │                            │  7. 유효함            │
    │                            │──────────────────────▶│
    │                            │                       │
    │  8. Lightning Invoice      │                       │
    │◀───────────────────────────────────────────────────│
    │                            │                       │
    │        [사용자가 Invoice 결제]                     │
    │                            │                       │
    │  9. Mint 실행 + Token      │                       │
    │────────────────────────────────────────────────────▶
    │                            │                       │
    │  10. ecash 발급            │                       │
    │◀───────────────────────────────────────────────────│
    │                            │                       │
```

---

## NUT-21 Compliance Checklist

| 요구사항 | 상태 |
|----------|------|
| Public client 지원 (`token_endpoint_auth_method: none`) | ✅ |
| Authorization code flow + PKCE | ✅ |
| Device code flow | ✅ |
| ES256 서명 지원 | ✅ |
| RS256 서명 지원 | ✅ |
| `localhost:33388/callback` redirect URI | ✅ |
| No password grant | ✅ |
