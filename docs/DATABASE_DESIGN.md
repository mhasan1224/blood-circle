# Blood Circle — Database Design

**Project:** Blood Circle  
**Database:** MongoDB Atlas  
**ODM:** Mongoose  
**Status:** Proposed Design  
**Last Updated:** 19 December 2026

---

## 1. Database Architecture

Blood Circle uses MongoDB Atlas as its primary database.

Two persistence responsibilities must remain separate:

1. Authentication persistence managed by Better Auth.
2. Application data persistence managed by Mongoose.

### 1.1 Authentication Data

Better Auth manages its own collections through the official MongoDB adapter.

These collections may include authentication-related records such as:

- Users.
- Accounts.
- Sessions.
- Verification records.

Their exact schema and naming are controlled by the installed Better Auth version and configuration.

Do not manually recreate or modify Better Auth internal schemas through Mongoose.

### 1.2 Application Data

Mongoose manages application collections.

Initial application collections:

- `userProfiles`
- `donationRequests`
- `payments`

Additional collections must be introduced only when required by an approved feature.

---

## 2. Data Modeling Principles

Follow these principles:

1. Use stable identifiers for relationships.
2. Keep authentication data separate from application profile data.
3. Validate data at API boundaries with Zod.
4. Define persistence constraints with Mongoose.
5. Enforce business rules in services.
6. Create indexes based on actual query patterns.
7. Avoid unnecessary duplication of user data.
8. Never trust client-supplied ownership or role fields.
9. Use atomic database operations for sensitive state transitions.
10. Store currency as integer minor units rather than floating-point values.

MongoDB schema validation and application validation serve different purposes. Both should be used appropriately.

---

## 3. Collection: `userProfiles`

### 3.1 Purpose

Stores application-specific user profile information.

Each application profile is linked to one Better Auth user.

### 3.2 Proposed Schema

| Field        | Type          | Required | Description                 |
| ------------ | ------------- | -------- | --------------------------- |
| `_id`        | ObjectId      | Yes      | MongoDB document identifier |
| `authUserId` | String        | Yes      | Better Auth user ID         |
| `name`       | String        | Yes      | User's display name         |
| `email`      | String        | Yes      | Normalized email            |
| `avatar`     | String / null | No       | Hosted avatar URL           |
| `bloodGroup` | String / null | No       | Supported blood group       |
| `district`   | String / null | No       | Bangladesh district         |
| `upazila`    | String / null | No       | Bangladesh upazila          |
| `role`       | String        | Yes      | Application role            |
| `status`     | String        | Yes      | Account status              |
| `volunteerApplication` | Embedded object | No | Current application status, timestamps, and complete submission/review history |
| `createdAt`  | Date          | Yes      | Creation timestamp          |
| `updatedAt`  | Date          | Yes      | Last update timestamp       |

### 3.3 Supported Blood Groups

```js
["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
```

### 3.4 Supported Roles

```js
["donor", "volunteer", "admin"];
```

### 3.5 Supported Account Statuses

```js
["active", "blocked"];
```

### 3.5.1 Volunteer Application States

Current volunteer application status:

```js
["not_applied", "pending", "approved", "rejected"];
```

The embedded `volunteerApplication` field stores:
- `status`: current state; absent/legacy profiles default to `not_applied`.
- `submittedAt`: latest submission timestamp or `null`.
- `reviewedAt`: latest review timestamp or `null`.
- `history`: append-only entries recording submission and review decisions as
  `{ status, at, actorProfileId }`, where `actorProfileId` is the acting Admin
  profile ID for review decisions and `null` for submissions. Rejection
  followed by reapplication must not delete prior entries.

Status transitions and role promotion happen in one atomic
`findOneAndUpdate` on the applicant profile so concurrent approvals,
duplicate decisions, or promotion without a pending application cannot
succeed.

### 3.6 Default Values

Newly registered profiles must receive:

```js
{
  role: "donor",
  status: "active"
}
```

Profiles start with volunteer application status `not_applied` and empty
history, except a registration with `registrationRole: "volunteer"`, which
starts with one `pending` application entry while keeping the `donor` role.
Google OAuth users start with null location/avatar and `not_applied`.

Blood group, district, and upazila may initially be `null` only if the registration/profile workflow explicitly permits an incomplete profile. The registration acceptance criteria must otherwise require them.

