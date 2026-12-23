# Blood Circle — Architecture Decision Register

**Project:** Blood Circle  
**Tagline:** Connecting Donors. Saving Lives.  
**Document:** Architecture Decision Register  
**Status:** Active  
**Last Updated:** 19 December 2026

---

## 1. Purpose

This document records the technical, architectural, security, and product decisions for Blood Circle.

It serves as the authoritative source for project decisions.

All developers, AI coding agents, and future contributors must follow these decisions.

If an implementation conflicts with this document, the conflict must be identified and resolved before implementation.

Do not silently introduce alternative technologies or architectural patterns.

---

## 2. Decision Status Definitions

- **Accepted:** Final decision. Implementation must follow it.
- **Proposed:** Under consideration; not approved for implementation.
- **Pending:** Requires verification or additional information.
- **Superseded:** Replaced by a newer decision.

---

## 3. Project Architecture Decisions

### D-001: Project Name

**Status:** Accepted

Project name: Blood Circle.

Tagline: Connecting Donors. Saving Lives.

### D-002: Repository Strategy

**Status:** Accepted

Use a single Git monorepo.

Repository structure:

- `api/` — Backend application.
- `web/` — Frontend application.
- `docs/` — Engineering documentation.

Maintain one Git repository and one GitHub repository.

Backend and frontend changes must have separate, meaningful commits.

Commit message conventions:

- `feat(api):` Backend features.
- `fix(api):` Backend fixes.
- `test(api):` Backend tests.
- `refactor(api):` Backend refactoring.
- `feat(web):` Frontend features.
- `fix(web):` Frontend fixes.
- `test(web):` Frontend tests.
- `docs:` Documentation changes.
- `chore:` Repository and tooling changes.

Do not create artificial commits solely to increase commit count.

### D-003: Backend Language

**Status:** Accepted

Use JavaScript with ECMAScript Modules (ESM).

Backend requirements:

- Node.js.
- Express 5.
- JavaScript `.js` files.
- `"type": "module"` in `api/package.json`.
- `import` and `export`.
- Explicit `.js` extensions for relative imports.
- `async/await` for asynchronous operations.

Do not use TypeScript for the backend.

Do not mix CommonJS and ESM.

Use JSDoc where complex function contracts or data structures require documentation.

### D-004: Frontend Technology

**Status:** Accepted

Use:

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS.
- A suitable component library selected during frontend setup.
- Lucide icons where appropriate.

Frontend and backend must remain independently organized within the monorepo.

### D-005: Backend Architecture

**Status:** Accepted

Use a modular, feature-based architecture with clear separation of responsibilities.

Each feature may contain:

- Routes.
- Controllers.
- Services.
- Repositories.
- Models.
- Validations.

Responsibilities:

- Routes: HTTP endpoint definitions and middleware composition.
- Controllers: HTTP request and response handling.
- Services: Business logic and application rules.
- Repositories: Database access abstraction where useful.
- Models: Mongoose schemas and models.
- Validations: Request and input validation.

Do not introduce unnecessary abstraction layers.

### D-006: Database

**Status:** Accepted

Use MongoDB Atlas as the hosted database.

Use Mongoose for application database operations.

Requirements:

- Mongoose models for application collections.
- Mongoose schema validation.
- Mongoose queries for normal database operations.
- MongoDB aggregation through `Model.aggregate()` when required.
- Appropriate indexes and unique constraints.
- Consistent data modeling.

Do not use the native MongoDB driver for ordinary application CRUD operations.

An exception requires a documented technical justification.

### D-007: Authentication Provider

**Status:** Accepted

Use Better Auth with its supported MongoDB adapter.

Authentication requirements:

- Email and password registration.
- Email and password login.
- Session management through Better Auth.
- JWT plugin for API authentication.
- No mandatory email verification.
- No social login.
- No password reset feature unless assignment requirements change.

Never implement a second, competing authentication system.

### D-008: Application User Profiles

**Status:** Accepted

Keep Better Auth authentication data separate from application profile data.

Application profile collection:

`userProfiles`

Use `authUserId` to associate an application profile with the Better Auth user ID.

The profile collection must not store:

- Password hashes.
- Authentication sessions.
- Authentication secrets.
- Internal Better Auth credential data.

Application-specific fields include:

- Name.
- Email.
- Avatar.
- Blood group.
- District.
- Upazila.
- Role.
- Account status.

Default role: `donor`.

Default account status: `active`.

Email is immutable through the ordinary profile update API.

