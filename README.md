# Nostr OIDC Provider

OpenID Connect Provider with Nostr Authentication. Nostr 키로 로그인하여 OIDC 호환 앱에 인증을 제공합니다.

## Features

- **OIDC Provider**: OpenID Connect Core 1.0 준수
- **Nostr Authentication**: NIP-07 브라우저 확장 프로그램으로 서명
- **Authorization Code Flow**: PKCE 필수
- **Device Flow**: CLI/TV 앱 지원 (RFC 8628)
- **Token Management**: Introspection, Revocation 지원
- **Admin Panel**: 클라이언트, 유저, API 키 관리
- **Account Console**: 유저 프로필 관리, 계정 삭제

## Tech Stack

- **Framework**: SvelteKit 2 + Svelte 5
- **OIDC**: [oidc-provider](https://github.com/panva/node-oidc-provider) v9.6.0
- **Database**: SQLite (better-sqlite3) + Drizzle ORM
- **Styling**: Tailwind CSS v4
- **Runtime**: Bun

## Quick Start

```bash
# 의존성 설치
bun install

# 데이터베이스 초기화
bun run db:push

# 개발 서버 실행
bun run dev
```

서버가 `http://localhost:5173`에서 실행됩니다.

## Configuration

### 환경 변수 (.env)

```bash
DATABASE_URL=./data/nostr-oidc.db
OIDC_ISSUER=http://localhost:5173

# Admin 공개키 (첫 실행 시 자동 생성)
ADMIN_PUBKEY=npub1... 또는 hex

# 테스트용 (선택)
ADMIN_NSEC=nsec1...
TEST_BASE_URL=http://localhost:5173
```

## Project Structure

```
src/
├── routes/
│   ├── +page.svelte              # 메인 페이지
│   ├── login/                    # OIDC 로그인 (인터랙션)
│   ├── account/                  # 유저 계정 관리
│   │   ├── login/                # 유저 로그인
│   │   └── +page.svelte          # 프로필, 계정 삭제
│   ├── admin/                    # 관리자 패널
│   │   ├── login/
│   │   ├── users/
│   │   ├── clients/
│   │   ├── apikeys/
│   │   └── settings/
│   ├── oidc/[...path]/           # OIDC 엔드포인트 프록시
│   ├── device/                   # Device Flow 페이지
│   ├── api/
│   │   ├── admin/users/          # User CRUD API
│   │   └── internal/             # 내부 테스트 API
│   └── .well-known/
│       └── openid-configuration/ # OIDC Discovery
├── lib/
│   ├── server/
│   │   ├── oidc/
│   │   │   ├── provider.ts       # oidc-provider 설정
│   │   │   ├── adapter.ts        # DB 어댑터
│   │   │   └── jwks.ts           # RSA 키 관리
│   │   ├── services/             # 비즈니스 로직
│   │   ├── auth/                 # API 키 인증
│   │   └── db/                   # Drizzle 스키마
│   └── components/               # UI 컴포넌트
├── data/                         # SQLite DB, JWKS (gitignore)
└── tests/
    ├── api/                      # User API 테스트
    └── oidc/                     # OIDC 플로우 테스트
```

## OIDC Endpoints

| Endpoint | 설명 |
|----------|------|
| `/.well-known/openid-configuration` | Discovery |
| `/oidc/auth` | Authorization |
| `/oidc/token` | Token |
| `/oidc/me` | UserInfo |
| `/oidc/jwks` | JSON Web Key Set |
| `/oidc/device/auth` | Device Authorization |
| `/oidc/token/introspection` | Token Introspection |
| `/oidc/token/revocation` | Token Revocation |
| `/oidc/session/end` | End Session |

## API Authentication

Admin API (`/api/admin/*`)는 API 키 인증 필요:

```bash
curl -H "Authorization: Bearer ak_xxx..." \
  http://localhost:5173/api/admin/users
```

## Testing

```bash
# 서버 실행 필요
bun run dev

# 전체 테스트
bun test

# API 테스트
ADMIN_NSEC=nsec1... bun run test:api

# OIDC 테스트
bun run test:oidc
```

## Known Warnings

### 1. Body Parser Warning

```
oidc-provider WARNING: already parsed request body detected...
```

**원인**: SvelteKit이 Express/Koa가 아니라서 mock request 객체 사용
**영향**: 없음 (정상 동작)

### 2. Device Flow UI Notice

```
oidc-provider NOTICE: default features.deviceFlow.userCodeInputSource function called...
```

**원인**: Device Flow user_code 입력 페이지가 기본 템플릿 사용 중
**영향**: 기능 정상, UI만 기본 HTML

## TODO (Production)

- [ ] Device Flow user_code 입력 페이지 커스터마이징
- [ ] HTTPS 설정
- [ ] Rate limiting 추가
- [ ] Session 관리 개선
- [ ] 로깅 시스템 추가
- [ ] Consent 화면 구현 (선택적 scope 승인)
- [ ] Client registration UI 개선
- [ ] JWKS rotation 자동화
- [ ] Backup/restore 기능

## Security Notes

- `data/jwks.json`에 RSA 개인키 포함 - **절대 커밋 금지** (.gitignore에 포함됨)
- `COOKIE_SECRET` 환경변수로 세션 암호화 키 설정 권장
- 프로덕션에서는 HTTPS 필수

## Scripts

```bash
bun run dev          # 개발 서버
bun run build        # 프로덕션 빌드
bun run preview      # 빌드 프리뷰
bun run check        # 타입 체크
bun run db:push      # DB 스키마 적용
bun run db:studio    # Drizzle Studio
bun run test         # 전체 테스트
bun run test:api     # API 테스트
bun run test:oidc    # OIDC 테스트
```

## License

MIT
