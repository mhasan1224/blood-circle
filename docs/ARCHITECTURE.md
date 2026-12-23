# Blood Circle --- System Architecture

**Project:** Blood Circle\
**Document:** Architecture Specification\
**Status:** Proposed Architecture\
**Last Updated:** 19 December 2026

------------------------------------------------------------------------

## 1. Architecture Overview

Blood Circle uses a monorepo architecture containing two independently
structured applications:

-   `api/` --- Backend REST API.
-   `web/` --- Frontend web application.
-   `docs/` --- Project documentation and engineering specifications.

The frontend communicates with the backend through HTTP APIs.

The backend owns business logic, authentication verification,
authorization, validation, database operations, and integrations with
external services.

MongoDB Atlas is the primary application database.

### High-Level Architecture

``` mermaid
flowchart TB
    U[Users: Donor / Volunteer / Admin]
    FE[Next.js Frontend]
    API[Express REST API]
    AUTH[Better Auth]
    MW[Authentication and RBAC Middleware]
    MOD[Feature Modules]
    DB[(MongoDB Atlas)]
    IMG[ImgBB]
    STRIPE[Stripe]
    GEMINI[Google Gemini]

    U --> FE
    FE --> API
    FE --> AUTH
    API --> AUTH
    API --> MW
    MW --> MOD
    MOD --> DB
    MOD --> IMG
    MOD --> STRIPE
    MOD --> GEMINI
```

The diagram represents logical responsibilities, not a requirement that
every request must pass through every component.

------------------------------------------------------------------------

## 2. Architectural Principles

The system must follow these principles:

### 2.1 Separation of Concerns

Each application layer must have a clearly defined responsibility.

Examples:

-   Routes define API endpoints and middleware composition.
-   Controllers handle HTTP request and response concerns.
-   Services implement business rules.
-   Repositories encapsulate database access where useful.
-   Models define database structure and persistence constraints.
-   Validations define input schemas.

Do not place all business logic inside controllers.

### 2.2 Modular Design

Organize backend code by business feature rather than by technical file
type alone.

A feature should own its related routes, controllers, services, models,
repositories, and validations where applicable.

### 2.3 Backend as the Authority

The backend is the source of truth for:

-   User identity.
-   User role.
-   Account status.
-   Donation request ownership.
-   Donation request status.
-   Payment status.
-   Funding totals.
-   Permission checks.

Never rely on frontend state as proof of authorization or payment
completion.

### 2.4 Explicit Dependencies

Modules should depend on clearly defined interfaces and services.

Avoid unnecessary circular dependencies and hidden shared state.

### 2.5 Testability

Business logic should be testable without requiring every external
service or the complete application to run.

Use dependency injection or small testable functions where it provides
meaningful value.

### 2.6 Simplicity

Do not introduce additional architectural patterns, infrastructure, or
dependencies without a clear project requirement.

------------------------------------------------------------------------

## 3. Repository Structure

The repository uses one Git root.

``` text
blood-circle/
│
├── api/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── shared/
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── web/
│   ├── public/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── providers/
│   │   └── types/
│   │
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── docs/
│   ├── DECISIONS.md
│   ├── PROJECT_BRIEF.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── AUTH_AND_RBAC.md
│   └── API_CONTRACT.md
│
├── AGENTS.md
├── .gitignore
└── README.md
```

This is the target organization. Existing backend files must be
preserved and integrated rather than recreated unnecessarily.

------------------------------------------------------------------------

## 4. Backend Architecture

### 4.1 Technology

-   Node.js.
-   Express 5.
-   JavaScript ESM.
-   MongoDB Atlas.
-   Mongoose.
-   Better Auth.
-   Zod.

The backend must use JavaScript ESM consistently.

Do not introduce TypeScript backend files.

### 4.2 Layer Responsibilities

#### Routes

Responsibilities:

-   Define HTTP methods and paths.
-   Attach authentication middleware.
-   Attach role authorization middleware.
-   Attach request validation middleware.
-   Connect endpoints to controllers.

Routes must remain small and declarative.

#### Controllers

Responsibilities:

-   Read validated request data.
-   Access authenticated user context.
-   Call the appropriate service.
-   Return consistent HTTP responses.

Controllers must not contain complex business rules or direct database
query logic.

#### Services

Responsibilities:

-   Implement application business rules.
-   Enforce ownership and status-transition rules.
-   Coordinate repositories and external providers.
-   Handle operations that involve multiple components.
-   Return application-level results or throw appropriate errors.

