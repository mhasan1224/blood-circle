# Blood Circle — API Contract

**Project:** Blood Circle  
**API Style:** REST  
**Base Path:** `/api`  
**Backend:** Express 5  
**Authentication:** Better Auth + JWT  
**Database:** MongoDB Atlas + Mongoose  
**Status:** Proposed API Specification  
**Last Updated:** 19 December 2026

---

## 1. Purpose

This document defines the HTTP API contract between the Blood Circle frontend and backend.

It specifies:

- API conventions.
- Authentication requirements.
- Request and response formats.
- Endpoint names.
- HTTP methods.
- Authorization requirements.
- Validation expectations.
- Error responses.

The frontend and backend must follow this contract.

Any intentional contract change must update this document and the relevant tests.

---

## 2. API Conventions

### 2.1 Base URL

Local development:

```text
http://localhost:5000/api
```

Production base URL must be configured through environment variables.

### 2.2 HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve resources |
| POST | Create resources or initiate operations |
| PATCH | Partially update resources |
| PUT | Replace a resource when appropriate |
| DELETE | Delete an eligible resource |

Use HTTP methods consistently.

### 2.3 Content Type

JSON APIs use:

```http
Content-Type: application/json
```

File uploads use:

```http
Content-Type: multipart/form-data
```

Stripe webhook requests must preserve the original request body required for signature verification.

### 2.4 Authentication Header

Protected application APIs use:

```http
Authorization: Bearer <signed-jwt>
```

The Better Auth session token is not interchangeable with its signed JWT.

### 2.5 Response Format

Successful JSON responses should follow:

```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": {}
}
```

Paginated responses may include pagination metadata:

```json
{
  "success": true,
  "message": "Records retrieved successfully.",
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalItems": 0,
      "totalPages": 0
    }
  }
}
```

Error responses should follow:

```json
{
  "success": false,
  "message": "A safe error message.",
  "error": {
    "code": "VALIDATION_ERROR"
  },
  "requestId": "request-id"
}
```

Validation errors may include safe field-level details.

Never return passwords, tokens, API secrets, database credentials, or stack traces.

---

## 3. Common Query Parameters

Where applicable, endpoints may support:

| Parameter | Type | Purpose |
|---|---|---|
| `page` | Integer | Page number |
| `limit` | Integer | Records per page |
| `sortBy` | String | Approved sorting field |
| `sortOrder` | String | `asc` or `desc` |
| `status` | String | Resource status filter |

Pagination defaults and maximum limits must be validated by the backend.

Do not pass arbitrary MongoDB operators or client-defined database fields through query parameters.

---

## 4. Health APIs

### 4.1 API Health

**GET** `/health`

Authentication: Public

Purpose:

- Verify API availability.
- Report database connectivity.

### 4.2 Protected Health

**GET** `/health/protected`

Authentication: Required

Purpose:

- Verify the authentication middleware.
- Return safe authenticated user information.

Do not expose sensitive infrastructure details.

---

## 5. Authentication APIs

Better Auth owns authentication endpoints.

Mount them under:

`/api/auth/*`

Use Better Auth's supported request and response contracts.

Expected operations include:

- Email/password registration.
- Email/password login.
- Session retrieval.
- Session management.
- JWT retrieval through the JWT plugin.
- Authentication logout.

Do not implement duplicate custom password authentication endpoints.

### 5.1 Registration

Use the Better Auth registration API.

Application-specific profile fields must be integrated through the approved registration workflow.

Required information:

- Name.
- Email.
- Password.
- Avatar URL, if available.
- Blood group.
- District.
- Upazila.

The registration flow must ensure application profile creation.

Role and account status must be assigned by backend logic.

### 5.2 Login

Use Better Auth's email/password login endpoint.

After authentication, the frontend must obtain a signed JWT through the configured Better Auth JWT plugin flow.

### 5.3 Authentication Token

The frontend must use the Better Auth JWT plugin endpoint to obtain a signed JWT.

Do not copy the session token into the Bearer header.

### 5.4 Authentication Response Handling

The exact request and response payloads must follow the installed Better Auth version.

Do not invent custom Better Auth endpoints or response fields.

---

