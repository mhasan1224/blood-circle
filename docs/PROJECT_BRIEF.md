# Blood Circle — Project Brief

**Project Name:** Blood Circle  
**Tagline:** Connecting Donors. Saving Lives.  
**Project Type:** Blood Donation Application  
**Target Market:** Bangladesh  
**Status:** In Development  
**Last Updated:** 20 December 2026

---

## 1. Project Overview

Blood Circle is a blood donation platform designed to connect blood donors with people who need blood.

The platform enables users to register with email/password or optional Google OAuth, search for potential donors, create blood donation requests, respond to donation requests, apply for volunteer access, and manage donation activities through role-based dashboards.

It also provides administrative capabilities for managing users and donation requests.

The application aims to make blood donation coordination more accessible, organized, and transparent.

### Core Objectives

- Connect blood donors and recipients.
- Make donor discovery easier.
- Simplify blood donation request management.
- Encourage voluntary blood donation.
- Provide role-based administrative management.
- Maintain reliable and secure application workflows.
- Provide general educational information about blood donation.

---

## 2. Technology Stack

### Frontend

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS.
- Component library to be finalized during frontend setup.
- Lucide icons where appropriate.
- Toast notifications for user feedback.

### Backend

- Node.js.
- Express 5.
- JavaScript ESM.
- MongoDB Atlas.
- Mongoose.
- Better Auth.
- Better Auth MongoDB adapter.
- JWT authentication.
- Zod validation.

### External Services

- ImgBB — Image hosting.
- Stripe — Payment processing, subject to merchant eligibility.
- Google Gemini API — AI chatbot.

### Testing

- Node.js built-in test runner.
- Supertest for HTTP integration tests.
- Appropriate mocks for external services.

---

## 3. User Roles

Blood Circle has three application roles.

### 3.1 Donor

A donor can:

- Register and log in.
- Manage their profile.
- Search for donors.
- View public pending donation requests.
- View their own donation requests.
- Create donation requests.
- Update or delete their own eligible requests.
- Respond to eligible donation requests.
- Participate in funding.
- Use the AI chatbot.

### 3.2 Volunteer

A volunteer can:

- Access the volunteer dashboard.
- View dashboard statistics.
- View all donation requests.
- Filter donation requests.
- Update donation request statuses according to permitted transitions.

A volunteer cannot:

- Manage application users.
- Block or unblock users.
- Change user roles.
- Perform admin-only operations.

**Permission clarification:** Detailed assignment requirements restrict volunteer privileges to viewing/filtering all requests and updating request status. These restrictions take precedence over the introductory description.

### 3.3 Admin

An admin can:

- Access the admin dashboard.
- View platform statistics.
- View and manage all users.
- Filter users by account status.
- Block and unblock users.
- Promote donors to volunteers by approving pending volunteer applications.
- Promote donors or volunteers to admins.
- View and manage all donation requests.
- Perform authorized administrative operations.

---

## 4. Authentication and Registration

### 4.1 Registration

The registration form must collect:

| Field | Requirement |
|---|---|
| Name | Required |
| Email | Required, unique |
| Password | Required |
| Confirm Password | Required for validation |
| Avatar | Image upload through ImgBB |
| Blood Group | One of eight supported groups |
| District | Required |
| Upazila | Required |
| Registration role | Required radio: Donor (default) or Volunteer only |

Supported blood groups:

- A+
- A-
- B+
- B-
- AB+
- AB-
- O+
- O-

Registration rules:

- Email must be unique.
- Password must satisfy authentication policy.
- Password confirmation must match.
- Default application role must be `donor`, including for volunteer
  registration intent; volunteer intent creates a pending volunteer
  application that requires Admin approval before any volunteer privileges.
- Default account status must be `active`.
- Users cannot select `admin` or assign themselves privileged roles.
- `registrationRole` is validated request metadata (`donor` or `volunteer`
  only); the backend rejects other values.
- Password confirmation must never be stored.
- Email verification is not required for email/password registration.
- Optional Google OAuth is available on both the registration and login pages,
  requires verified provider emails, uses safe explicit account linking, and
  defaults new accounts to donor/not-applied without a Volunteer Application.
- Email/password authentication must keep working when Google credentials are
  not configured.
- Volunteer applications support `not_applied`, `pending`, `approved`, and
  `rejected` states, preserve complete history across reapplication, and only
  an active Admin may approve or reject.

### 4.2 Login

Users must be able to log in using email and password. When configured,
Google OAuth is also available from the login page.

Authentication must be managed by Better Auth.

### 4.3 Protected APIs

Private API endpoints must require a valid authentication token.

