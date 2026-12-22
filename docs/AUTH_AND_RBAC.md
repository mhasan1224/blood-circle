# Blood Circle — Authentication and RBAC Specification

**Project:** Blood Circle  
**Authentication Provider:** Better Auth  
**Authorization:** Application-level RBAC  
**Token:** Better Auth JWT plugin  
**Status:** Security Specification  
**Last Updated:** 19 December 2026

---

## 1. Purpose

This document defines how Blood Circle authenticates users and authorizes access to application resources.

It covers:

- Registration.
- Login.
- Better Auth integration.
- Application profile synchronization.
- JWT verification.
- Protected API access.
- Role-based access control.
- Resource ownership.
- Account blocking.
- Administrative permissions.
- Security requirements.

The backend is the final authority for authentication and authorization.

---

## 2. Authentication and Authorization

Authentication and authorization are separate responsibilities.

### Authentication

Authentication answers:

**Who is making this request?**

Blood Circle uses Better Auth to manage:

- Email and password authentication.
- Authentication identity.
- Sessions.
- JWT functionality.
- Authentication-related persistence.

### Authorization

Authorization answers:

**What is this authenticated user allowed to do?**

Blood Circle uses application-level roles and account status:

- `donor`
- `volunteer`
- `admin`

Account statuses:

- `active`
- `blocked`

Application authorization uses the current user profile stored in MongoDB.

---

## 3. Authentication Architecture

### 3.1 Better Auth

Better Auth is the authentication provider.

It uses its supported MongoDB adapter.

Better Auth owns authentication-related collections and records.

The application must not directly manipulate Better Auth password hashes or session internals through its own Mongoose models.

### 3.2 Application User Profile

The application maintains a separate `userProfiles` collection.

Relationship:

`Better Auth User ID → userProfiles.authUserId`

The application profile contains:

- `authUserId`
- `name`
- `email`
- `avatar`
- `bloodGroup`
- `district`
- `upazila`
- `role`
- `status`
- `volunteerApplication`: `{ status, submittedAt, reviewedAt }` where status
  is `not_applied`, `pending`, `approved`, or `rejected`, plus embedded
  application history for auditability.

The application profile is the source of truth for application roles and account status.

### 3.3 Default Authorization Values

Every newly registered application user receives:

```js
{
  role: "donor",
  status: "active",
  volunteerApplication: {
    status: "not_applied",
    submittedAt: null,
    reviewedAt: null
  }
}
```

These values must be assigned by trusted backend logic. A volunteer
registration intent creates a pending volunteer application but still
receives the `donor` role and no volunteer privileges until an active Admin
approves it.

Never accept a registration request that allows a user to choose their own
role or account status. `registrationRole` is validated intent metadata only
and may contain only `donor` or `volunteer`.

---

## 4. Registration Flow

### 4.1 Registration Requirements

Required registration information:

- Name.
- Email.
- Password.
- Password confirmation.
- Optional avatar upload.
- Blood group.
- District.
- Upazila.
- Optional registration role intent: `donor` (default) or `volunteer`.

Password confirmation is a validation field only. It must never be stored.
When supplied, the avatar is uploaded before registration and its approved URL
is included in the Better Auth registration request.

### 4.2 Registration Sequence

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Next.js
    participant API as Backend
    participant BA as Better Auth
    participant DB as MongoDB

    U->>FE: Submit registration form
    FE->>API: Validate and upload avatar if needed
    API-->>FE: Approved avatar URL
    FE->>BA: Submit registration credentials
    BA->>DB: Create authentication user
    BA-->>API: User creation hook
    API->>DB: Create application profile
    API-->>FE: Registration result
    FE-->>U: Success or actionable error