## 6. User Profile APIs

Base path:

`/users`

### 6.1 Get Own Profile

**GET** `/users/me`

Authentication: Required

Purpose:

- Retrieve the authenticated user's application profile.

### 6.2 Update Own Profile

**PATCH** `/users/me`

Authentication: Required

Purpose:

- Update permitted profile fields.

Allowed fields:

- `name`
- `avatar`
- `bloodGroup`
- `district`
- `upazila`

Forbidden fields:

- `authUserId`
- `email`
- `role`
- `status`

Example request:

```json
{
  "name": "Updated User",
  "bloodGroup": "A+",
  "district": "Gazipur",
  "upazila": "Gazipur Sadar"
}
```

The backend must reject or safely prevent unauthorized fields from being modified.

### 6.3 Donor Search

**GET** `/users/search-donors`

Authentication: Public

Query parameters:

| Parameter | Required | Description |
|---|---|---|
| `bloodGroup` | No | Blood group |
| `district` | No | District |
| `upazila` | No | Upazila |
| `page` | No | Page number |
| `limit` | No | Page size |

At least one meaningful search criterion must be provided.

Return only approved donor information.

Do not expose:

- Password data.
- Authentication internals.
- Account-management fields.
- Unnecessary private information.

Exclude blocked accounts.

### 6.4 Admin: List Users

**GET** `/users`

Authentication: Required

Role: Admin

Query parameters:

- `status`
- `role`
- `page`
- `limit`

Purpose:

- Retrieve users for administrative management.

### 6.5 Admin: Update User Status

**PATCH** `/users/:id/status`

Authentication: Required

Role: Admin

Example request:

```json
{
  "status": "blocked"
}
```

Allowed values:

- `active`
- `blocked`

The backend must enforce administrative authorization.

### 6.6 Admin: Update User Role

**PATCH** `/users/:id/role`

Authentication: Required

Role: Admin

Example request:

```json
{
  "role": "volunteer"
}
```

Confirmed role promotions:

- Donor → Volunteer.
- Donor → Admin.
- Volunteer → Admin.

Do not allow arbitrary role changes.

---

## 7. Donation Request APIs

Base path:

`/donation-requests`

### 7.1 Create Request

**POST** `/donation-requests`

Authentication: Required

Allowed roles: Donor, Admin

The volunteer restriction follows the detailed assignment permission policy.

Example request:

```json
{
  "recipientName": "Recipient Name",
  "recipientDistrict": "Gazipur",
  "recipientUpazila": "Gazipur Sadar",
  "hospitalName": "Hospital Name",
  "fullAddress": "Hospital address",
  "bloodGroup": "A+",
  "donationDate": "2027-01-15",
  "donationTime": "10:30",
  "requestMessage": "Urgently need blood donation."
}
```

The backend must:

- Derive requester identity from authentication.
- Derive requester name and email from the application profile.
- Assign initial status `pending`.
- Validate all required fields.
- Reject blocked accounts.
- Ignore or reject client-supplied ownership and status fields.

### 7.2 Public Request Listing

**GET** `/donation-requests/public`

Authentication: Public

Purpose:

- Display pending donation requests.

Only approved public fields may be returned.

### 7.3 List Own Requests

**GET** `/donation-requests/my`

Authentication: Required

Role: Donor

Query parameters:

- `status`
- `page`
- `limit`

Purpose:

- Retrieve the authenticated donor's requests.

### 7.4 List All Requests

**GET** `/donation-requests`

Authentication: Required

Roles: Volunteer, Admin

Query parameters:

- `status`
- `bloodGroup`
- `page`
- `limit`

Purpose:

- Retrieve requests for volunteer and administrative dashboards.

### 7.5 Get Request Details

**GET** `/donation-requests/:id`

Authentication: Required

Authorization:

- Request owner, where permitted.
- Volunteer.
- Admin.

Return private request details only to authorized users.

### 7.6 Update Request

**PATCH** `/donation-requests/:id`

Authentication: Required

Authorization:

- Owner for eligible editable fields.
- Admin for authorized administrative changes.

The backend must enforce field-level permissions.

Do not allow donors to modify:

- `requesterId`
- `requesterEmail`
- `requesterName`
- `status` through ordinary profile/request editing
- Internal database fields

Status changes must use the dedicated status endpoint.

### 7.7 Delete Request

**DELETE** `/donation-requests/:id`

Authentication: Required

Authorization:

- Owner, for eligible requests.
- Admin, where authorized.

The service must enforce request deletion eligibility.

### 7.8 Update Request Status

**PATCH** `/donation-requests/:id/status`

Authentication: Required

Roles: Donor, Volunteer, Admin

Example request:

```json
{
  "status": "done"
}
```

The backend must verify:

- Current request status.
- User role.
- Request ownership where applicable.
- Allowed status transition.

A donor may change their own `inprogress` request to `done` or `canceled`.

Volunteer and admin transitions must follow the approved permission rules.

### 7.9 Confirm Donation

**POST** `/donation-requests/:id/confirm-donation`

Authentication: Required

Role: Donor

Purpose:

- Allow an authenticated donor to confirm their willingness to donate for a pending request.

The backend must:

1. Validate request existence.
2. Validate request eligibility.
3. Validate donor account status.
4. Perform an atomic status transition.
5. Change `pending` to `inprogress`.
6. Reject repeated or conflicting confirmation attempts.

The confirmation must not be performed by an untrusted frontend-only update.

---

## 8. Dashboard and Analytics APIs

Base path:

`/analytics`

### 8.1 Dashboard Summary

**GET** `/analytics/dashboard`

Authentication: Required

Roles: Volunteer, Admin

Expected information:

```json
{
  "totalUsers": 0,
  "totalFunding": {
    "amountMinor": 0,
    "currency": "USD"
  },
  "totalDonationRequests": 0
}
```


The application's fixed payment currency is USD.

The `totalFunding.amountMinor` field represents the total of verified successful contributions in integer cents.

The `totalFunding.currency` field must always be `USD`.

The backend must calculate funding totals from verified successful payment records only.


### 8.2 Donor Dashboard

**GET** `/analytics/donor-dashboard`

Authentication: Required

Role: Donor

Expected information:

- Welcome/profile information.
- Up to three recent requests.
- Relevant request summary.

Statistics must be calculated from database records.

---

## 9. Upload APIs

Base path:

`/uploads`

### 9.1 Upload Avatar

**POST** `/uploads/avatar`

Authentication: Required

Content type:

`multipart/form-data`

Field:

`image`

Requirements:

- Validate file type.
- Validate file size.
- Upload through ImgBB.
- Return an approved hosted image URL.
- Never expose the ImgBB API key.

Example response:

```json
{
  "success": true,
  "message": "Avatar uploaded successfully.",
  "data": {
    "url": "https://example.com/avatar.jpg"
  }
}
```

The example URL is illustrative only.

---

## 10. Funding APIs

Base path:

`/fundings`


### 10.1 Create Checkout Session

**POST** `/fundings/checkout-session`

Authentication: Required

Purpose:

- Initiate a Stripe Checkout contribution.

Example request:

```json
{
  "amountMinor": 50000
}
```

Request rules:

- `amountMinor` must be a positive integer representing USD cents.
- The frontend must not submit or override the payment currency.
- The backend must use the fixed currency `usd` when creating the Stripe Checkout session.
- The backend must validate the amount against configured minimum and maximum contribution limits.
- Reject invalid amounts before contacting Stripe.
- The backend must associate the Checkout session with the authenticated contributor.
- The frontend must not determine payment success.

Example response:

```json
{
  "success": true,
  "message": "Checkout session created.",
  "data": {
    "checkoutUrl": "https://checkout.stripe.com/example"
  }
}
```

The URL above is illustrative, not a real Checkout URL.

The backend must persist the pending funding record and relevant provider identifiers according to the payment workflow.

### 10.2 List Own Contributions

**GET** `/fundings/my`

Authentication: Required

Purpose:

- Retrieve the authenticated user's contribution history.

### 10.3 List Contributions

**GET** `/fundings`

Authentication: Required

Role: Admin

Purpose:

- Retrieve funding records for authorized administration.

### 10.4 Stripe Webhook