The backend must independently verify:

- Token signature.
- Token expiration.
- Token issuer and audience.
- User identity.
- Current application role.
- Current account status.

Blocked users must not access protected application functionality.

---

## 5. Public Website

### 5.1 Homepage

The public homepage must include:

1. Navbar.
2. Hero section.
3. Join as Donor action.
4. Search Donors action.
5. How It Works section.
6. Featured pending donation requests.
7. Why Blood Circle section.
8. Impact or informational section.
9. Contact section.
10. Footer.

The homepage must clearly communicate the purpose of Blood Circle.

Do not display fabricated statistics.

### 5.2 Public Navigation

The navigation should provide access to:

- Home.
- Search Donors.
- Donation Requests.
- Funding.
- Login.
- Registration.

Authenticated users may see dashboard navigation according to their role.

### 5.3 Public Donation Requests

Unauthenticated users can view pending donation requests.

Public listings may show the information needed to understand a request.

Sensitive request details must not be exposed publicly.

Full donation request details require authentication.

---

## 6. Donor Search

### 6.1 Search Criteria

Users must be able to search for donors using:

- Blood group.
- District.
- Upazila.

Search must support combinations of these criteria.

### 6.2 Search Behavior

Before a search is submitted, donor information must not be displayed.

After search submission:

- Return matching eligible donor profiles.
- Apply all provided filters.
- Exclude blocked accounts.
- Do not expose passwords or authentication data.
- Return only necessary public donor information.

The backend must validate search parameters.

---

## 7. User Profile Management

Route:

`/dashboard/profile`

Users can:

- View their profile.
- Update their name.
- Update their avatar.
- Update their district.
- Update their upazila.
- Update their blood group.

The email address must remain immutable through ordinary profile editing.

The backend must prevent users from modifying:

- Their role.
- Their account status.
- Another user's profile.

Avatar changes must use the backend upload integration.

---

## 8. Donation Request Management

### 8.1 Create Donation Request

Route:

`/dashboard/create-donation-request`

The request form must contain:

| Field | Requirement |
|---|---|
| Requester Name | Authenticated user's name, read-only |
| Requester Email | Authenticated user's email, read-only |
| Recipient Name | Required |
| Recipient District | Required |
| Recipient Upazila | Required |
| Hospital Name | Required |
| Full Address | Required |
| Blood Group | Required |
| Donation Date | Required |
| Donation Time | Required |
| Request Message | Required |

The initial request status must be:

`pending`

Only authenticated, active users may create requests.

Blocked users must be prevented from creating donation requests.

The backend must derive requester identity from the authenticated user rather than trusting client-supplied identity fields.

### 8.2 Donation Request Listing

Public users may view pending donation requests.

Authenticated users may view full request details.

Donors must be able to view their own requests from the dashboard.

### 8.3 My Donation Requests

Route:

`/dashboard/my-donation-requests`

Requirements:

- Display requests created by the authenticated user.
- Filter by request status.
- Support pagination if implemented.
- Otherwise, provide a usable complete listing.

Supported statuses:

- `pending`
- `inprogress`
- `done`
- `canceled`

### 8.4 Donation Request Details

Route:

`/dashboard/donation-requests/[id]`

Requirements:

- Authentication required.
- Show complete request details.
- Enforce appropriate ownership and role permissions.
- Never expose private details through public API responses.

### 8.5 Donation Request Status

Allowed statuses:

- `pending`
- `inprogress`
- `done`
- `canceled`

A donor may update their own request from `inprogress` to:

- `done`
- `canceled`

A donor cannot arbitrarily change completed or canceled requests.

Volunteers may update statuses within their permitted scope.

Admins may manage all donation requests.

The backend must enforce valid state transitions.

### 8.6 Respond to a Donation Request

When an authenticated donor chooses to donate:

1. Open a confirmation modal.
2. Show donor name and email as read-only.
3. Allow confirmation or cancellation.
4. On successful confirmation, change the request status from `pending` to `inprogress`.

The operation must be protected against invalid repeated or concurrent state transitions.

Do not expose donor credentials or private profile fields.

---

## 9. Donor Dashboard

The donor dashboard home must show:

- A welcome message.
- The authenticated donor's information.
- Up to three recent donation requests created by the donor.
- Request recipient.
- Location.
- Donation date and time.
- Blood group.
- Request status.
- Appropriate request actions.

The donor must be able to navigate to all their donation requests.

---

## 10. Admin Dashboard

### 10.1 Dashboard Statistics

Route:

`/dashboard`

Display:

- Total users.
- Total funding.
- Total donation requests.