```

This is a logical workflow. The actual Better Auth hook execution and response timing must be verified against the installed Better Auth version.

### 4.3 Registration Security

- Validate all registration inputs.
- Normalize email.
- Enforce password policy.
- Prevent duplicate accounts.
- Assign `donor` role server-side.
- Assign `active` status server-side.
- Treat `registrationRole` as validated request metadata only; reject
  `admin` or any other unsupported value.
- For `volunteer` registration intent, create one pending volunteer
  application while still assigning the `donor` role.
- Never return password hashes.
- Never log credentials.
- Do not expose internal authentication errors.

### 4.4 Profile Synchronization Failure

Better Auth user creation and Mongoose profile creation are not automatically one atomic transaction.

The implementation must account for partial failure.

Requirements:

- Use the Better Auth user ID as the profile key.
- Make profile creation idempotent.
- Avoid overwriting existing user-managed fields.
- Detect missing application profiles.
- Provide a controlled recovery or reconciliation strategy.
- Do not silently grant application access without a valid profile.

A recovery workflow must not create duplicate profiles.

### 4.5 Google OAuth (Optional)

Google sign-in and sign-up are optional. When `GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` are absent, Google OAuth is not configured and
email/password authentication continues to work. A half-configured pair must
fail configuration validation.

Security rules:

- Require a verified Google email; unverified provider emails are rejected
  before profile creation.
- Google account linking is disabled for implicit and untrusted linking.
  `google` is not a trusted provider; linking requires an existing local
  account with a verified email and the same email address.
- Returning users keep their existing database role, account status, and
  volunteer application state. Do not overwrite them during synchronization.
- New Google users receive `role: "donor"`, `status: "active"`,
  `volunteerApplication.status: "not_applied"`, and null location/avatar.
  Google signup uses the existing social sign-in flow and never submits a
  registration role or creates a Volunteer Application.
- Do not store provider image URLs automatically.
- The authorized redirect URI is the backend callback route
  `/api/auth/callback/google`.

### 4.6 Volunteer Applications

States: `not_applied`, `pending`, `approved`, `rejected`.

- Only active donors may submit or reapply; allowed from `not_applied` or
  `rejected`. Pending and approved applications cannot be duplicated.
- Reapplication after rejection preserves complete application history.
- Every donor-to-volunteer promotion path requires a pending application and
  an active Admin approval. Approval atomically sets `role: "volunteer"` and
  records `approved`; rejection keeps `role: "donor"` and records `rejected`.
- Non-Admin callers, blocked accounts, self-review, concurrent conflicting
  decisions, and invalid transitions must be rejected by backend logic.
- Pending donors have only donor permissions until approval completes.

---

## 5. Login Flow

### 5.1 Login

Users authenticate using:

- Email.
- Password.

Better Auth verifies credentials.

The application must not implement its own password verification or store plaintext passwords.

### 5.2 Login Sequence

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Next.js
    participant BA as Better Auth
    participant API as Express API
    participant DB as MongoDB

    U->>FE: Enter email and password
    FE->>BA: Sign in
    BA->>DB: Verify authentication identity
    BA-->>FE: Authentication session
    FE->>BA: Request signed JWT
    BA-->>FE: Signed JWT
    FE->>API: Protected API request with Bearer JWT
    API->>API: Verify JWT signature and claims
    API->>DB: Load current user profile
    DB-->>API: Role and account status
    API-->>FE: Authorized response
```

### 5.3 Important Token Distinction

Better Auth's session token and its signed JWT are different credentials.

The session token must not be treated as a signed JWT.

Protected application APIs must receive the signed JWT in the expected Bearer authorization header.

The frontend must follow the actual Better Auth JWT plugin flow to obtain the signed token.

---

## 6. JWT Verification

### 6.1 Authorization Header

Protected API requests use:

```http
Authorization: Bearer <signed-jwt>
```

### 6.2 Verification Requirements

The backend must verify:

- JWT signature.
- Allowed signing algorithm.
- Token expiration.
- Issuer.
- Audience.
- Required subject claim.
- Required expiration claim.

Use the Better Auth JWKS endpoint to obtain verification keys.

The backend must not trust a JWT merely because it can decode its payload.

### 6.3 JWKS Availability

The backend must distinguish:

- Invalid or expired tokens.
- Authentication key service failures.
- Unexpected verification failures.

Expected behavior:

| Condition | HTTP Status |
|---|---:|
| Missing token | 401 |
| Malformed Bearer header | 401 |
| Invalid token | 401 |
| Expired token | 401 |
| Valid token, missing profile | 401 |
| JWKS service unavailable | 503 |