### D-009: Authentication and Authorization

**Status:** Accepted

Use JWT verification for protected backend API endpoints.

Use role-based access control (RBAC).

Supported application roles:

- `admin`
- `volunteer`
- `donor`

Account statuses:

- `active`
- `blocked`

Authentication and authorization are separate concerns.

The backend must enforce permissions independently of frontend visibility.

Never trust a role, user ID, or account status supplied by the client.

### D-010: Input Validation

**Status:** Accepted

Use Zod for API-boundary validation.

Use Mongoose validation for database-level document constraints.

Business rules must be enforced in the service layer.

Validate:

- Request bodies.
- Query parameters.
- Route parameters.
- Environment variables.
- External provider responses where appropriate.

Do not rely exclusively on frontend validation.

### D-011: Error Handling

**Status:** Accepted

Use centralized error handling.

Requirements:

- Consistent JSON error responses.
- Appropriate HTTP status codes.
- Stable application error codes.
- Request ID tracking.
- Safe production error messages.
- Internal error logging without exposing secrets.

Never return stack traces or sensitive implementation details to clients in production.

---

## 4. Authentication and User Management Decisions

### D-012: Registration

**Status:** Accepted

Registration must collect:

- Name.
- Email.
- Password.
- Password confirmation.
- Optional avatar upload.
- Blood group.
- District.
- Upazila.

Password confirmation is a validation input and must never be stored.

Default role and status must be assigned by the backend.

Users must not be able to assign themselves privileged roles.

### D-013: User Profile Synchronization

**Status:** Accepted

A Better Auth user must have a corresponding application profile.

Profile synchronization must:

- Use the stable Better Auth user ID.
- Avoid overwriting existing user-managed profile fields during repeated synchronization.
- Handle duplicate profile creation safely.
- Provide a recovery strategy for partial failures.

Do not claim that Better Auth user creation and Mongoose profile creation are transactionally atomic unless that guarantee is explicitly implemented and verified.

### D-014: User Management Permissions

**Status:** Accepted

Admin can:

- View all users.
- Filter active and blocked users.
- Block and unblock users.
- Promote donors to volunteers only after an active Admin approves a pending
  volunteer application.
- Promote donors or volunteers to admins.

Volunteer and donor roles must not receive administrative user-management permissions.

A blocked user must not be allowed to perform protected application actions.

---

## 5. Payment Decisions

### D-015: Payment Gateway

**Status:** Accepted

Use Stripe as the payment gateway.

SSLCommerz is not the selected payment provider for this project.

Stripe is selected because the user reports that SSLCommerz is currently unavailable for their intended use.

Implementation must use official Stripe APIs and SDKs.

Do not implement SSLCommerz-specific services, credentials, database fields, or payment flows.

### D-016: Stripe Development Mode

**Status:** Accepted

Use Stripe Test Mode during development.

Requirements:

- Test API credentials.
- Test Checkout sessions.
- Test payment success and failure.
- Test webhook processing.
- Test duplicate event handling.
- Test payment status transitions.

Never use real payment credentials in automated tests.

Never commit Stripe secrets to Git.

### D-017: Stripe Production Eligibility

**Status:** Pending verification

The project will use the user's existing US Stripe account.

The existence of the account does not automatically confirm that production payments are ready.

Before enabling production payments, verify:

- The Stripe account is active and accessible to the user.
- The account's business and identity verification requirements are satisfied.
- USD payments are enabled and supported by the account.
- The account's payout bank account and settlement arrangements are configured.
- Live Mode payment processing is available.
- Production webhook endpoint and signing secret are configured.

Use Stripe Test Mode during development.

Do not use fabricated business addresses, identities, or bank information.
Do not share or expose Stripe account credentials.

### D-018: Stripe Checkout

**Status:** Accepted

Use Stripe Checkout as the initial payment experience.

The backend must create Checkout sessions.

The frontend must not independently determine the payable amount or payment status.

Payment amounts must be calculated and validated by the backend.

### D-019: Payment Verification

**Status:** Accepted

A browser success redirect must never be treated as proof of successful payment.

Use Stripe webhook events for authoritative payment processing.

Requirements:

- Verify webhook signatures using the official Stripe SDK.
- Use the original request body required for signature verification.
- Verify relevant Stripe event types.
- Validate the associated payment and funding records.
- Handle duplicate webhook delivery idempotently.
- Prevent unauthorized payment status changes.
- Record relevant Stripe identifiers.

### D-020: Payment Data and Currency

**Status:** Accepted

