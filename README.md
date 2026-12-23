# Blood Circle

**Tagline:** Connecting Donors. Saving Lives.

Blood Circle is a blood donation platform designed to connect blood donors with people who need blood. The application enables users to register as donors, search for potential donors, create blood donation requests, respond to donation requests, and manage donation activities. It also provides administrative capabilities for managing users and donation requests.

## Main Purpose and Key Features

### Core Features

- **User registration and login** - Email and password authentication through Better Auth with JWT plugin for API access, plus optional Google OAuth with verified-email and safe-linking checks
- **Volunteer applications** - Donors can apply/reapply for volunteer access; Admins review pending applications with approval/rejection history and application-gated role promotion
- **User profile management** — View and update name, blood group, district, upazila, and avatar
- **Avatar uploads** — Image hosting through ImgBB with backend validation
- **Donor search** — Search for eligible donors by blood group, district, and upazila
- **Public donation requests** — Unauthenticated users can view pending blood donation requests
- **Private donation request management** — Authenticated users can create, view, edit, and delete their own donation requests
- **Donation request status lifecycle** — Pending, in progress, completed, and canceled statuses with backend-enforced transitions
- **Donor confirmation workflow** — Donors can confirm willingness to donate, moving requests from pending to in progress
- **Dashboards** — Role-aware donor, volunteer, and admin dashboards
- **User management** — Admin can view, block, unblock, and promote users
- **Funding** — Stripe Test Mode contributions with verified webhook processing (Test Mode only)
- **AI chatbot** — Backend-only Google Gemini integration for blood donation education, available as a dedicated chatbot page and a floating sticky assistant across authenticated dashboard routes

### User Roles

- **Donor** — Register, manage profile, create and manage donation requests, participate in funding, use the chatbot
- **Volunteer** — View and filter all donation requests, update permitted request statuses
- **Admin** — View platform statistics, manage all users, block/unblock users, promote users, view and manage all donation requests

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js App Router, React 19, TypeScript, Tailwind CSS 4.3.3 |
| Backend | Node.js, Express 5, JavaScript ESM |
| Database | MongoDB Atlas + Mongoose 9.13.6 |
| Authentication | Better Auth 1.7.30 + JWT plugin |
| Payment | Stripe 23.4.0 (USD, Test Mode) |
| External AI | Google Gemini API (backend-only) |
| External Image | ImgBB (backend-only avatar uploads) |
| Testing | Node.js built-in test runner, Supertest, Vitest 4.1.12, Playwright |

## Repository Structure

```
blood-circle/
├── api/                  # Backend REST API (Express 5, JavaScript ESM)
├── web/                  # Frontend web application (Next.js App Router)
├── shared/               # Shared data (Bangladesh district/upazila locations)
├── docs/                 # Engineering documentation
│   ├── API_CONTRACT.md
│   ├── ARCHITECTURE.md
│   ├── AUTH_AND_RBAC.md
│   ├── DATABASE_DESIGN.md
│   ├── DECISIONS.md
│   └── PROJECT_BRIEF.md
├── AGENTS.md             # AI coding agent instructions
├── README.md             # This file
└── .gitignore            # Git ignore rules
```

## Prerequisites

- **Node.js** — Required to run both the API and frontend
- **MongoDB Atlas** — Cloud database for application data
- **npm** — Package manager (included with Node.js)

## Local Development Setup

### 1. Install Dependencies

Install backend dependencies:

```powershell
cd api
npm install
```

Install frontend dependencies:

```powershell
cd web
npm install
```

### 2. Environment Configuration

Create environment files from the provided examples. Never commit real secrets.

**Backend (`api/.env`)** — Copy from `api/.env.example`:

```
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000
MONGODB_URI=
DB_NAME=blood_circle
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:5000
IMGBB_API_KEY=
PAYMENT_ENABLED=false
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_MIN_AMOUNT_MINOR=50
STRIPE_MAX_AMOUNT_MINOR=99999999
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
# Optional Google OAuth; leave blank to disable Google sign-in.
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

**Frontend (`web/.env.local`)** — Copy from `web/.env.example`:

```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:5000
API_PROXY_TARGET=http://localhost:5000
```

`API_PROXY_TARGET` is a server-only, build-time variable used by the Next.js `/api/:path*` rewrite. In local development it defaults to `http://localhost:5000` when omitted.

Populate all required values before starting the servers. The backend will not start if required environment variables are missing or invalid.

### 3. Start the API

From the `api/` directory:

```powershell
npm run dev
```

The API runs on port 5000 by default.

### 4. Start the Web Application

From the `web/` directory:

```powershell
npm run dev
```

The frontend runs on port 3000 by default. Open `http://localhost:3000` in your browser.

## Available Scripts and Commands

### API (`api/`)

| Script | Command | Purpose |
|--------|---------|---------|
| `npm test` | `node --test` | Run backend unit and integration tests |
| `npm run dev` | `node --watch src/server.js` | Start the API in development mode with auto-restart |
| `npm start` | `node src/server.js` | Start the API in production mode |

### Web (`web/`)

| Script | Command | Purpose |
|--------|---------|---------|
| `npm run dev` | `next dev` | Start the frontend in development mode |
| `npm run build` | `next build` | Build the frontend for production |
| `npm start` | `next start` | Start the frontend in production mode |
| `npm run lint` | `eslint` | Run ESLint on the frontend code |
| `npm test` | `vitest run` | Run frontend unit and component tests |

### Testing

- **Backend tests:** `cd api && npm test` — Uses Node.js built-in test runner with Supertest for HTTP integration tests. Automated tests mock external services (Stripe, ImgBB, Gemini); manual production verification is documented in Important Notes.
- **Frontend tests:** `cd web && npm test` — Uses Vitest with React Testing Library.
- **Lint:** `cd web && npm run lint` — Runs ESLint on the frontend.
- **Typecheck:** `cd web && npx tsc --noEmit` — Runs TypeScript type checking on the frontend.

## High-Level Application Architecture

Blood Circle uses a monorepo architecture:

- **Frontend** communicates with the **backend** through HTTP APIs at `http://localhost:5000/api`
- **Backend** owns business logic, authentication verification, authorization, validation, database operations, and external service integrations
- **MongoDB Atlas** is the primary application database
- **Better Auth** manages authentication identity and sessions
- **Application profiles** are stored separately in a `userProfiles` collection, linked to Better Auth users via `authUserId`

The backend follows a modular, layered architecture:

- **Routes** — Endpoint definitions and middleware composition
- **Controllers** — HTTP request and response handling
- **Services** — Business rules and workflow coordination
- **Models** — Mongoose schemas
- **Validations** — Zod schemas
- **Middleware** — Authentication, authorization, validation, and request processing

## Authentication and Role-Based Access

### Authentication

Blood Circle uses Better Auth for email and password authentication. Protected API endpoints require a signed JWT in the `Authorization: Bearer <token>` header. The backend independently verifies the JWT signature, expiration, issuer, and audience, then loads the current application profile to enforce role and account status.

### Roles

- **donor** - Default role for new registrations; can apply for volunteer access
- **volunteer** - Assigned only after an active Admin approves a pending volunteer application; can view and manage all donation requests within permitted scope
- **admin** - Can perform all administrative operations, including reviewing volunteer applications

### Account Status

- **active** — Full access to protected functionality
- **blocked** — Denied access to protected application functionality

Backend authorization is the authoritative security boundary. Frontend route protection does not replace backend authorization.

## Important Application Workflows

### Registration

Users register with name, email, password, blood group, district, and upazila. An optional avatar can be uploaded through ImgBB. The backend assigns the `donor` role and `active` status server-side; users cannot select their own role.

### Donation Requests

1. An authenticated donor creates a donation request with recipient details, hospital, address, blood group, donation date/time, and message
2. The initial status is `pending`
3. Other donors can confirm willingness to donate, moving the request to `in progress`
4. The assigned donor or an admin can mark the request as `done` or `canceled`
5. Volunteers can update any `in progress` request to `done` or `canceled`

### Funding

Authenticated users can initiate USD contributions through Stripe Checkout. Payment status is updated only through verified Stripe webhook events, never through browser redirects. Only verified successful payments count toward total funding.

### AI Chatbot

Authenticated users can ask general blood donation education questions through the protected `/dashboard/chatbot` page or through the floating sticky donation assistant available across authenticated dashboard routes. Both interfaces reuse the same conversation logic and backend API integration. The backend calls Google Gemini with a server-controlled system instruction that limits responses to blood donation education and appends a fixed medical disclaimer to every reply.

## External Integrations

### Stripe (Payments)

- **Purpose:** Process USD contributions through Stripe Checkout in Test Mode
- **Configuration:** Backend-only secret key and webhook secret; configured through environment variables
- **Security:** Webhook signatures are verified using the original request body; frontend never determines payment success
- **Status:** Stripe Test Mode only; live payment mode is not enabled. A Stripe Test Mode `checkout.session.completed` webhook was successfully delivered with HTTP 200 OK, and a test contribution was confirmed and included in verified funding.