Do not report a temporary authentication provider failure as an invalid password or invalid token.

### 6.4 Current Profile Lookup

After successful JWT verification:

1. Read the authenticated user ID from the verified token subject.
2. Find the matching `userProfiles` document.
3. Verify the profile exists.
4. Verify the account status is `active`.
5. Attach the current application user context to the request.

The application must not rely exclusively on role claims embedded in an old JWT.

---

## 7. Authentication Middleware

The `authenticate` middleware must:

- Read the Authorization header.
- Require a valid Bearer token.
- Verify the JWT.
- Validate the user identity.
- Load the current application profile.
- Reject missing profiles.
- Reject blocked accounts.
- Attach the authenticated user to `req.user`.
- Pass errors to centralized error handling.

Expected request context:

```js
req.user = {
  id: "better-auth-user-id",
  profileId: "mongoose-profile-id",
  name: "User Name",
  email: "user@example.com",
  avatar: null,
  bloodGroup: "A+",
  district: "Gazipur",
  upazila: "Gazipur Sadar",
  role: "donor",
  status: "active"
};
```

This is a structural example, not a value to hardcode.

Never populate `req.user` from client-supplied request fields.

---

## 8. Role-Based Access Control

### 8.1 Supported Roles

```js
[
  "donor",
  "volunteer",
  "admin"
]
```

### 8.2 Authorization Middleware

Use a reusable role authorization middleware.

Example:

```js
router.get(
  "/admin/users",
  authenticate,
  requireRole("admin"),
  getAllUsers,
);
```

The middleware must:

- Run after authentication.
- Verify that an authenticated user exists.
- Verify that the current role is allowed.
- Return 403 for insufficient privileges.
- Avoid silently allowing unknown roles.

Invalid middleware configuration should fail during application setup rather than granting access.

### 8.3 Permission Matrix

| Feature | Donor | Volunteer | Admin |
|---|---|---|---|
| View public homepage | Yes | Yes | Yes |
| Search donors | Yes | Yes | Yes |
| View public pending requests | Yes | Yes | Yes |
| View private request details | Authorized requests | Yes | Yes |
| Create donation request | Yes | No | No |
| View own requests | Yes | No | No |
| View all requests | No | Yes | Yes |
| Filter all requests | No | Yes | Yes |
| Update own eligible request status | Yes | N/A | Yes |
| Update other request statuses | No | Yes | Yes |
| Manage all users | No | No | Yes |
| Block/unblock users | No | No | Yes |
| Change user roles | No | No | Yes |
| Apply/reapply for volunteer access | Yes (active donors) | No | No |
| Review volunteer applications | No | No | Yes |
| View dashboard statistics | Own dashboard | Yes | Yes |
| Initiate funding | Yes | Yes | Yes |
| Use chatbot | Yes | Yes | Yes |

\* The detailed volunteer assignment requirements restrict volunteers to viewing/filtering all requests and updating statuses. This takes precedence over the broader introductory statement suggesting volunteers may create requests.

The permission matrix describes application-level access. Resource ownership and status-transition rules still apply.

---

## 9. Resource Ownership

Role checks alone are insufficient for resources owned by individual users.

The backend must enforce ownership at the service or query level.

### 9.1 Donation Requests

For donor-owned requests:

- `requesterId` must match the authenticated user's Better Auth ID.
- Users cannot access another donor's private records through an ID substitution.
- Users cannot update another user's request.
- Users cannot delete another user's request.

### 9.2 Profile Access

Users may access and update their own profile.

An ordinary user cannot:

- Change their own role.
- Change their own account status.
- Modify another user's profile.
- Change their authentication identity reference.

### 9.3 Payments

A donor may view only their own verified successful payment history and the
status of their own Checkout sessions. A public endpoint may expose aggregate
verified funding totals only; it must not expose contributor identities or
individual payment details.

Only admins may view all verified successful payment history. Volunteers and
donors may not view other users' payment records. Payment ownership and status
must never be modifiable through client-supplied values.

---

## 10. Account Blocking