Services are the primary location for business logic.

#### Repositories

Responsibilities:

-   Encapsulate Mongoose queries.
-   Perform database reads and writes.
-   Provide reusable data-access operations.

Create repositories when they improve separation, reuse, or testability.
Avoid unnecessary wrapper functions that add no value.

#### Models

Responsibilities:

-   Define Mongoose schemas.
-   Define field types and constraints.
-   Define defaults.
-   Define indexes.
-   Define persistence-level validation.

Mongoose models must not become a replacement for service-layer
authorization or business rules.

#### Validations

Responsibilities:

-   Define Zod schemas for incoming data.
-   Validate route parameters, query parameters, and request bodies.
-   Reject malformed or invalid input before business logic executes.

Validation must not trust client-supplied ownership, roles, or account
status.

------------------------------------------------------------------------

## 5. Backend Feature Modules

The backend is organized into business modules.

### 5.1 Authentication

Responsibilities:

-   Better Auth configuration.
-   Registration and login integration.
-   Authentication endpoints.
-   JWT issuance and verification.
-   Authentication-related configuration.

Better Auth manages authentication identity and sessions.

Application authorization uses the corresponding application profile.

### 5.2 Users

Responsibilities:

-   Application user profiles.
-   Registration profile synchronization.
-   Profile updates.
-   User listing.
-   User status management.
-   Role management.
-   Donor search.

The application profile is separate from Better Auth's internal user and
session records.

### 5.3 Donation Requests

Responsibilities:

-   Create donation requests.
-   List donation requests.
-   Retrieve request details.
-   Update eligible requests.
-   Delete eligible requests.
-   Manage request status.
-   Enforce request ownership.
-   Enforce status transitions.

### 5.4 Analytics

Responsibilities:

-   Total user count.
-   Total funding.
-   Total donation request count.
-   Dashboard summary data.

Statistics must be derived from database records.

Use MongoDB aggregation through Mongoose where aggregation is
appropriate.

### 5.5 Payments and Funding

Responsibilities:

-   Create Stripe Checkout sessions.
-   Verify Stripe webhook signatures.
-   Process payment events.
-   Persist payment records.
-   Prevent duplicate event processing.
-   Calculate successful funding totals.
-   Retrieve contribution history.

The payment module must be the authority for payment state.

### 5.6 Uploads

Responsibilities:

-   Validate uploaded files.
-   Communicate with ImgBB.
-   Return safe image URLs.
-   Handle provider errors.

The ImgBB API key must never be exposed to the frontend.

### 5.7 AI

Responsibilities:

-   Receive chatbot messages.
-   Validate untrusted input and bounded client-held history.
-   Apply the shared MongoDB-backed per-user rate limit.
-   Communicate with Google Gemini.
-   Handle provider failures and safety blocks safely.
-   Return safe educational responses with a fixed medical disclaimer.

Implementation:

-   Module: `api/src/modules/ai/`.
-   Route: protected `POST /api/ai/chat` mounted in `app.js` after JSON parsing.
-   Validation: Zod strict schemas accept a trimmed `message` of 1 to 1,000
    characters and optional `history` of at most 6 completed messages (each
    strict `{ role: "user" | "assistant", content }` with trimmed 1 to 2,000
    characters).
-   Rate limiting: shared MongoDB-backed fixed window of 10 requests per
    authenticated user per 60 seconds, keyed by the authenticated auth user
    ID. Requests are counted before validation. Bucket updates are atomic, and
    expired buckets are removed through a TTL index on `resetAt`. Excess
    requests return `429 RATE_LIMITED` with `Retry-After`; if the rate-limit
    store is unavailable, requests fail closed with `503`.
-   Gemini client: native `fetch` to the documented
    `POST /v1beta/models/{model}:generateContent` endpoint with the backend-only
    `GEMINI_API_KEY` in the `x-goog-api-key` header, a 15-second timeout, and
    no SDK dependency. `GEMINI_MODEL` is optional server-side configuration
    validated as a model ID and defaults to `gemini-3.8-flash`.
-   Safety: a server-controlled system instruction limits the assistant to
    general blood donation education and treats user messages and history as
    untrusted content. The backend appends a fixed medical disclaimer to every
    reply and maps provider safety blocks to a fixed safe fallback reply.