The selected payment currency for Blood Circle is USD.

The project will use the user's US Stripe account for payment processing.

Currency rules:

- USD is the application's fixed payment currency.
- Use the ISO currency code `USD` in application records.
- Use `usd` when creating Stripe Checkout sessions.
- Do not allow the frontend to select or override the payment currency.
- The backend must remain authoritative for payment amount and currency.
- Store monetary amounts as integer minor units.
- For USD, one dollar equals 100 cents.
- Never use floating-point arithmetic for financial calculations.
- Validate minimum and maximum contribution amounts on the backend. The
  Stripe USD provider bounds are 50 to 99,999,999 cents ($0.50 to
  $999,999.99); application configuration may narrow this range.

Production payment activation remains subject to the verification requirements in D-017.

### D-021: Payment Security

**Status:** Accepted

Payment secrets must remain exclusively on the backend.

Expected environment variables include:

- `PAYMENT_ENABLED`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_MIN_AMOUNT_MINOR`
- `STRIPE_MAX_AMOUNT_MINOR`

The publishable key may be exposed to the frontend only when required by the selected Stripe integration.

Never expose secret keys in:

- Frontend source code.
- Browser responses.
- Git commits.
- Logs.
- Public documentation.

Checkout and webhook processing are restricted to Stripe test mode. The local
Stripe CLI can forward the required events with:

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired,payment_intent.payment_failed --forward-to localhost:5000/api/fundings/webhook/stripe
```

Use Stripe's official test cards for local testing; never put the displayed
webhook signing secret in source control or chat.

---

## 6. File Upload Decisions

### D-022: Image Hosting

**Status:** Accepted

Use ImgBB for image hosting.

The API key must remain on the backend.

Image uploads must be validated for:

- Allowed file types.
- File size.
- Upload errors.
- Valid returned image URLs.

Do not trust arbitrary image URLs supplied by clients.

Public registration avatar uploads are protected by a shared MongoDB-backed
fixed-window limit of 10 requests per client IP per 10 minutes. Bucket updates
are atomic, expired buckets are removed through a TTL index, and excess
requests return `429 RATE_LIMITED` with `Retry-After`. If the rate-limit store
is unavailable, the endpoint fails closed with `503 SERVICE_UNAVAILABLE`.

---

## 7. AI Integration Decisions

### D-023: AI Provider and Chatbot Behavior

**Status:** Accepted

Use Google Gemini API for the Blood Circle chatbot.

The Gemini API key must remain on the backend. The backend integrates with the
documented Gemini REST `generateContent` endpoint using native `fetch`, sends
the backend-only `GEMINI_API_KEY` in the `x-goog-api-key` header, applies a
15-second request timeout, and does not require the Gemini SDK. The optional
server-side `GEMINI_MODEL` configuration defaults to the stable
`gemini-3.8-flash` model, is validated as a model ID, and is never accepted
from the frontend. Requests use `systemInstruction`, `contents`, and
`generationConfig.maxOutputTokens`; unsupported tuning fields are not sent.

The chatbot is intended for general blood donation information, including:

- Donation eligibility basics.
- Donation preparation.
- Donation process.
- Aftercare.
- General blood donation education.

The chatbot must clearly communicate that it does not replace professional
medical advice. It must not independently diagnose medical conditions,
prescribe treatment, or provide personalized medical clearance for blood
donation. A server-controlled system instruction treats user messages and
client-supplied history as untrusted content, refuses unrelated or harmful
requests, recommends qualified healthcare professionals for personal medical
questions, and directs urgent symptoms to emergency services. Provider safety
blocks return a fixed safe fallback reply. Every reply includes a fixed medical
disclaimer. These controls reduce risk but do not guarantee medical safety.

The endpoint is protected `POST /api/ai/chat`. Input is validated strictly:
`message` is trimmed to 1–1,000 characters and optional `history` contains at
most 6 completed messages with `user` or `assistant` roles and trimmed content
of 1–2,000 characters. The backend does not persist chats; bounded history is
held by the frontend in React memory only for the current browser session.

The server enforces a shared MongoDB-backed fixed-window limit of 10 requests
per authenticated user per 60 seconds, returning `429 RATE_LIMITED` with
`Retry-After` when exceeded. Bucket updates are atomic, and expired buckets are
removed through a TTL index on the reset timestamp. If the rate-limit store is
unavailable, requests fail closed with `503 SERVICE_UNAVAILABLE`. The limit is
shared across API instances and serverless workers.