### Google Gemini (AI Chatbot)

- **Purpose:** Provide general blood donation education responses
- **Configuration:** Backend-only API key; model defaults to `gemini-3.8-flash`; 15-second request timeout
- **Security:** API key is sent only in the `x-goog-api-key` header; never exposed to frontend or clients
- **Status:** Implemented, deployed, and verified with a successful live Gemini response in production. Automated tests use mocked provider responses.

### ImgBB (Image Hosting)

- **Purpose:** Host user avatar images
- **Configuration:** Backend-only API key; 2 MB file size limit; validated MIME types and magic-byte signatures
- **Security:** API key is backend-only; returned URLs are validated against the approved `i.ibb.co` host policy
- **Status:** Implemented and verified with a successful production avatar upload test. Automated tests use mocked provider responses.

## Testing Instructions

### Backend Tests

From the `api/` directory:

```powershell
npm test
```

Runs all backend unit and integration tests using the Node.js built-in test runner. Automated tests mock external services and do not depend on live Stripe, ImgBB, or Gemini services; manual production verification is documented in Important Notes.

### Frontend Tests

From the `web/` directory:

```powershell
npm test
```

Runs all frontend tests using Vitest. Includes component tests, API client tests, and feature-specific tests.

### Lint and Typecheck (Frontend)

From the `web/` directory:

```powershell
npm run lint
npx tsc --noEmit
```


## End-to-End Tests

Blood Circle uses Playwright for end-to-end browser testing. E2E tests verify
critical user workflows across the actual frontend and backend applications.

### E2E Prerequisites

- **Node.js** — Required to run Playwright and the application servers
- **MongoDB** — Running locally on port 27017 (or configured via MONGODB_URI)
- **Playwright Chromium** - Install with `npx playwright install chromium` from `web/`
- **API server** — Running on port 5000
- **Frontend server** — Running on port 3000

### E2E Environment Configuration

Set the following environment variables before running E2E tests:

```powershell
# Backend API configuration
$env:MONGODB_URI = "mongodb://127.0.0.1:27017"
$env:DB_NAME = "blood-circle-e2e-tests"
$env:BETTER_AUTH_SECRET = "test-secret-that-is-long-enough-for-better-auth"
$env:BETTER_AUTH_URL = "http://localhost:5000"
$env:CLIENT_URL = "http://localhost:3000"
$env:SERVER_URL = "http://localhost:5000"
$env:NODE_ENV = "development"

# Chatbot and avatar provider calls are avoided at the frontend API boundary.
# No live Gemini or ImgBB calls are made by the automated E2E tests.
```

### Running E2E Tests

1. **Start MongoDB** (if not already running):
   ```powershell
   # MongoDB should be running as a service on port 27017
   ```

2. **Start the API server** (in one terminal):
   ```powershell
   cd api
   $env:MONGODB_URI = "mongodb://127.0.0.1:27017"
   $env:DB_NAME = "blood-circle-e2e-tests"
   $env:BETTER_AUTH_SECRET = "test-secret-that-is-long-enough-for-better-auth"
   $env:BETTER_AUTH_URL = "http://localhost:5000"
   $env:CLIENT_URL = "http://localhost:3000"
   $env:SERVER_URL = "http://localhost:5000"
   npm run dev
   ```

3. **Start the frontend server** (in another terminal):
   ```powershell
   cd web
   $env:NEXT_PUBLIC_API_URL = "http://localhost:5000/api"
   $env:NEXT_PUBLIC_BETTER_AUTH_URL = "http://localhost:5000"
   npm run dev
   ```

4. **Run the E2E test suite** (in a third terminal):
   ```powershell
   cd web
   npx playwright test
   ```

5. **Run E2E tests with UI mode** (optional, for debugging):
   ```powershell
   cd web
   npx playwright test --ui
   ```

6. **Run E2E tests in a specific browser**:
   ```powershell
   cd web
   npx playwright test --project=chromium
   ```

### E2E Test Files

| File | Coverage |
|------|----------|
| `web/tests/e2e/auth.e2e.ts` | Registration, login, public/protected page access |
| `web/tests/e2e/dashboard.e2e.ts` | Dashboard navigation, profile management |
| `web/tests/e2e/donation-requests.e2e.ts` | Request creation, validation, unauthenticated access |
| `web/tests/e2e/donor-search.e2e.ts` | Public and authenticated donor search |
| `web/tests/e2e/chatbot.e2e.ts` | Chatbot access, messaging, frontend chat API mocking |
| `web/tests/e2e/admin-access.e2e.ts` | Admin-only routes, role-based navigation |