### 3.7 Constraints

- `authUserId` must be unique.
- `email` must be unique.
- Email must be normalized to lowercase.
- Name must be trimmed.
- Role must be restricted to supported values.
- Status must be restricted to supported values.
- A non-null avatar must be a valid HTTPS URL hosted on exactly `i.ibb.co`;
  credentials and non-default ports are rejected. Registration, profile
  synchronization, and Mongoose validation enforce this policy.
- Profile updates must not allow ordinary users to modify role or status.
- Volunteer application status and history are server-managed only; clients
  cannot set them through profile or registration fields other than the
  validated `registrationRole` intent.
- Email must not be editable through the ordinary profile endpoint.

### 3.8 Indexes

Required initial indexes:

| Index                                        | Purpose                                 |
| -------------------------------------------- | --------------------------------------- |
| Unique `authUserId`                          | One profile per authentication identity |
| Unique normalized `email`                    | Prevent duplicate application profiles  |
| `role`                                       | Role-based user queries                 |
| `status`                                     | Active/blocked user filtering           |
| `{ bloodGroup: 1, district: 1, upazila: 1 }` | Donor search                            |
| `volunteerApplication.status`                | Admin volunteer-application filtering  |

The compound donor-search index should be evaluated against actual query patterns. If optional filters are frequently omitted, additional indexes may be justified after examining query performance.

The Mongoose user-profile schema declares the `role`, `status`, and
`volunteerApplication.status` indexes for Admin filtering and the compound
donor-search index. The application must keep these index definitions aligned
with the deployed `userProfiles` collection. Existing documents without the
embedded application history remain valid and serialize as `not_applied`.

---

## 4. Collection: `donationRequests`

### 4.1 Purpose

Stores blood donation requests created by application users.

### 4.2 Proposed Schema

| Field               | Type     | Required | Description                                      |
| ------------------- | -------- | -------- | ------------------------------------------------ |
| `_id`               | ObjectId | Yes      | Request identifier                               |
| `requesterId`       | String   | Yes      | Better Auth user ID of requester                 |
| `requesterName`     | String   | Yes      | Requester's display name snapshot, max 100 chars |
| `requesterEmail`    | String   | Yes      | Requester's email snapshot, max 254 chars        |
| `assignedDonorId`   | String   | No       | Better Auth user ID of the authenticated confirming donor |
| `assignedDonorName` | String   | No       | Assigned donor's display name snapshot, max 100 chars |
| `assignedDonorEmail`| String   | No       | Assigned donor's email snapshot, max 254 chars |
| `recipientName`     | String   | Yes      | Recipient name, 2–100 characters                 |
| `recipientDistrict` | String   | Yes      | District, 1–100 characters                       |
| `recipientUpazila`  | String   | Yes      | Upazila, 1–100 characters                       |
| `hospitalName`      | String   | Yes      | Hospital name, 2–160 characters                  |
| `fullAddress`       | String   | Yes      | Full donation location, 5–300 characters         |
| `bloodGroup`        | String   | Yes      | One of the eight supported blood groups          |
| `donationDate`      | Date     | Yes      | Scheduled date; stored at UTC midnight           |
| `donationTime`      | String   | Yes      | Scheduled time in 24-hour `HH:mm` format         |
| `requestMessage`    | String   | Yes      | Additional information, 10–1000 characters       |
| `status`            | String   | Yes      | Request lifecycle status                         |
| `createdAt`         | Date     | Yes      | Creation timestamp                               |
| `updatedAt`         | Date     | Yes      | Last update timestamp                            |

The requester and assigned-donor snapshot fields preserve the corresponding
profile information at the time of request creation or donor confirmation.

They must not be used as proof of identity. `requesterId` is the ownership
reference; `assignedDonorId` identifies the authenticated donor who confirmed
the request. All three assigned-donor fields are null until confirmation and
are set together in the atomic status transition.
Existing records without these fields remain valid and are treated as having
no assigned donor; no backfill is required.

### 4.3 Request Statuses

Supported statuses:

```js
["pending", "inprogress", "done", "canceled"];
```

Initial status:

```js
"pending";
```

### 4.4 Status Transition Rules