Statistics must be calculated from database records.

Do not use hardcoded values.

### 10.2 Manage All Users

Route:

`/dashboard/all-users`

Admin capabilities:

- View users.
- Filter active users.
- Filter blocked users.
- Block users.
- Unblock users.
- Promote donors to volunteers.
- Promote donors or volunteers to admins.

Security requirements:

- Admin-only API authorization.
- Prevent users from promoting themselves through unauthorized operations.
- Prevent ordinary users from changing account roles.
- Prevent unauthorized account-status changes.

### 10.3 Manage All Donation Requests

Route:

`/dashboard/all-blood-donation-request`

Admin capabilities:

- View all donation requests.
- View request details.
- Filter requests.
- Manage request records.
- Update request statuses.
- Perform authorized administrative operations.

---

## 11. Volunteer Dashboard

The volunteer dashboard home must display the same general statistics available to admins:

- Total users.
- Total funding.
- Total donation requests.

However, data visibility does not imply administrative permissions.

Volunteer capabilities:

- View all donation requests.
- Filter donation requests.
- Update permitted request statuses.

Volunteer restrictions:

- No user blocking/unblocking.
- No role management.
- No admin-only user operations.
- No unrestricted administrative management.

The backend must enforce these restrictions even if the frontend is modified.

---

## 12. Funding

### 12.1 Funding Page

Route:

`/funding`

Requirements:

- Display available funding information.
- Display previous contributions.
- Allow authenticated users to initiate a contribution.
- Provide a Stripe-powered payment experience.


### 12.2 Stripe Integration

Stripe is the selected payment gateway.

The project will use the user's existing US Stripe account and USD as its fixed payment currency.

Development requirements:

- Use Stripe Test Mode during development.
- Create Checkout sessions through the backend.
- Use `usd` as the Stripe Checkout currency.
- Store the application currency as uppercase `USD`.
- Represent payment amounts as integer cents.
- Do not allow frontend users to select or override the payment currency.
- Validate payment amounts server-side.
- Keep secret keys on the backend.
- Verify webhook signatures using the original request body.
- Process payment events idempotently.
- Store transaction records.
- Count only verified successful contributions.
- Do not trust browser redirects as payment confirmation.



### 12.3 Production Restrictions

Production payment activation requires verification of:

- The user's US Stripe account is active and accessible.
- Required business and identity verification is complete.
- USD payment processing is enabled.
- Settlement and payout arrangements are configured.
- Live Mode is available.
- Production webhook endpoint and signing secret are configured.

The existence of a US Stripe account does not automatically confirm production readiness.

Do not use fabricated business information, identities, or bank details.

Do not expose Stripe credentials.



### 12.4 Funding Data

The funding history must contain only verified successful contributions.

Payment requirements:

- The initial implementation supports USD only.
- Pending, failed, canceled, or unverified transactions must not be counted as successful funding.
- Store amounts as integer cents.
- Store the currency code as `USD`.
- Calculate funding totals from verified successful payment records.
- Keep payment amount and currency validation on the backend.


## 13. AI Chatbot

The application must include an AI-powered chatbot using Google Gemini API.

### 13.1 Supported Topics

- Blood donation eligibility.
- Donation preparation.
- Donation process.
- Post-donation care.
- General blood donation education.

### 13.2 Safety Requirements

The chatbot must:

- Provide general educational information.
- Avoid presenting itself as a doctor.
- Avoid diagnosing medical conditions.
- Avoid providing personalized medical clearance.
- Recommend consulting a qualified healthcare professional for personal medical advice.

The Gemini API key must remain on the backend.

The backend must handle provider errors and apply appropriate request limits.

### 13.3 Implemented Scope

- Protected `POST /api/ai/chat` for active `donor`, `volunteer`, and `admin`
  profiles; blocked accounts and unauthenticated requests are rejected.
- Strict validation of `message` (1–1,000 characters) and optional `history`
  (at most 6 completed messages, `user` or `assistant` role, 1–2,000
  characters per item).
- Backend Gemini REST `generateContent` integration with native `fetch`, the
  server-side `GEMINI_API_KEY`, optional validated `GEMINI_MODEL` defaulting
  to `gemini-3.8-flash`, and a 15-second timeout.
- Server-controlled education-only instruction, fixed medical disclaimer on
  every reply, fixed safe fallback for provider safety blocks, and sanitized
  provider errors that never expose secrets or provider details.
- Shared MongoDB-backed fixed-window limit of 10 requests per authenticated
  user per 60 seconds with `Retry-After` on `429`. Bucket updates are atomic,
  expired buckets are removed by a TTL index, and the limit is shared across
  API instances and serverless workers. Store failures fail closed with `503`.