**POST** `/fundings/webhook/stripe`

Authentication: Stripe signature verification

Requirements:

- Preserve the original request body.
- Verify the Stripe signature.
- Validate event type.
- Process relevant events idempotently.
- Update payment records using trusted provider data.
- Return appropriate webhook responses.
- Never trust browser redirect parameters as proof of payment.

The webhook must be mounted before ordinary JSON parsing for its route.

---

## 11. AI Chatbot APIs

Base path:

`/ai`

### 11.1 Send Chat Message

**POST** `/ai/chat`

Authentication: Required

Example request:

```json
{
  "message": "What should I do before donating blood?"
}
```

Requirements:

- Validate message content and length.
- Use Gemini from the backend.
- Apply suitable request limits.
- Return safe educational information.
- Handle provider errors.
- Include medical-advice limitations.

The API must not expose the Gemini API key.

Example response:

```json
{
  "success": true,
  "message": "Response generated successfully.",
  "data": {
    "reply": "General educational information..."
  }
}
```

The response content is illustrative.

---

## 12. Error Codes

Use stable application error codes.

Initial codes include:

- `VALIDATION_ERROR`
- `BAD_REQUEST`
- `UNAUTHENTICATED`
- `INVALID_CREDENTIALS`
- `FORBIDDEN`
- `ACCOUNT_BLOCKED`
- `NOT_FOUND`
- `USER_NOT_FOUND`
- `DONATION_REQUEST_NOT_FOUND`
- `DUPLICATE_RESOURCE`
- `CONFLICT`
- `RATE_LIMITED`
- `PAYMENT_VALIDATION_FAILED`
- `PAYMENT_FAILED`
- `PAYMENT_REVIEW_REQUIRED`
- `SERVICE_UNAVAILABLE`
- `INTERNAL_SERVER_ERROR`

New error codes must be added to the central error-code definition and documented.

---

## 13. Authorization Summary

| Endpoint Group | Public | Donor | Volunteer | Admin |
|---|---|---|---|---|
| Health | Yes | Yes | Yes | Yes |
| Better Auth | As configured | Yes | Yes | Yes |
| Own profile | No | Yes | Yes | Yes |
| Donor search | Yes | Yes | Yes | Yes |
| Public requests | Yes | Yes | Yes | Yes |
| Create request | No | Yes | No* | Yes |
| Own requests | No | Yes | Yes | Yes |
| All requests | No | No | Yes | Yes |
| User management | No | No | No | Yes |
| Dashboard summary | No | No | Yes | Yes |
| Avatar upload | No | Yes | Yes | Yes |
| Funding | No | Yes | Yes | Yes |
| AI chatbot | No | Yes | Yes | Yes |

\* The volunteer restriction follows the detailed assignment rules.

Resource ownership, account status, and field-level authorization still apply.

---

## 14. API Implementation Rules

1. Follow this contract when implementing endpoints.
2. Use the established centralized response and error handling.
3. Validate request bodies, parameters, and query strings.
4. Apply authentication before role authorization.
5. Enforce ownership in the service layer.
6. Never trust client-supplied roles or ownership.
7. Never expose sensitive fields.
8. Use atomic updates for sensitive state transitions.
9. Keep payment status under backend control.
10. Write tests for successful and rejected operations.
11. Update this document when an approved API contract changes.
12. Do not create duplicate endpoints for Better Auth functionality.

---

## 15. Open Contract Decisions

The following details must be finalized during implementation:

- Exact Better Auth registration payload for additional profile fields.
- Pagination defaults and maximum limits.
- Exact donor-search response fields.
- Donation request edit/delete eligibility.
- Volunteer status-transition permissions.
- Funding currency and Stripe account eligibility.
- Supported Stripe webhook event types.
- Exact payment failure and cancellation mapping.
- File upload size and MIME-type limits.
- Rate limits for AI and public search endpoints.

Do not invent these values during implementation.

---

## 16. Related Documents

- `DECISIONS.md`
- `PROJECT_BRIEF.md`
- `ARCHITECTURE.md`
- `DATABASE_DESIGN.md`
- `AUTH_AND_RBAC.md`
- `AGENTS.md`

---

**End of API Contract**