The frontend route `/dashboard/chatbot` uses the centralized authenticated API
client, is reachable from the role-aware dashboard navigation for every role,
renders replies as plain text, shows a persistent disclaimer, and provides
loading, empty, error, retry, and new-conversation states.

---

## 8. Location and Blood Group Decisions

### D-024: Blood Groups

**Status:** Accepted

Support the following eight blood groups:

- A+
- A-
- B+
- B-
- AB+
- AB-
- O+
- O-

Use a consistent canonical representation across frontend, backend, validation, and database models.

### D-025: Bangladesh Geographic Data

**Status:** Accepted

The application initially targets Bangladesh.

Use Bangladesh district and upazila data.

Canonical shared dataset:

`shared/data/bangladesh-locations.json`

Its source provenance, verification, licensing, and update procedure are
documented in `shared/data/README.md`. Frontend and backend consumers must use
this same file; district/upazila names remain the persisted profile fields,
with division used only as selection and validation context.

Do not independently hardcode inconsistent district and upazila lists in multiple frontend components.

Keep geographic data reusable and consistent.

---

## 9. Testing and Code Quality Decisions

### D-026: Automated Testing

**Status:** Accepted

Use Node.js built-in test runner for backend automated tests.

Use Supertest for HTTP integration tests where appropriate.

Tests must cover:

- Validation.
- Authentication.
- Authorization.
- Service business rules.
- Database-related behavior.
- API responses.
- Error handling.
- Payment verification.
- Webhook idempotency.

External integrations must be tested using mocks or official test environments.

Never use production payment credentials in automated tests.

### D-027: AI-Assisted Development

**Status:** Accepted

Use GitHub Copilot Agent Mode in VS Code.

AI agents must follow:

- `AGENTS.md`
- `ARCHITECTURE.md`
- `DATABASE_DESIGN.md`
- `API_CONTRACT.md`
- `AUTH_AND_RBAC.md`
- `DECISIONS.md`

Development workflow:

1. Inspect existing code.
2. Understand the relevant requirements.
3. Propose an implementation plan.
4. Implement one cohesive feature at a time.
5. Write or update tests.
6. Run relevant tests.
7. Review the implementation.
8. Verify the result.
9. Create a meaningful Git commit.

AI-generated code must not be accepted without review.

Agents must not independently change accepted architectural decisions.

### D-028: Code Quality

**Status:** Accepted

Prioritize:

- Readability.
- Maintainability.
- Reusability.
- Security.
- Clear separation of concerns.
- Consistent naming.
- Testability.
- Assignment compliance.

Avoid:

- Unnecessary abstractions.
- Duplicate business logic.
- Hardcoded shortcuts.
- Unvalidated external input.
- Unnecessary dependencies.
- Unrequested features.
- Fake test results.
- Unverified implementation claims.

---

## 10. Scope and Assignment Compliance

### D-029: Feature Scope

**Status:** Accepted

Implement the assignment's required functionality first.

Do not introduce unrelated product features.

Optional features may be considered only after all required features are complete and verified.

### D-030: Volunteer Permissions

**Status:** Accepted

Follow the detailed volunteer requirements:

- Volunteers can view all donation requests.
- Volunteers can filter donation requests.
- Volunteers can update donation request status.

Volunteers must not receive admin-only user management or unrestricted administrative permissions.

Where the assignment's introductory description conflicts with its detailed permission requirements, the detailed restrictions take precedence.

---

## 11. Repository and Secret Management

### D-031: Environment Configuration

**Status:** Accepted

Maintain separate environment configuration for:

- `api/.env`
- `api/.env.example`
- `web/.env.local`
- `web/.env.example`

Only example files may be committed.

Never commit real secrets, credentials, database connection strings, or private API keys.

### D-032: Git Commit Policy

**Status:** Accepted

Use meaningful commits that represent independent development work.

Keep API and Web changes distinguishable through commit prefixes.

Do not rewrite or discard working code merely to increase the number of commits.

### D-033: Documentation Authority

**Status:** Accepted

This document is the authoritative record of architectural decisions.

When a decision changes:

1. Update its status.
2. Record the new decision.
3. Explain why it changed.
4. Identify affected documentation.
5. Update affected implementation and configuration.
6. Commit the documentation change.

Never silently preserve superseded decisions in active project instructions.

### D-034: Donation Request Permissions and Donor Assignment

**Status:** Accepted

Apply the detailed Feature 04 authorization rules:

- Public registration and request creation do not grant elevated roles;
  only donors may create donation requests.