- No chat persistence. Bounded history is held in frontend React memory only
  and sent to the backend for conversational context.
- Protected frontend page `/dashboard/chatbot` with a `Donation assistant`
  dashboard link for every role, persistent medical disclaimer, plain-text
  reply rendering, Sonner error toasts, Framer Motion with reduced-motion
  support, and loading, empty, error, retry, and new-conversation states.
- Automated backend and frontend tests use mocked Gemini responses and do not
  depend on live provider availability.

---

## 14. Image Upload

Use ImgBB for image hosting.

Primary use case:

- User avatar uploads.

Requirements:

- Upload through the backend.
- Validate file type.
- Validate file size.
- Handle upload failures.
- Return a safe image URL.
- Never expose the ImgBB API key.
- Protect the public registration avatar upload with a shared MongoDB-backed
  fixed-window limit of 10 requests per client IP per 10 minutes, with atomic
  bucket updates, TTL cleanup, `429` on excess, and fail-closed `503` when the
  rate-limit store is unavailable.

---

## 15. Account and Access Rules

### 15.1 Account Status

Supported statuses:

- `active`
- `blocked`

Blocked users must not perform protected application operations.

### 15.2 Default Values

Newly registered users must receive:

- Role: `donor`
- Status: `active`

These values must be controlled by the backend.

### 15.3 Role Enforcement

Frontend navigation and hidden buttons are not security controls.

All privileged operations must enforce permissions at the API level.

---

## 16. User Interface Requirements

### 16.1 Design Direction

Design style: Modern Healthcare.

Brand palette:

- Navy: `#142B4A`
- Coral: `#E84D5B`
- Light Background: `#F4F7FA`
- White: `#FFFFFF`

Use accessible contrast, consistent spacing, responsive layouts, and readable typography.

### 16.2 Dashboard Design

The dashboard should use:

- Navy sidebar.
- White content area.
- Coral primary actions.
- Consistent cards and tables.
- Responsive navigation.

Dashboard navigation must be role-aware.

### 16.3 User Feedback

Use toast notifications for success and error feedback.

Provide:

- Loading states.
- Empty states.
- Error states.
- Confirmation dialogs for destructive or important operations.
- Accessible form validation messages.

---

## 17. Functional Requirements

The application must support:

- [x] User registration (credentials, validation, and profile synchronization).
- [x] User login.
- [x] Authentication persistence.
- [x] JWT-protected API endpoints.
- [x] Role-based authorization.
- [x] User profile management for implemented name, blood-group, and location fields.
- [x] Avatar uploads.
- [x] Donor search.
- [x] Public pending request listing.
- [x] Private donation request details.
- [x] Donation request creation.
- [x] Donation request editing.
- [x] Donation request deletion.
- [x] Donation request status management.
- [x] Donor confirmation workflow.
- [x] Donor dashboard.
- [x] Volunteer dashboard.
- [x] Admin dashboard.
- [x] User management.
- [x] Funding history.
- [x] Stripe Test Mode integration.
- [x] Stripe webhook verification.
- [x] Gemini chatbot (implementation and mock-backed automated tests; live provider verification not yet asserted).
- [ ] Responsive public website.
- [ ] Responsive dashboards.
- [x] USD-only contribution processing.
- [x] Backend-enforced USD currency and integer-cent validation.

Checked features have implementation and relevant automated test coverage.
The Stripe checkboxes describe the test-mode implementation and mock-backed
tests only; they do not mean provider end-to-end delivery or production
readiness has been verified.

The Gemini chatbot has implementation and mock-backed automated tests only;
live Gemini responses with configured credentials are not yet verified.
ImgBB avatar uploads have implementation and mock-backed automated tests only;
live ImgBB credentials, provider delivery, and deployed rate-limit behavior are
not verified. Unverified items also include Stripe CLI test-mode webhook delivery
and live or production payment processing. Other unchecked requirements are not
asserted as complete.

---

## 18. Non-Functional Requirements

### Security

- Secure authentication.
- Server-side authorization.
- Input validation.
- Safe error responses.
- Secret management.
- Payment verification.
- Protection against unauthorized data access.

### Maintainability

- Modular backend.
- Reusable frontend components.
- Consistent naming.
- Clear separation of responsibilities.
- Documented API contracts.
- Automated tests.

### Reliability

- Database connection management.
- Graceful server shutdown.
- Consistent error handling.
- Safe handling of external service failures.
- Idempotent payment event processing.

### Performance