### External Service Mocking in E2E Tests

E2E tests avoid live external providers at the frontend API boundary:

- **ImgBB** - The browser request to `POST /api/users/me/avatar` is fulfilled
  with a mock avatar response, so the backend does not call ImgBB
- **Google Gemini** - The browser request to `POST /api/ai/chat` is fulfilled
  with a canned educational response, so the backend does not call Gemini
- **Stripe** - No Stripe checkout or webhook flow is exercised by the E2E suite

The automated E2E tests do not require live ImgBB, Gemini, or Stripe requests. Automated E2E coverage is separate from manual production verification recorded in Important Notes.

### Known Limitations

- E2E tests require both the API and frontend servers to be running simultaneously
- MongoDB must be accessible (local or Atlas)
- Public registration creates donor accounts only. Positive volunteer/admin flows
  are not automated because the suite does not use public admin registration or
  automatic admin promotion.
- Role-based E2E coverage verifies that a donor cannot access admin-only routes
  and does not see admin-only navigation.
- The automated E2E suite does not exercise live Stripe webhooks, live Gemini responses, live ImgBB uploads, or Google OAuth; those flows are outside the automated browser suite, and manual production verification status is recorded in Important Notes
- Set `DB_NAME=blood-circle-e2e-tests` on the API process to keep E2E data in a
  dedicated local database

## Deployment Guidance

Blood Circle is deployed on Vercel as two separate projects from this repository:

- **Frontend:** `https://blood-circle-web.vercel.app`
- **Backend:** `https://blood-circle-api.vercel.app`

| Vercel project | Root directory | Purpose |
|---|---|---|
| `api` | `api/` | Express 5 backend exposed as a serverless function |
| `web` | `web/` | Next.js frontend that also proxies `/api/*` to the backend |

### Request Flow in Production

1. The browser calls the frontend origin for both application APIs (`/api/...`) and Better Auth (`/api/auth/...`).
2. `web/next.config.ts` rewrites `/api/:path*` to `${API_PROXY_TARGET}/api/:path*`, so the frontend origin proxies every backend request.
3. Better Auth runs on the backend under `/api/auth/*`. Because the browser reaches it through the frontend proxy, session cookies are same-origin and Better Auth still reports the frontend origin as its `BETTER_AUTH_URL`/issuer.
4. The frontend API client requests a signed JWT from `/api/auth/token` and sends it to the proxied backend. The backend verifies JWTs using the frontend origin as issuer/audience and fetches JWKS from `SERVER_URL` (its own public origin) so verification does not round-trip through the proxy.
5. The backend entrypoint `api/src/app.js` awaits the MongoDB connection before loading Better Auth (whose MongoDB adapter is created at module evaluation time), then exports the configured Express app. Local development continues to run through `api/src/server.js`.
6. Rate limits (AI chat per user and public avatar uploads per client IP) are stored in MongoDB (`rateLimitBuckets` with a TTL index), so they are shared across serverless instances.

The proxy keeps browser API and Better Auth calls same-origin, but it is not an exclusive security boundary: the backend Vercel URL is publicly reachable. Backend authentication, authorization, validation, and rate limiting remain mandatory; do not rely on the frontend proxy to hide or protect backend endpoints.

### Production Environment Variables

**Backend Vercel project (`api/`):**

```
NODE_ENV=production
CLIENT_URL=https://blood-circle-web.vercel.app
SERVER_URL=https://blood-circle-api.vercel.app
BETTER_AUTH_URL=https://blood-circle-web.vercel.app
MONGODB_URI=<MongoDB Atlas connection string>
DB_NAME=blood_circle
BETTER_AUTH_SECRET=<long random secret>
IMGBB_API_KEY=<ImgBB API key>
PAYMENT_ENABLED=true
STRIPE_SECRET_KEY=<Stripe test secret key>
STRIPE_WEBHOOK_SECRET=<Stripe webhook signing secret for Test Mode>
STRIPE_MIN_AMOUNT_MINOR=50
STRIPE_MAX_AMOUNT_MINOR=99999999
GEMINI_API_KEY=<Google Gemini API key>
GEMINI_MODEL=gemini-3.8-flash
GOOGLE_CLIENT_ID=<optional Google OAuth client id>
GOOGLE_CLIENT_SECRET=<optional Google OAuth client secret>
```