- A donor can edit or delete only their own pending request.
- A request creator may cancel their own in-progress request.
- A donor confirming a pending request is atomically recorded as its assigned
  donor using the authenticated profile's ID, name, and email.
- Only the assigned donor may mark an in-progress request done; the assigned
  donor may also cancel it.
- Volunteers may update any in-progress request to done or canceled, but may
  not confirm, create, edit, or delete requests.
- Admins may transition pending requests to in-progress and in-progress
  requests to done or canceled, and may delete requests in any status. Admins
  may not create requests or edit request content.
- Terminal statuses cannot be reopened. Donation dates must be valid
  `YYYY-MM-DD` calendar dates that are today or later in `Asia/Dhaka`.
- Public responses retain the exact approved field allowlist and never expose
  requester or assigned-donor identity. Assigned-donor identity is private.

This decision resolves the Feature 04 implementation rules against the
detailed assignment restrictions and is reflected in `API_CONTRACT.md`,
`DATABASE_DESIGN.md`, and `AUTH_AND_RBAC.md`.

---

### D-035: Google OAuth and Volunteer Application Workflow

**Status:** Accepted

Google OAuth is optional and remains disabled when both
`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are absent; a partially
configured pair must be rejected. Email/password authentication remains fully
functional without Google credentials.

Google authentication security requirements:

- Require a verified provider email; reject unverified Google users before
  creating an application profile.
- Disable implicit account linking and avoid trusting Google as a trusted
  linking provider. Linking requires a matching existing local account with a
  verified email.
- Preserve returning users' existing database roles and account status.
- New Google users receive `role: "donor"`, `status: "active"`, and
  `volunteerApplication.status: "not_applied"`, with null location/avatar.
- Configure the authorized callback as `/api/auth/callback/google`.

Registration accepts optional validated `registrationRole` intent
(`donor` default or `volunteer` only; never `admin`). Both roles start as
`donor`; a `volunteer` registration creates one pending volunteer application
without granting volunteer privileges.

Volunteer application states are `not_applied`, `pending`, `approved`, and
`rejected`. Active donors may apply or reapply from `not_applied` or
`rejected`; pending/approved applications cannot be duplicated, and complete
application history is preserved across rejection and reapplication. Every
donor-to-volunteer promotion path requires a pending application and an
active Admin approval, enforced atomically in one profile update. Approval
sets `role: "volunteer"` and `approved`; rejection keeps `role: "donor"` and
sets `rejected`. Blocked users, non-Admin callers, self-review, invalid
transitions, and concurrent conflicting decisions are rejected.

This decision is reflected in `API_CONTRACT.md`, `DATABASE_DESIGN.md`,
`AUTH_AND_RBAC.md`, `ARCHITECTURE.md`, and `PROJECT_BRIEF.md`.

---

## 12. Current Implementation Status

The following items have been established in the backend foundation:

- [x] Monorepo initialized.
- [x] JavaScript ESM backend configured.
- [x] Express 5 installed.
- [x] MongoDB Atlas connection configured.
- [x] Mongoose configured.
- [x] Better Auth configured.
- [x] Better Auth MongoDB adapter integrated.
- [x] JWT plugin configured.
- [x] JWT verification implemented.
- [x] Authentication middleware implemented.
- [x] User profile model created.
- [x] User profile synchronization service created.
- [x] Role-based access control middleware implemented.
- [x] RBAC unit tests implemented.
- [x] RBAC HTTP integration tests implemented.
- [x] Health endpoints implemented.
- [x] Centralized error handling implemented.
- [x] Express application configured.
- [x] Server bootstrap and graceful shutdown implemented.
- [x] Root Git ignore rules configured.

The above items describe the current recorded implementation progress. They do not imply that every application feature is complete.

---

## 13. Pending Verification

These items require verification before the corresponding production implementation or deployment:

- [ ] Confirm that the existing US Stripe account is active and accessible.
- [ ] Confirm that required business and identity verification is complete.
- [ ] Confirm that USD payment processing is enabled for the account.
- [ ] Verify the account's settlement and payout arrangements.
- [ ] Verify Stripe Live Mode readiness.
- [ ] Configure and verify the production webhook endpoint and signing secret.
- [ ] Finalize production payment configuration without exposing secret credentials.
- [ ] Define and test the registration/profile synchronization recovery strategy.
- [ ] Finalize the production deployment architecture.

The application's payment currency is already decided: USD only. Currency selection and BDT compatibility are not pending decisions.
---

**End of Architecture Decision Register**