-   Errors: missing configuration returns `503`, provider failures and malformed
    or empty responses return `502`, and timeouts return `504`, all with
    sanitized `SERVICE_UNAVAILABLE` errors. Provider details and secrets are
    never returned.

The Gemini API key must remain on the backend. Chats are not persisted;
conversation history stays in frontend React memory only. Prompt instructions
and the fixed disclaimer reduce risk but cannot guarantee medical safety.

### 5.8 Health

Responsibilities:

-   Report API availability.
-   Report database connectivity.
-   Provide a protected authentication diagnostic endpoint where needed.

Health endpoints must not expose secrets or sensitive infrastructure
details.

------------------------------------------------------------------------

## 6. Backend Request Lifecycle

A typical protected API request follows this sequence:

``` mermaid
flowchart TD
    A[Incoming HTTP Request]
    B[Request ID Middleware]
    C[CORS and Request Parsing]
    D[Route Matching]
    E[Authentication]
    F[Role Authorization]
    G[Request Validation]
    H[Controller]
    I[Service]
    J[Repository]
    K[(MongoDB)]
    L[Response]
    E1[Central Error Handler]

    A --> B --> C --> D --> E --> F --> G --> H --> I --> J --> K
    K --> I --> H --> L
    E --> E1
    F --> E1
    G --> E1
    H --> E1
    I --> E1
    J --> E1
```

The exact middleware sequence may differ for public routes,
authentication routes, webhooks, and file uploads.

### Important Exceptions

-   Better Auth routes must be mounted according to Better Auth's
    required request handling.
-   Stripe webhook routes must receive the original request body
    required for signature verification.
-   Webhook routes must not be processed through ordinary JSON parsing
    before signature verification.
-   Public endpoints do not require authentication unless their access
    policy changes.

------------------------------------------------------------------------

## 7. Authentication and Authorization Architecture

### 7.1 Authentication Provider

Better Auth manages:

-   Authentication identity.
-   Password authentication.
-   Session management.
-   JWT plugin functionality.
-   Authentication-related persistence.

### 7.2 Application User Profile

The application maintains a separate `userProfiles` collection.

Each profile references its Better Auth identity through:

`authUserId`

The application profile stores:

-   Name.
-   Email.
-   Avatar.
-   Blood group.
-   District.
-   Upazila.
-   Role.
-   Account status.

It must not store Better Auth password hashes, session secrets, or other
authentication internals.

### 7.3 JWT Verification

Protected API requests use:

`Authorization: Bearer <token>`

The backend verifies the token before loading the current application
profile.

The current profile determines the effective:

-   Role.
-   Account status.
-   User identity.
-   Application permissions.

Do not rely on stale role information supplied by the frontend.

### 7.4 Authorization

Authorization is enforced through reusable middleware and service-level
ownership checks.

Examples:

-   A donor can manage only their own eligible requests.
-   A volunteer can update requests within volunteer permissions.
-   An admin can perform administrative operations.
-   A blocked account cannot perform protected operations.

Detailed permission rules belong in `AUTH_AND_RBAC.md`.

------------------------------------------------------------------------

## 8. Frontend Architecture

### 8.1 Technology

-   Next.js App Router.
-   React.
-   TypeScript.
-   Tailwind CSS.
-   Selected component library.
-   Lucide icons where appropriate.

The frontend communicates with the backend through a centralized API
client.

### 8.2 Frontend Responsibilities

The frontend handles:

-   Page rendering.
-   User interaction.
-   Form state.
-   Client-side validation for usability.
-   API communication.
-   Loading, empty, and error states.
-   Role-aware navigation.
-   Responsive layouts.
-   Toast feedback.

The frontend must never be the only place where security rules are
enforced.

### 8.3 Frontend Folder Responsibilities

#### `src/app/`

Contains:

-   App Router layouts.
-   Public pages.
-   Authentication pages.
-   Dashboard route groups.
-   Route-level loading and error UI.

#### `src/components/`

Contains reusable UI components shared across features.

Examples:

-   Buttons.
-   Form fields.
-   Dialogs.
-   Tables.
-   Navigation.
-   Loading indicators.

#### `src/features/`

Contains feature-specific frontend code.

Examples:

-   Authentication.
-   Users.
-   Donor search.
-   Donation requests.
-   Funding.
-   Chatbot.
-   Analytics.

Feature-specific components and hooks should remain near their related
feature.

#### `src/hooks/`

Contains genuinely shared custom React hooks.

Do not move every feature hook into this folder.

