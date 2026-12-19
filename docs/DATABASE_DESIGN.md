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

### 3.6 Default Values

Newly registered profiles must receive:

```js
{
  role: "donor",
  status: "active"
}
```

Blood group, district, and upazila may initially be `null` only if the registration/profile workflow explicitly permits an incomplete profile. The registration acceptance criteria must otherwise require them.

### 3.7 Constraints

- `authUserId` must be unique.
- `email` must be unique.
- Email must be normalized to lowercase.
- Name must be trimmed.
- Role must be restricted to supported values.
- Status must be restricted to supported values.
- Avatar must contain a valid approved image URL.
- Profile updates must not allow ordinary users to modify role or status.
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

The compound donor-search index should be evaluated against actual query patterns. If optional filters are frequently omitted, additional indexes may be justified after examining query performance.

---

## 4. Collection: `donationRequests`

### 4.1 Purpose

Stores blood donation requests created by application users.

### 4.2 Proposed Schema

| Field               | Type     | Required | Description                       |
| ------------------- | -------- | -------- | --------------------------------- |
| `_id`               | ObjectId | Yes      | Request identifier                |
| `requesterId`       | String   | Yes      | Better Auth user ID of requester  |
| `requesterName`     | String   | Yes      | Requester's display name snapshot |
| `requesterEmail`    | String   | Yes      | Requester's email snapshot        |
| `recipientName`     | String   | Yes      | Recipient name                    |
| `recipientDistrict` | String   | Yes      | Recipient district                |
| `recipientUpazila`  | String   | Yes      | Recipient upazila                 |
| `hospitalName`      | String   | Yes      | Hospital name                     |
| `fullAddress`       | String   | Yes      | Full donation location            |
| `bloodGroup`        | String   | Yes      | Required blood group              |
| `donationDate`      | Date     | Yes      | Scheduled donation date           |
| `donationTime`      | String   | Yes      | Scheduled donation time           |
| `requestMessage`    | String   | Yes      | Additional request information    |
| `status`            | String   | Yes      | Request lifecycle status          |
| `createdAt`         | Date     | Yes      | Creation timestamp                |
| `updatedAt`         | Date     | Yes      | Last update timestamp             |

The requester snapshot fields preserve the information associated with the request at creation time.

They must not be used as proof of requester identity. `requesterId` is the ownership reference.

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
    pending --> inprogress: Donor confirms donation
    inprogress --> done: Authorized status update
    inprogress --> canceled: Authorized status update
```

Rules:

- A newly created request starts as `pending`.
- A successful donor confirmation changes it to `inprogress`.
- A donor may update their own eligible `inprogress` request to `done` or `canceled`.
- A completed or canceled request cannot be arbitrarily reopened.
- Admin and volunteer operations must follow explicitly authorized transitions.
- Invalid transitions must be rejected by the service layer.
- The backend must not trust a status value simply because it was submitted by the frontend.

Any additional transition must be explicitly documented before implementation.

### 4.5 Ownership

`requesterId` references the stable Better Auth user ID.

Rules:

- A donor may access and manage only their own eligible requests.
- An admin may access all requests.
- A volunteer may view all requests and update statuses within the volunteer permission policy.
- Public users may access only approved public listing data.

### 4.6 Indexes

Initial indexes:

| Index                                           | Purpose                             |
| ----------------------------------------------- | ----------------------------------- |
| `{ requesterId: 1, createdAt: -1 }`             | Recent requests for a donor         |
| `{ status: 1, createdAt: -1 }`                  | Status filtering and recent listing |
| `{ bloodGroup: 1, status: 1 }`                  | Blood-group request filtering       |
| `{ recipientDistrict: 1, recipientUpazila: 1 }` | Location filtering                  |

Add or modify indexes based on measured query patterns.

Avoid redundant indexes that increase write cost without improving important queries.

---

## 5. Collection: `payments`

### 5.1 Purpose

Stores funding transactions initiated through Stripe.

A payment record represents a contribution attempt and its verified payment lifecycle.

Only successfully verified payments count toward total funding.

### 5.2 Proposed Schema

| Field                     | Type            | Required | Description                        |
| ------------------------- | --------------- | -------- | ---------------------------------- |
| `_id`                     | ObjectId        | Yes      | Internal payment identifier        |
| `userId`                  | String          | Yes      | Better Auth user ID of contributor |
| `amountMinor`             | Number          | Yes      | Amount in integer minor units      |
| `currency`                | String          | Yes      | ISO currency code                  |
| `provider`                | String          | Yes      | Payment provider                   |
| `providerSessionId`       | String / null   | No       | Stripe Checkout Session ID         |
| `providerPaymentIntentId` | String / null   | No       | Stripe PaymentIntent ID            |
| `status`                  | String          | Yes      | Internal payment status            |
| `eventIds`                | Array of String | No       | Processed Stripe event IDs         |
| `paidAt`                  | Date / null     | No       | Verified payment timestamp         |
| `createdAt`               | Date            | Yes      | Creation timestamp                 |
| `updatedAt`               | Date            | Yes      | Last update timestamp              |

The exact Stripe identifiers stored must match the Checkout flow implemented.

Do not store card numbers, CVCs, or other sensitive payment credentials.

### 5.3 Provider

Initially supported provider:

```js
"stripe";
```

### 5.4 Internal Payment Statuses

Proposed internal statuses:

```js
["pending", "succeeded", "failed", "canceled"];
```

The internal status mapping must be based on verified Stripe events and the selected Checkout integration.

A browser redirect must never directly mark a payment as successful.

### 5.5 Currency and Amount

Blood Circle uses USD as its fixed payment currency.

Currency rules:

- Store the currency code as uppercase `USD`.
- Do not allow multiple currencies in the initial implementation.
- Stripe Checkout must use lowercase `usd`.
- The frontend must not select or override the payment currency.
- The backend must assign and validate the currency.
- Store monetary amounts as positive integer minor units.
- For USD, one dollar equals 100 cents.
- `amountMinor` must be a safe integer.
- Do not use floating-point arithmetic for financial calculations.
- Validate minimum and maximum contribution amounts on the backend using configuration.
- Do not invent minimum or maximum contribution limits.
- Only verified successful payments may contribute to funding totals.

The Mongoose payment model must enforce the fixed currency using an enum containing only `USD`.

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

| Index                                   | Purpose                                        |
| --------------------------------------- | ---------------------------------------------- |
| Unique sparse `providerSessionId`       | Prevent duplicate Checkout session association |
| Unique sparse `providerPaymentIntentId` | Prevent duplicate PaymentIntent association    |
| `{ userId: 1, createdAt: -1 }`          | Contributor history                            |
| `{ status: 1, createdAt: -1 }`          | Payment status queries                         |

The processed event IDs must also be protected against duplicate processing. The final webhook design must choose an atomic idempotency strategy rather than relying only on a prior read.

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

The following application collection is already implemented:

- `userProfiles`

The following models remain to be implemented:

- `donationRequests`
- `payments`

The existing `userProfiles` implementation must be reviewed against this document before making changes.

Do not recreate working models without a demonstrated requirement.

---

## 13. Open Design Items

The following details require finalization during the relevant feature implementation:

- Exact donation request field length limits.
- Whether incomplete profiles are allowed after registration.
- Exact donation request edit/delete eligibility rules.
- Exact volunteer status transition permissions.
- Stripe currency and production merchant eligibility.
- Payment event retention and webhook idempotency implementation.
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
