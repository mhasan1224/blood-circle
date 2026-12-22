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
- **Funding** — Stripe Test Mode contributions with webhook verification
- **AI chatbot** — Backend-only Google Gemini integration for blood donation education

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
| Testing | Node.js built-in test runner, Supertest, Vitest 4.1.12 |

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
```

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

- **Backend tests:** `cd api && npm test` — Uses Node.js built-in test runner with Supertest for HTTP integration tests. External services (Stripe, ImgBB, Gemini) are tested with mocks.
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

Authenticated users can ask general blood donation education questions through the protected `/dashboard/chatbot` page. The backend calls Google Gemini with a server-controlled system instruction that limits responses to blood donation education and appends a fixed medical disclaimer to every reply.

## External Integrations

### Stripe (Payments)

- **Purpose:** Process USD contributions through Stripe Checkout in Test Mode
- **Configuration:** Backend-only secret key and webhook secret; configured through environment variables
- **Security:** Webhook signatures are verified using the original request body; frontend never determines payment success
- **Status:** Test Mode only; implementation covered by mock-backed automated tests

### Google Gemini (AI Chatbot)

- **Purpose:** Provide general blood donation education responses
- **Configuration:** Backend-only API key; model defaults to `gemini-3.8-flash`; 15-second request timeout
- **Security:** API key is sent only in the `x-goog-api-key` header; never exposed to frontend or clients
- **Status:** Implementation and mock-backed tests complete; live provider responses not yet verified

### ImgBB (Image Hosting)

- **Purpose:** Host user avatar images
- **Configuration:** Backend-only API key; 2 MB file size limit; validated MIME types and magic-byte signatures
- **Security:** API key is backend-only; returned URLs are validated against the approved `i.ibb.co` host policy
- **Status:** Implementation covered by mock-backed automated tests

## Testing Instructions

### Backend Tests

From the `api/` directory:

```powershell
npm test
```

Runs all backend unit and integration tests using the Node.js built-in test runner. External services are mocked; tests do not depend on live Stripe, ImgBB, or Gemini services.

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

The automated E2E tests do not require live ImgBB, Gemini, or Stripe requests.

### Known Limitations

- E2E tests require both the API and frontend servers to be running simultaneously
- MongoDB must be accessible (local or Atlas)
- Public registration creates donor accounts only. Positive volunteer/admin flows
  are not automated because the suite does not use public admin registration or
  automatic admin promotion.
- Role-based E2E coverage verifies that a donor cannot access admin-only routes
  and does not see admin-only navigation.
- Live provider verification (Stripe webhooks, Gemini responses, ImgBB uploads, Google OAuth) is not performed
- Set `DB_NAME=blood-circle-e2e-tests` on the API process to keep E2E data in a
  dedicated local database

## Deployment Guidance

Blood Circle can be deployed with independently hosted frontend and backend applications.

### Expected Deployment Responsibilities

- **Frontend hosting:** Next.js-compatible hosting
- **Backend hosting:** Node.js-compatible hosting
- **Database:** MongoDB Atlas
- **Image hosting:** ImgBB
- **Payments:** Stripe (Test Mode during development)
- **AI:** Google Gemini

### Deployment Verification Checklist

- Correct frontend API base URL (`NEXT_PUBLIC_API_URL`)
- Correct backend public URL (`SERVER_URL`, `CLIENT_URL`)
- CORS configuration
- Better Auth base URL and trusted origins (`BETTER_AUTH_URL`)
- Secure secrets (all `.env` values)
- MongoDB network access
- Stripe webhook URL and signing secret
- Health endpoint availability

A successful local environment does not guarantee a successful production deployment. Production payment activation requires additional Stripe account and configuration verification.

## Relevant Links

The following documentation files are located in the `docs/` directory:

- `docs/PROJECT_BRIEF.md` — Product requirements and assignment scope
- `docs/ARCHITECTURE.md` — System and code architecture
- `docs/DECISIONS.md` — Confirmed project and technical decisions
- `docs/DATABASE_DESIGN.md` — Database design
- `docs/AUTH_AND_RBAC.md` — Authentication and permissions
- `docs/API_CONTRACT.md` — Backend API contract

## Important Notes

- **No live provider verification:** Stripe Test Mode webhook delivery, live Gemini responses, and live ImgBB avatar delivery have not been verified end-to-end. These features are implemented and covered by mock-backed automated tests only.
- **E2E coverage:** Playwright browser tests cover authentication, dashboard access, profile management, donation request creation, donor search, chatbot access and interaction, and donor denial of admin-only routes.
- **Stripe Test Mode only:** Payment processing is configured for Stripe Test Mode. Live mode is not enabled and requires production verification.
- **No secrets committed:** Real `.env` files are gitignored. Only `.env.example` files are tracked in version control.