The initial business workflow is:

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> inprogress: Donor confirms or Admin transitions
    inprogress --> done: Authorized status update
    inprogress --> canceled: Authorized status update
```

Rules:

- A newly created request starts as `pending`.
- A successful donor confirmation changes it to `inprogress`.
- The request creator may cancel their own `inprogress` request.
- Only the assigned donor may mark an `inprogress` request `done`; the assigned
  donor may also cancel it.
- A completed or canceled request cannot be arbitrarily reopened.
- A volunteer may change any `inprogress` request to `done` or `canceled`.
- An admin may change any `pending` request to `inprogress` and any
  `inprogress` request to `done` or `canceled`.
- Admins cannot create or edit request content. They may delete a request in
  any status.
- Admin and volunteer operations cannot reopen completed or canceled requests.
- Invalid transitions must be rejected by the service layer.
- The backend must not trust a status value simply because it was submitted by the frontend.

The transition permissions are defined in `API_CONTRACT.md`; no other
transitions are permitted.

### 4.5 Ownership

`requesterId` references the stable Better Auth user ID.

Rules:

- A donor may access their own requests and private details for a request
  assigned to them; ownership-based content management remains limited to
  their own eligible requests.
- A donor may edit and delete only their own `pending` requests.
- An admin may access and delete all requests, and may update status only
  through the approved transitions.
- A volunteer may view all requests and update statuses within the volunteer permission policy.
- Volunteers cannot edit request content or delete requests.
- Donation dates use strict `YYYY-MM-DD` calendar validation and must be today
  or a future date in `Asia/Dhaka`; the stored date remains UTC midnight.
- Public users may access only the public fields defined in `API_CONTRACT.md`.

### 4.6 Indexes

Initial indexes:

| Index                                           | Purpose                             |
| ----------------------------------------------- | ----------------------------------- |
| `{ requesterId: 1, createdAt: -1 }` | Recent requests for a donor |
| `{ status: 1, createdAt: -1 }` | Status filtering and recent listing |
| `{ bloodGroup: 1, status: 1 }` | Blood-group request filtering |
| `{ recipientDistrict: 1, recipientUpazila: 1, status: 1, createdAt: -1 }` | Location filtering |

Add or modify indexes based on measured query patterns.

Avoid redundant indexes that increase write cost without improving important queries.

---

## 5. Collection: `payments`

### 5.1 Purpose

Stores funding transactions initiated through Stripe.

A payment record represents a contribution attempt and its verified payment lifecycle.

Only successfully verified payments count toward total funding.

### 5.2 Implemented Schema

| Field                     | Type            | Required | Description                                             |
| ------------------------- | --------------- | -------- | ------------------------------------------------------- |
| `_id`                     | ObjectId        | Yes      | Internal payment identifier                             |
| `userId`                  | String          | Yes      | Trimmed Better Auth user ID of authenticated contributor |
| `amountMinor`             | Number          | Yes      | Positive safe integer in USD cents; 50–99,999,999       |
| `currency`                | String          | Yes      | `["USD"]` enum; defaults to `USD`                       |
| `provider`                | String          | Yes      | `["stripe"]` enum; defaults to `stripe`                 |
| `providerSessionId`       | String / null   | No       | Trimmed Stripe Checkout Session ID; defaults to `null`   |
| `providerPaymentIntentId` | String / null   | No       | Trimmed Stripe PaymentIntent ID; defaults to `null`       |
| `status`                  | String          | Yes      | `pending`, `succeeded`, `failed`, or `canceled`; defaults to `pending` |
| `eventIds`                | Array of String | No       | Processed Stripe event IDs; absent until an event is applied |
| `paidAt`                  | Date / null     | No       | Verified payment timestamp; defaults to `null`           |
| `createdAt`               | Date            | Yes      | Mongoose creation timestamp                             |
| `updatedAt`               | Date            | Yes      | Mongoose update timestamp                               |

The implemented Stripe Checkout flow stores the Checkout Session ID,
PaymentIntent ID, and IDs of processed Stripe events.

Do not store card numbers, CVCs, or other sensitive payment credentials.

### 5.3 Provider

Initially supported provider:

```js
"stripe";
```

### 5.4 Internal Payment Statuses

The Mongoose status enum is:

```js
["pending", "succeeded", "failed", "canceled"];
```

New records start as `pending`. Checkout creation failures set the record to
`failed`. A verified `checkout.session.completed` event sets a matching paid
USD record to `succeeded` and sets `paidAt`. A verified
`payment_intent.payment_failed` event sets a matching pending or failed record
to `failed`; a verified `checkout.session.expired` event changes a pending
record to `canceled`. These updates are guarded so failed or expired events
cannot overwrite a succeeded record.

A browser redirect must never directly mark a payment as successful.

### 5.5 Currency and Amount

Blood Circle uses USD as its fixed payment currency.

Currency rules:

- Store the currency code as uppercase `USD`; the Mongoose enum is exactly
  `["USD"]` and defaults to `USD`.
- Do not allow multiple currencies in the initial implementation.
- Stripe Checkout must use lowercase `usd`.
- The frontend must not select or override the payment currency.
- The backend must assign and validate the currency.
- Store `amountMinor` as a positive safe integer in minor units.
- For USD, one dollar equals 100 cents.
- Do not use floating-point arithmetic for financial calculations.
- The Mongoose schema enforces `amountMinor` from 50 through 99,999,999 cents.
  Backend validation uses `STRIPE_MIN_AMOUNT_MINOR` and
  `STRIPE_MAX_AMOUNT_MINOR`, which default to those bounds and may narrow them.
  The environment configuration also constrains both settings to that range
  and requires the configured minimum not to exceed the maximum.
- Only verified successful payments may contribute to funding totals.

The application may display formatted USD values, but the database must retain the authoritative integer amount and currency code.

Production payment activation remains subject to the Stripe account verification requirements documented in `DECISIONS.md`.

### 5.6 Payment Constraints

- Each payment must have an authenticated contributor.
- Provider session IDs must be unique when present.
- Provider payment intent IDs must be unique when present.
- Duplicate webhook events must not cause duplicate payment processing.
- Only verified successful payments contribute to funding totals.
- A payment must not be marked successful based only on client input.

### 5.7 Indexes

Initial indexes:

| Index | Purpose |
| ----- | ------- |
| Unique partial `{ providerSessionId: 1 }` where the value is a string | Prevent duplicate Checkout Session association |
| Unique partial `{ providerPaymentIntentId: 1 }` where the value is a string | Prevent duplicate PaymentIntent association |
| `{ userId: 1, createdAt: -1 }` | Contributor history |
| `{ status: 1, currency: 1, paidAt: -1 }` | Verified funding total queries |
| Unique sparse `{ eventIds: 1 }` | Prevent the same event ID being stored on multiple payments |

Webhook updates also exclude an already-recorded event ID and use `$addToSet`
in the atomic update. A prior read alone is not relied on for idempotency.

---

## 6. Relationships

### 6.1 Authentication User to Application Profile

Relationship:

`Better Auth User 1 → 1 UserProfile`

Reference:

`userProfiles.authUserId`

The Better Auth user ID is the stable relationship key.

### 6.2 User to Donation Requests

Relationship:

`User 1 → Many DonationRequests`

Reference:

`donationRequests.requesterId`

One user may create multiple donation requests.

### 6.3 User to Payments

Relationship:

`User 1 → Many Payments`

Reference:

`payments.userId`

One user may make multiple contributions.

### 6.4 Relationship Diagram

```mermaid
erDiagram
    AUTH_USER ||--|| USER_PROFILE : maps_to
    AUTH_USER ||--o{ DONATION_REQUEST : creates
    AUTH_USER ||--o{ PAYMENT : contributes

    AUTH_USER {
        string id PK
    }

    USER_PROFILE {
        ObjectId _id PK
        string authUserId FK
        string name
        string email
        string bloodGroup
        string district
        string upazila
        string role
        string status
    }

    DONATION_REQUEST {
        ObjectId _id PK
        string requesterId FK
        string recipientName
        string bloodGroup
        date donationDate
        string status
    }

    PAYMENT {
        ObjectId _id PK
        string userId FK
        number amountMinor
        string currency "USD"
        string provider
        string status
    }
```

The `AUTH_USER` entity is conceptual and is managed by Better Auth, not by a Mongoose application model.

---

## 7. Data Integrity Rules

### 7.1 Profile Synchronization

When Better Auth creates a new user, the application profile must be created or synchronized.

Requirements:

- Use the Better Auth user ID as `authUserId`.
- Do not overwrite existing user-managed profile fields during ordinary synchronization.
- Prevent duplicate profiles.
- Handle profile synchronization failures.
- Provide a recovery or reconciliation strategy.

Better Auth authentication persistence and Mongoose profile persistence do not automatically form one atomic transaction.

The implementation must account for partial failure.

### 7.2 Request Ownership

The requester ID must come from the authenticated application profile.

Never accept an arbitrary requester ID from an ordinary user request.

### 7.3 Request Status

Status updates must validate the current database state.

Where appropriate, use conditional atomic updates to prevent concurrent operations from applying invalid transitions.

### 7.4 Payment Integrity

Payment records must be updated only after verified provider events.

Webhook processing must be idempotent.

The same provider event must not create multiple successful payment effects.

### 7.5 User Role and Status

Ordinary profile updates must not modify:

- `role`
- `status`
- `authUserId`

Only authorized administrative workflows may change roles or account statuses.

---

## 8. Data Access and Query Design

### 8.1 Mongoose

Use Mongoose for application database access.

Do not introduce a second database access strategy without a documented technical reason.

### 8.2 Aggregation

Use Mongoose aggregation pipelines for calculations that require database-side aggregation.

Examples:

- Total funding.
- Dashboard statistics.
- Grouped request counts.
- Other approved reporting features.

### 8.3 Query Efficiency

- Select only required fields.
- Avoid returning authentication internals.
- Use `.lean()` for read-only queries where appropriate.
- Avoid unbounded result sets for large collections.
- Add pagination when needed.
- Use indexes that match actual filters and sort orders.
- Avoid unnecessary population when a direct query or projection is simpler.

---

## 9. Deletion and Retention Policy

The initial application must distinguish between deleting an application record and deleting an authentication identity.

### User Profiles

A profile must not be deleted casually while related records exist.

Account deletion behavior is not part of the initial assignment scope.

### Donation Requests

Only authorized operations may delete eligible requests.

The service layer must enforce ownership and any applicable business constraints.

### Payments

Payment records are financial audit records.

Do not delete successful payment records as part of ordinary user-facing operations.

A future retention or anonymization policy must preserve required financial and operational integrity.

---

## 10. Validation Strategy

Use validation at multiple layers.

### API Boundary

Use Zod to validate:

- Required fields.
- Data types.
- String lengths.
- Blood groups.
- Roles where applicable.
- Account statuses where applicable.
- Dates and times.
- Payment amounts.
- Route identifiers.
- Query filters.

### Mongoose Layer

Use schema constraints for:

- Required fields.
- Enumerated values.
- Defaults.
- Unique identifiers.
- String normalization.
- Indexes.

### Service Layer

Enforce business rules such as:

- Ownership.
- Role permissions.
- Blocked account restrictions.
- Donation status transitions.
- Payment verification.
- Funding calculation rules.

Database validation does not replace business authorization.

---

## 11. Migration and Schema Evolution

MongoDB schema changes must be deliberate.

When changing a schema:

1. Inspect existing records.
2. Identify compatibility risks.
3. Define a safe migration or backfill strategy if needed.
4. Update the Mongoose model.
5. Update Zod validation.
6. Update affected services and repositories.
7. Update tests.
8. Verify existing data remains usable.

Do not assume changing a Mongoose schema automatically transforms existing MongoDB documents.

---

## 12. Current Implementation Alignment

The following application collections/models are already implemented:

- `userProfiles`
- `donationRequests`
- `payments`

The existing `userProfiles` implementation must be reviewed against this document before making changes.

Do not recreate working models without a demonstrated requirement.

---

## 13. Open Design Items

The following details require finalization during the relevant feature implementation:

- Whether incomplete profiles are allowed after registration.
- Production Stripe merchant eligibility.
- Payment event retention policy.
- Whether future audit-log collections are necessary.

These items must be resolved and documented before the affected feature is implemented.

---

## 14. Related Documents

- `DECISIONS.md`
- `PROJECT_BRIEF.md`
- `ARCHITECTURE.md`
- `AUTH_AND_RBAC.md`
- `API_CONTRACT.md`
- `AGENTS.md`

---

**End of Database Design**