### 10.1 Account Status

Supported values:

```js
[
  "active",
  "blocked"
]
```

### 10.2 Blocking Behavior

When an admin blocks a user:

- Update the application profile status to `blocked`.
- Subsequent protected API requests must be rejected.
- The user must not create donation requests.
- The user must not perform other protected application operations.

### 10.3 Enforcement

Account status must be checked against the current application profile on protected API requests.

Do not rely only on the frontend or an old JWT claim.

Expected response:

- HTTP: `403`
- Error code: `ACCOUNT_BLOCKED`

### 10.4 Unblocking

Only an authorized admin may unblock an account.

After unblocking, the account may use protected application functionality again, subject to valid authentication.

### 10.5 Session Considerations

Blocking an application profile does not necessarily delete Better Auth sessions.

The backend profile-status check must therefore remain authoritative.

Any additional session-revocation behavior must be implemented explicitly and tested.

---

## 11. User Role Management

### 11.1 Role Promotion

Admin may perform these role changes:

- Donor → Volunteer.
- Donor → Admin.
- Volunteer → Admin.

Role changes must be handled through an admin-only backend operation.

### 11.2 Restrictions

- Ordinary donors cannot change their roles.
- Volunteers cannot change user roles.
- Admins cannot change their own role through user-management endpoints.
- Client-supplied role fields must not be trusted.
- Invalid role values must be rejected.
- Administrative changes should be logged appropriately.

Role demotion and other transitions are not included in the confirmed assignment requirements. Do not implement additional role transitions without documenting the decision.

### 11.3 Account Status Management

Only an authenticated Admin may manage another user's account status.
Supported transitions are `active` → `blocked` and `blocked` → `active`;
repeating the current status is a conflict. An Admin cannot block their own
account. Status changes must use an atomic database condition on the current
status and must not be accepted through ordinary profile updates.

### 11.4 Authorization Freshness

The backend must load the current profile role for protected operations.

This ensures role changes take effect without trusting stale role information from previously issued tokens.

---

## 12. Donation Request Authorization

### 12.1 Create

Requirements:

- Authenticated active user.
- Allowed role.
- Requester identity derived from `req.user`.
- Valid request fields.
- Initial status assigned by backend as `pending`.

The frontend must not determine requester ownership or initial status.

### 12.2 Read

- Public listing: pending requests only.
- Private details: authentication required.
- Donor: own request records.
- Volunteer: permitted all-request access.
- Admin: all-request access.

### 12.3 Update

Donors may update only their own eligible requests.

Volunteers may update any `inprogress` request to `done` or `canceled`, but
cannot confirm a pending request, edit request content, or delete a request.

Donors may create requests; they may edit or delete only their own `pending`
requests. A request creator may cancel their own `inprogress` request. Only an
assigned donor may mark that request `done`; the assigned donor may also cancel
it. Admins may transition `pending` to `inprogress` and `inprogress` to `done`
or `canceled`, and may delete any request. Admins cannot create or edit request
content. Terminal requests cannot be reopened.

The assigned donor identity is derived from the authenticated database-backed
profile and is included only in authorized private responses.

The service must enforce the exact field-level permissions.

### 12.4 Delete

A donor may delete only their own eligible request.

The exact eligibility rules must be documented in the donation request feature contract before implementation.

Volunteers must not receive unrestricted deletion privileges.

---

## 13. Funding Authorization

Funding initiation must require authentication.

The backend must:

- Derive contributor identity from the authenticated user.
- Accept the requested amount as `amountMinor`.
- Validate that the amount is a positive safe integer representing USD cents.
- Enforce configured minimum and maximum contribution limits.
- Assign USD as the fixed payment currency.
- Use `usd` when creating Stripe Checkout sessions.
- Store the currency code as uppercase `USD`.
- Create the pending funding/payment record.
- Associate the Checkout session with the correct user and payment record.
- Verify Stripe webhook signatures using the original request body.
- Update payment state using trusted provider events.
- Process webhook events idempotently.

The initial implementation supports USD only. The frontend must not select or override the payment currency.

A user must not be able to:

- Change another user's payment record.
- Mark a payment successful through an API request.
- Modify payment ownership.
- Manipulate total funding through client-supplied values.
- Submit an alternative currency.
- Bypass backend amount validation.

Only verified successful payments contribute to funding totals.

The browser success redirect must never be treated as authoritative payment confirmation.

---

## 14. API Security Response Codes

Use consistent HTTP status codes.

| Status | Meaning |
|---|---|
| 200 | Successful read or update |
| 201 | Resource created |
| 204 | Successful operation with no response body |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Authenticated but unauthorized or blocked |
| 404 | Resource not found |
| 409 | Conflict or duplicate operation |
| 422 | Validation failure, if used by the API contract |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |
| 503 | Required service temporarily unavailable |

The final API response structure is defined in `API_CONTRACT.md`.

---

## 15. Security and Privacy Requirements

### Credentials

- Never store plaintext passwords.
- Never log passwords.
- Never return password hashes.
- Never expose session cookies or JWTs in logs.

### Personal Data

- Return only necessary profile fields.
- Protect private request details.
- Avoid exposing unnecessary donor information.
- Do not expose email addresses in public search results unless explicitly approved.

### Secrets

Keep all private credentials on the backend.

Examples:

- Better Auth secret.
- MongoDB URI.
- Stripe secret key.
- Stripe webhook secret.
- ImgBB API key.
- Gemini API key.

### Input Security

- Validate all request data.
- Reject unauthorized fields.
- Prevent mass assignment.
- Avoid trusting client-supplied roles, ownership, status, or payment results.

### Error Security

- Do not expose stack traces to clients.
- Do not expose database credentials.
- Do not reveal internal authentication provider details unnecessarily.

---

## 16. Authentication Testing Requirements

### Registration

- Valid registration succeeds.
- Duplicate email is rejected.
- Invalid blood group is rejected.
- Invalid location values are rejected.
- Password confirmation mismatch is rejected.
- New profile receives donor role.
- New profile receives active status.
- Registration cannot assign admin or volunteer privileges.

### Login

- Valid credentials authenticate.
- Invalid credentials are rejected.
- JWT can be obtained through the configured Better Auth flow.

### JWT

- Missing token is rejected.
- Malformed token is rejected.
- Invalid signature is rejected.
- Expired token is rejected.
- Incorrect issuer is rejected.
- Incorrect audience is rejected.
- Missing required claims are rejected.
- JWKS service failure is handled as a service error.

### Account Status

- Active user receives access.
- Blocked user is denied protected access.
- Unblocked user can regain access with valid authentication.

### RBAC

- Donor cannot access admin operations.
- Donor cannot access volunteer-only all-request operations.
- Volunteer cannot manage users.
- Volunteer cannot change roles.
- Admin can access authorized administrative operations.
- Unknown roles are never granted access.

### Ownership

- Donor can access own eligible request.
- Donor cannot access another donor's private request.
- Donor cannot modify another donor's request.
- Backend ignores untrusted requester identity fields.

---

## 17. Implementation Status

Already implemented in the current backend:

- Better Auth configuration.
- MongoDB adapter integration.
- Better Auth JWT plugin.
- JWT verification through JWKS.
- Authentication middleware.
- Application profile lookup.
- Blocked account enforcement.
- Role authorization middleware.
- Role middleware unit tests.
- Role middleware HTTP integration tests.
- Registration and profile management, including profile update authorization.
- Admin user listing, filtering, pagination, account block/unblock, and role promotions.
- Google OAuth (optional) with verified-email gating and safe account linking.
- Volunteer application submission, reapplication history, Admin review, and
  application-gated donor-to-volunteer promotion.
- Donation-request ownership and role-based permission enforcement.

Still required:

- Payment authorization.
- Payment-specific security integration tests.

Existing working implementations must be inspected and tested before modification.

---

## 18. Related Documents

- `DECISIONS.md`
- `PROJECT_BRIEF.md`
- `ARCHITECTURE.md`
- `DATABASE_DESIGN.md`
- `API_CONTRACT.md`
- `AGENTS.md`

---

**End of Authentication and RBAC Specification**