- Appropriate database indexes.
- Efficient database queries.
- Avoid unnecessary data retrieval.
- Pagination for large collections where appropriate.
- Avoid unnecessary frontend rendering and network requests.

### Accessibility

- Semantic HTML.
- Keyboard accessibility.
- Clear form labels.
- Accessible feedback.
- Sufficient color contrast.

---

## 19. Out of Scope

Unless assignment requirements change, do not add:

- Social authentication.
- Email verification workflows.
- Password reset workflows.
- Subscription systems.
- Recurring payments.
- Multi-currency payment selection.
- Advanced hospital management.
- Real-time chat between donors and recipients.
- Unrequested mobile applications.
- Unnecessary third-party services.

---

## 20. Acceptance Criteria

Blood Circle is considered assignment-ready when:

### Authentication

- [x] Users can register and log in.
- [x] Application profiles are created correctly.
- [x] JWT-protected APIs work.
- [x] Blocked users are denied protected access.

### User Management

- [x] Users can manage implemented name, blood-group, and location fields.
- [x] Email remains immutable through ordinary profile editing.
- [x] Admin user-management operations work correctly.
- [x] Volunteers cannot perform admin-only operations.

### Donor Discovery

- [x] Search requires submitted search criteria.
- [x] Search filters work correctly.
- [x] Blocked users are excluded.
- [x] Sensitive profile information is not exposed.

### Donation Requests

- [x] Authenticated users can create requests.
- [x] Requester information is derived from the authenticated user.
- [x] Request ownership is enforced.
- [x] Public and private data boundaries are correct.
- [x] Request status transitions follow business rules.
- [x] Donor confirmation workflow works correctly.

### Dashboards

- [x] Donor dashboard displays relevant personal data.
- [x] Volunteer dashboard displays permitted statistics and requests.
- [x] Admin dashboard displays platform statistics and management functions.

### Funding

- [ ] Stripe Test Mode works end to end.
- [x] Test-mode Checkout and webhook implementation is covered by automated tests.
- [x] Payment records are created correctly.
- [x] Webhook signature verification is implemented and covered by tests.
- [x] Duplicate events do not create duplicate successful payments.
- [x] Unverified payments are never counted as successful funding.
- [ ] Stripe test-mode webhook delivery has been verified end to end using the Stripe CLI.
- [ ] Live payments and production webhook processing have been tested.

### AI Chatbot

- [x] Backend chat endpoint and frontend chatbot are covered by mock-backed automated tests.
- [ ] Live general blood donation responses from Gemini are verified end to end; a live smoke attempt encountered an upstream `503 UNAVAILABLE` high-demand response and a retry timed out waiting for upstream headers.
- [x] Medical limitations are clearly communicated through the server-controlled instruction, fixed per-reply disclaimer, persistent page disclaimer, and safe fallback for provider safety blocks.
- [x] API secrets remain private in tests; the Gemini API key stays server-side and is sent only in the `x-goog-api-key` header.

### Quality

- [x] Required automated API and frontend tests pass.
- [x] Application builds successfully.
- [ ] No critical security issue remains.
- [ ] Deployment configuration is documented.
- [ ] No required assignment feature is missing.

---

## 21. Development Coordination and Remaining Priorities

Frontend and backend development proceed in parallel within each feature,
using the agreed API contract to keep their work aligned. One Copilot Agent
coordinates features sequentially: align the contract, keep both
implementations consistent, then integrate and verify them. Do not split work
across multiple agents or require a backend-only phase before frontend work
begins.

The core authentication/profile, avatar upload, user management, donor search,
donation request, dashboard analytics, test-mode funding, and Gemini chatbot
features are implemented. Remaining priorities are:

1. Verify live Gemini responses with the configured key when the upstream model
   is available (implementation, shared rate limiting, and mock-backed tests
   are complete).
2. Verify test-mode Stripe webhook delivery end to end with the Stripe CLI.
3. Verify ImgBB avatar delivery with dedicated live credentials and verify the
   public registration upload rate limit and additional abuse controls in the
   deployed environment.
4. Complete cross-feature end-to-end and deployment verification. Live payments
   remain disabled and unverified pending the production checks in Section 12.3.

---

## 22. Source of Truth

This document defines the product requirements and assignment scope.

Technical implementation must also follow:

- `DECISIONS.md`
- `ARCHITECTURE.md`
- `DATABASE_DESIGN.md`
- `AUTH_AND_RBAC.md`
- `API_CONTRACT.md`
- `AGENTS.md`

If requirements conflict, do not silently choose an interpretation. Document the conflict and resolve it before implementation.

---

**End of Project Brief**