- `PAYMENT_ENABLED=true` enables Stripe Test Mode checkout and webhook processing. Only Stripe test credentials (`sk_test_...`) are supported; live payment mode is not enabled.

**Frontend Vercel project (`web/`):**

```
API_PROXY_TARGET=https://blood-circle-api.vercel.app
```

- Do not set `NEXT_PUBLIC_API_URL` or `NEXT_PUBLIC_BETTER_AUTH_URL` in production. When they are absent, the frontend uses same-origin `/api/...` and `/api/auth/...` paths.
- `API_PROXY_TARGET` must be configured for every Vercel environment that runs a production build, including the Preview environment when Preview deployments are enabled. It must be the backend origin only (`https://blood-circle-api.vercel.app`, with no `/api` path). The production build fails clearly if it is missing.
- `API_PROXY_TARGET` is a build-time rewrite value. Changing the proxy target requires a new build/deployment; updating a runtime environment variable alone does not rebuild the Next.js rewrites.
- `BETTER_AUTH_URL` and `CLIENT_URL` must both use the frontend origin (`https://blood-circle-web.vercel.app`) because the browser talks to Better Auth through the frontend proxy. If Preview deployments use a different frontend origin, configure matching preview auth origins or disable auth-dependent preview testing.
- `SERVER_URL` must be the backend origin (`https://blood-circle-api.vercel.app`) so the backend can fetch JWKS directly.

### Google OAuth Redirect URI

When Google sign-in is enabled, register this authorized redirect URI in Google Cloud Console for the deployed frontend:

```
https://blood-circle-web.vercel.app/api/auth/callback/google
```

The redirect URI uses the frontend origin because `/api/auth/*` is proxied through the frontend.

### Deployment Verification Checklist

- Correct frontend proxy target (`API_PROXY_TARGET`) set for every frontend Vercel environment that runs a production build, including Preview when enabled
- Correct backend public URL (`SERVER_URL`) and frontend URLs (`CLIENT_URL`, `BETTER_AUTH_URL`) on the backend project
- No production `NEXT_PUBLIC_API_URL` or `NEXT_PUBLIC_BETTER_AUTH_URL` overriding same-origin paths
- CORS configuration allows the frontend origin with credentials
- Secure secrets (all `.env` values)
- MongoDB Atlas network access allows Vercel serverless functions
- Stripe Test Mode webhook URL points to `https://blood-circle-api.vercel.app/api/fundings/webhook/stripe` and uses the matching signing secret
- Google OAuth redirect URI matches `https://blood-circle-web.vercel.app/api/auth/callback/google` when enabled
- Health endpoint availability at `https://blood-circle-api.vercel.app/api/health` and through the proxy at `https://blood-circle-web.vercel.app/api/health`

A successful local environment does not by itself guarantee production behavior. Live Stripe payment mode is not enabled; only Stripe Test Mode has been configured and verified.

## Relevant Links

The following documentation files are located in the `docs/` directory:

- `docs/PROJECT_BRIEF.md` — Product requirements and assignment scope
- `docs/ARCHITECTURE.md` — System and code architecture
- `docs/DECISIONS.md` — Confirmed project and technical decisions
- `docs/DATABASE_DESIGN.md` — Database design
- `docs/AUTH_AND_RBAC.md` — Authentication and permissions
- `docs/API_CONTRACT.md` — Backend API contract

## Important Notes

| Feature | Status |
|---|---|
| Stripe Test Mode webhook | Verified — `checkout.session.completed` successfully delivered with HTTP 200 OK |
| Stripe test contribution | Verified — contribution confirmed and included in verified funding |
| Gemini live response | Verified — successfully tested in production |
| ImgBB avatar upload | Verified — production avatar upload tested successfully |
| Floating Sticky Chatbot | Verified — tested in production across dashboard routes |
| Live Stripe payments | Not enabled — Stripe Test Mode only |

- **Stripe Test Mode only:** Payment processing is configured for Stripe Test Mode. Live payment mode is not enabled.
- **Gemini integration:** Gemini chatbot integration is implemented, deployed, and successfully tested with a live production response.
- **E2E coverage:** Playwright browser tests cover only the workflows supported by the existing E2E test files and execution history. Automated E2E coverage is separate from manual production verification.
- **Secrets:** Real `.env` files are gitignored. Only `.env.example` files are tracked in version control.