#### `src/lib/`

Contains shared utilities and infrastructure.

Examples:

-   API client.
-   Authentication helpers.
-   Formatting utilities.
-   Shared constants.

#### `src/providers/`

Contains application-level providers where needed.

#### `src/types/`

Contains shared TypeScript types.

Prefer feature-specific types inside their feature folders when they are
not shared.

------------------------------------------------------------------------

## 9. Frontend Route Architecture

The following is the intended route structure.

### Public Routes

-   `/`
-   `/search-donors`
-   `/donation-requests`
-   `/login`
-   `/register`
-   `/funding`

### Protected Routes

-   `/dashboard`
-   `/dashboard/profile`
-   `/dashboard/create-donation-request`
-   `/dashboard/my-donation-requests`
-   `/dashboard/donation-requests/[id]`
-   `/dashboard/all-users`
-   `/dashboard/all-blood-donation-request`
-   `/dashboard/chatbot`

The dashboard layout and navigation must adapt to the authenticated
user's role. The Donation assistant navigation link is available to all
roles, and `/dashboard/chatbot` is rendered inside the shared protected
dashboard layout with the `web/src/features/chatbot/` feature module.
The chatbot page keeps conversation state in React memory only, renders
assistant replies as plain text, and displays a persistent medical disclaimer.

A hidden navigation link is not sufficient protection. The backend must
independently enforce access.

The final route grouping may use Next.js route groups without changing
the public URL structure.

------------------------------------------------------------------------

## 10. Frontend-to-Backend Communication

All application API communication must use a centralized API client.

The API client should provide:

-   A consistent base URL.
-   Consistent headers.
-   Authentication token handling.
-   JSON request handling.
-   Error response normalization.
-   Appropriate request and response typing.

Avoid scattering raw `fetch()` calls with duplicated configuration
throughout the application.

### Authentication Flow

1.  User submits login credentials.
2.  Frontend sends credentials to Better Auth.
3.  Better Auth authenticates the user and establishes the appropriate
    session.
4.  Frontend obtains the JWT using the configured Better Auth JWT flow.
5.  Frontend sends the JWT to protected application APIs.
6.  Backend verifies the JWT and loads the current application profile.
7.  Backend enforces the user's current role and status.

The Better Auth session token and the signed JWT are different
credentials. Do not treat them as interchangeable.

### Error Handling

Backend responses must follow a consistent response contract.

Frontend error handling must:

-   Display understandable messages.
-   Avoid exposing internal server errors.
-   Use toast notifications for success and error feedback.
-   Handle expired authentication.
-   Handle blocked accounts.
-   Handle network and provider failures.

------------------------------------------------------------------------

## 11. Database Architecture

MongoDB Atlas is the primary database.

Mongoose manages application collections.

Better Auth uses its supported MongoDB adapter for authentication
persistence.

Application data and authentication data must have clear ownership
boundaries.

### Application Collections

The initial application data model includes:

-   `userProfiles` (including embedded volunteer-application state and
    history)
-   `donationRequests`
-   Payment or funding records.
-   `rateLimitBuckets` for shared fixed-window rate-limit counters, with a TTL
    index on `resetAt` for cleanup.

Additional collections may be introduced only when required by an
approved feature or persistence design. Volunteer-application approval and
role promotion are atomic single-document updates on `userProfiles`.

Detailed schemas, indexes, references, and data lifecycle rules belong
in `DATABASE_DESIGN.md`.

------------------------------------------------------------------------

## 12. External Service Architecture

### 12.1 ImgBB

Flow:

1.  Frontend submits an image through the application API.
2.  Backend validates the declared MIME type, file magic-byte signature, and
    2 MB size limit. Content validation is signature-only; it does not perform
    full image decoding, re-encoding, or malware scanning.
3.  Backend communicates with ImgBB using a server-side API key and a 15-second
    provider timeout, with an `AbortController` fallback when
    `AbortSignal.timeout` is unavailable.
4.  Backend validates that the returned URL satisfies the exact HTTPS
    `i.ibb.co` policy and returns the safe URL.
5.  Registration submits the approved URL as the optional Better Auth `image`
    field, or an authenticated profile upload persists the URL directly on the
    application profile.

Routes:

- `POST /api/uploads/avatar` is public for pre-registration uploads and does
  not persist a profile. It is protected by a shared MongoDB-backed fixed-window
  rate limit of 10 requests per client IP per 10 minutes. The limiter runs
  before validation and file handling, counts rejected requests, updates
  buckets atomically, and relies on a TTL index to remove expired buckets.
  Excess requests return `429 RATE_LIMITED` with `Retry-After`; if the store is
  unavailable, the endpoint fails closed with `503`. Production should still
  provide edge/gateway abuse monitoring and ImgBB quota controls as additional
  controls.
- `POST /api/users/me/avatar` requires a verified JWT and persists the
  approved URL only for the authenticated profile.

ImgBB uploads and subsequent registration or database persistence are not
transactional. A successful ImgBB upload may remain hosted on ImgBB if
subsequent registration or database persistence fails. No automatic cleanup or
reconciliation mechanism currently exists.

Multer uses bounded in-memory storage for multipart parsing; uploads are not
written to server disk. The HTTP server enforces a 30-second request timeout, a
15-second header timeout, and a 5-second keep-alive timeout. Provider and
validation errors must not expose the API key or provider internals.

### 12.2 Stripe

Blood Circle uses the existing US Stripe account confirmed by the
project owner. USD is the application's fixed payment currency.

Flow:

1.  An authenticated user initiates funding.
2.  Frontend submits the requested amount as `amountMinor`.
3.  Backend validates the amount as a positive safe integer representing
    USD cents.
4.  Backend assigns the fixed Stripe currency `usd`; the frontend cannot
    select or override the currency.
5.  Backend creates a pending funding/payment record and a Stripe
    Checkout session.
6.  Frontend redirects the user to Checkout.
7.  Stripe processes the payment.
8.  Stripe sends a webhook event to the backend.
9.  Backend verifies the webhook signature using the original request
    body.
10. Backend processes the event idempotently.
11. Backend updates the payment and funding records using verified
    provider events.
12. Funding statistics include only verified successful payments.

Currency and amount rules:

-   Store the currency code as uppercase `USD`.
-   Use lowercase `usd` when creating Stripe Checkout sessions.
-   One USD equals 100 cents.
-   Store monetary amounts as integer minor units.
-   Never use floating-point arithmetic for financial calculations.
-   Validate configured minimum and maximum contribution amounts on the
    backend.
-   Do not accept a currency supplied by the frontend.
-   Only verified successful payments contribute to total funding.

The success redirect is not proof of payment. Production payment
activation requires the Stripe account and production configuration
checks documented in `DECISIONS.md`.

### 12.3 Google Gemini

Flow:

1.  Frontend sends a chatbot message and up to 6 completed history messages
    to the application API.
2.  Backend authenticates and authorizes the active user.
3.  Backend applies the shared MongoDB-backed per-user rate limit.
4.  Backend validates the request body with strict schemas.
5.  Backend builds the Gemini request with the server-controlled system
    instruction, bounded contents, and output token limit.
6.  Backend calls Gemini `generateContent` with native `fetch`, the
    server-side API key header, and a 15-second timeout.
7.  Backend maps safety blocks to a fixed safe fallback reply and maps provider
    failures, malformed responses, empty replies, and timeouts to sanitized
    errors.
8.  Backend appends the fixed medical disclaimer and returns plain text.
9.  Frontend renders the reply as text, shows toasts/error alerts with retry,
    and keeps conversation state in React memory only.

The frontend must never receive the Gemini API key or select the model.
Rate limiting uses shared MongoDB fixed-window buckets keyed by the
authenticated user ID, so it coordinates across API instances and serverless
workers. Bucket updates are atomic, expired buckets are removed by a TTL
index, and store failures fail closed with `503`.

------------------------------------------------------------------------

## 13. Security Architecture

Security must be enforced at the backend boundary.

### Authentication

-   Verify JWT signatures.
-   Validate token claims.
-   Check the current application profile.
-   Reject invalid or expired tokens.

### Authorization

-   Enforce role permissions.
-   Enforce resource ownership.
-   Enforce account status.
-   Prevent unauthorized role and status changes.

### Input Validation

-   Validate request bodies.
-   Validate query parameters.
-   Validate route parameters.
-   Reject unexpected or invalid values where appropriate.

### Data Protection

-   Do not return password hashes.
-   Do not expose authentication internals.
-   Do not expose API secrets.
-   Return only fields required by each endpoint.

### Payment Security

-   Verify webhook signatures using the original request body.
-   Use server-side payment state.
-   Process events idempotently.
-   Enforce USD as the fixed payment currency.
-   Validate positive safe-integer amounts in USD cents on the backend.
-   Do not accept a currency supplied by the frontend.
-   Avoid floating-point currency calculations.
-   Include only verified successful payments in funding totals.

### External Integrations

-   Keep API keys on the backend.
-   Apply suitable request limits.
-   Handle provider failures safely.

------------------------------------------------------------------------

## 14. Error Handling and Observability

The backend must use centralized error handling.

Application errors should contain:

-   HTTP status.
-   Stable error code.
-   Safe user-facing message.
-   Optional validation details.
-   Request ID.

Unexpected internal errors must not expose stack traces or secrets to
clients.

Request IDs should allow a client-reported failure to be correlated with
server logs.

Logs must avoid:

-   Passwords.
-   JWTs.
-   Session cookies.
-   API keys.
-   Payment secrets.
-   Unnecessary personal data.

------------------------------------------------------------------------

## 15. Testing Architecture

Testing should be organized around risk and responsibility.

### Unit Tests

Test isolated functions and business rules.

Examples:

-   Role validation.
-   Donation status transitions.
-   Ownership checks.
-   Payment event processing rules.
-   Input validation.

### Integration Tests

Test interactions between components.

Examples:

-   Protected API routes.
-   Authentication middleware.
-   Role authorization.
-   Database-backed services.
-   Donation request workflows.

### External Service Tests

Use mocks or controlled test environments for:

-   Stripe.
-   ImgBB.
-   Gemini.

Do not make ordinary automated tests depend on live external services.

### Frontend Tests

Add appropriate tests for important user interactions, forms, and
feature behavior when frontend implementation begins.

### End-to-End Tests

Verify critical workflows across frontend and backend before final
deployment.

------------------------------------------------------------------------

## 16. Deployment Architecture

The frontend and backend may be deployed independently.

Expected deployment responsibilities:

-   Frontend hosting: Next.js-compatible hosting.
-   Backend hosting: Node.js-compatible hosting.
-   Database: MongoDB Atlas.
-   Image hosting: ImgBB.
-   Payments: Stripe.
-   AI: Google Gemini.

Production configuration must use environment variables.

Deployment must verify:

-   Correct frontend API base URL.
-   Correct backend public URL.
-   CORS configuration.
-   Better Auth base URL and trusted origins.
-   Secure secrets.
-   MongoDB network access.
-   Stripe webhook URL and secret.
-   Health endpoint availability.

Do not assume a successful local environment guarantees a successful
production deployment.

------------------------------------------------------------------------

## 17. Scalability and Future Considerations

The initial implementation should remain simple and appropriate for
assignment scope.

Potential future improvements include:

-   Pagination and optimized filtering.
-   Additional database indexes.
-   Rate limiting.
-   Background processing.
-   Caching.
-   More detailed audit logs.
-   Advanced analytics.
-   Notification services.

These improvements must not be introduced prematurely.

Each addition requires a clear functional or operational reason.

------------------------------------------------------------------------

## 18. Architecture Rules for AI Coding Agents

Any AI coding agent working on Blood Circle must:

1.  Read `AGENTS.md` before implementing a task.
2.  Read relevant architecture and feature documentation.
3.  Inspect existing files before proposing changes.
4.  Preserve existing working functionality.
5.  Follow JavaScript ESM in the backend.
6.  Follow the established modular and layered architecture.
7.  Keep business logic out of route files and controllers.
8.  Enforce security on the backend.
9.  Add or update tests for changed behavior.
10. Run relevant tests before reporting completion.
11. Explain important implementation decisions.
12. Never invent environment variables, credentials, or API behavior.
13. Avoid unrelated refactoring.
14. Avoid unnecessary dependencies.
15. Report incomplete work and known limitations honestly.

An agent must not implement an entire application in one uncontrolled
operation.

Work must be divided into reviewable features.

------------------------------------------------------------------------

## 19. Related Documents

-   `DECISIONS.md` --- Confirmed technical and product decisions.
-   `PROJECT_BRIEF.md` --- Assignment requirements and product scope.
-   `DATABASE_DESIGN.md` --- Collections, schemas, indexes, and
    relationships.
-   `AUTH_AND_RBAC.md` --- Authentication and permission rules.
-   `API_CONTRACT.md` --- API endpoints and response formats.
-   `AGENTS.md` --- AI coding agent instructions.

------------------------------------------------------------------------

**End of Architecture Specification**
