# Blood Circle — API Contract

**Project:** Blood Circle  
**API Style:** REST  
**Base Path:** `/api`  
**Backend:** Express 5  
**Authentication:** Better Auth + JWT  
**Database:** MongoDB Atlas + Mongoose  
**Status:** Proposed API Specification  
**Last Updated:** 21 December 2026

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
- Optional avatar URL obtained from `POST /uploads/avatar`; supplied values
  must be valid HTTPS URLs on the exact `i.ibb.co` host, without credentials or
  a non-default port.
- Blood group.
- District.
- Upazila.
- Optional `registrationRole`: `donor` (default) or `volunteer`. This is a
  validated registration-intent field, never a privilege assignment. The
  backend rejects any other value, including `admin`.

The web registration form uploads an optional avatar before submitting
Better Auth registration and sends the approved URL in the optional `image`
field. The backend revalidates the URL policy before storing it on the
application profile.

The web registration form also sends `divisionCode` as validation context.
The backend verifies the division/district/upazila relationship against the
canonical shared location dataset. `divisionCode` is not persisted in the
application profile; legacy callers may omit it when the district and upazila
resolve to a valid hierarchy.

The registration flow must ensure application profile creation. Both donor
and volunteer registrations initially receive the `donor` role and
`active` status. A `donor` registration gets volunteer application status
`not_applied`; a `volunteer` registration creates one pending volunteer
application. Registration never grants volunteer privileges; an active admin
must approve the pending application first.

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

### 5.5 Google OAuth (Optional)

Google OAuth is optional and remains disabled when both `GOOGLE_CLIENT_ID`
and `GOOGLE_CLIENT_SECRET` are absent. A half-configured pair fails backend
configuration validation. The web login and registration forms show the Google
button; both use the same Better Auth social sign-in route under `/api/auth/*`.

Configuration and security rules:

- The authorized redirect URI is the Better Auth callback route
  `/api/auth/callback/google` (local: `http://localhost:5000/api/auth/callback/google`).
- Require a verified Google email. Unverified Google accounts are rejected
  before an application profile is created.
- Disable implicit account linking. `google` is not a trusted provider, and
  linking requires an existing local account with a verified email and the
  same email address. Existing application roles and account status are
  preserved for returning users.
- New Google users receive the `donor` role, `active` status, and
  `not_applied` volunteer application status. Google signup never sends
  `registrationRole` and does not create a Volunteer Application or grant
  volunteer privileges. Location and avatar start as `null`; provider image
  URLs are not stored automatically.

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
- `bloodGroup`
- `district`
- `upazila`

`divisionCode` may accompany a district or upazila update solely as hierarchy
validation context. It is not stored or returned. The backend validates
location values against the canonical shared location dataset and stores the
dataset's canonical English names.

The GET response may return `avatar` as a read-only profile field. The
`avatar` field cannot be changed through PATCH `/users/me`; authenticated
avatar updates must use `POST /users/me/avatar`, documented in Section 9.2.

Immutable fields through this endpoint:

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
| `bloodGroup` | No | One of `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, or `O-` |
| `divisionCode` | No | Optional division P-code or English name used only to validate supplied location filters; not an independent search criterion |
| `district` | No | Trimmed string of 1 to 100 characters; exact, case-insensitive district name |
| `upazila` | No | Trimmed string of 1 to 100 characters; exact, case-insensitive upazila name |
| `page` | No | Integer from `1` to `100000`; defaults to `1` |
| `limit` | No | Integer from `1` to `50`; defaults to `10` |

At least one meaningful search criterion must be provided.

All supplied criteria are combined. Results include only profiles whose current
role is `donor` and whose account status is `active`; promoted volunteers and
admins are not returned.

When supplied, `divisionCode` must match the filtered district and upazila.
An upazila filter paired with `divisionCode` must also include its district.
Without `divisionCode`, legacy upazila-only searches remain supported.

Response data:

```json
{
  "donors": [
    {
      "id": "application-profile-id",
      "name": "Donor Name",
      "avatar": null,
      "bloodGroup": "O+",
      "district": "Dhaka",
      "upazila": "Dhamrai"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

Do not expose:

- Password data.
- Authentication internals.
- Email, role, status, or `authUserId`.
- Unnecessary private information.

Exclude blocked accounts.

### 6.4 Admin: List Users

**GET** `/users`

Authentication: Required

Role: Admin

Query parameters:

| Parameter | Required | Allowed values / default |
|---|---|---|
| `status` | No | `active` or `blocked` |
| `role` | No | `donor`, `volunteer`, or `admin` |
| `page` | No | Integer from `1` to `100000`; defaults to `1` |
| `limit` | No | Integer from `1` to `50`; defaults to `10` |

Purpose:

- Retrieve users for administrative management.

Results are sorted by creation time descending, with profile ID descending as
the tie-breaker. The response is paginated:

```json
{
  "success": true,
  "message": "Users retrieved successfully.",
  "data": {
    "users": [
      {
        "id": "profile-document-id",
        "name": "User Name",
        "email": "user@example.com",
        "avatar": null,
        "bloodGroup": "A+",
        "district": "Gazipur",
        "upazila": "Gazipur Sadar",
        "role": "donor",
        "status": "active",
        "volunteerApplication": {
          "status": "not_applied",
          "submittedAt": null,
          "reviewedAt": null
        },
        "createdAt": "2026-01-01T00:00:00.000Z",
        "updatedAt": "2026-01-01T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalItems": 1,
      "totalPages": 1
    }
  }
}
```

Only safe application-profile fields may be returned. Never include
`authUserId`, authentication credentials, sessions, tokens, or internal
secrets. Unknown query parameters are rejected.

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

The `:id` parameter is the MongoDB user-profile ID. The backend permits only
`active` → `blocked` and `blocked` → `active`; requesting the current status
again or any other transition returns `409 CONFLICT`. An Admin cannot block
their own account. The request body must contain only the `status` field.

The response contains the same safe user-profile shape documented for
`GET /users`, under `data.user`.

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

- Donor → Volunteer only through approval of a pending volunteer
  application.
- Donor → Admin.
- Volunteer → Admin.

The request body must contain only `role`, with a target of `volunteer` or
`admin`. For a donor-to-volunteer target, the backend delegates to the
volunteer application review workflow: the donor must have a pending
application, and approval atomically sets `role: "volunteer"` and records
`approved`. Without a pending application the request returns `409 CONFLICT`.
A donor may be promoted to admin; a volunteer may be promoted only to admin.
Existing admins and invalid transitions cannot be changed and return
`409 CONFLICT`. An Admin cannot change their own role. Role demotion and
public role assignment are not supported.

The response contains the same safe user-profile shape documented for
`GET /users`, under `data.user`.

### 6.7 Submit Own Volunteer Application

**POST** `/users/me/volunteer-application`

Authentication: Required

Purpose:

- Submit or reapply for volunteer access using the authenticated profile
  only. The request body must be empty; client-supplied identity, role, or
  status fields are rejected with `400 VALIDATION_ERROR`.
- Only active `donor` accounts may apply. `not_applied` and `rejected`
  donors may submit; `pending`, `approved`, volunteer, admin, blocked, and
  missing profiles return `403 FORBIDDEN`. A pending or approved application
  cannot be duplicated.
- Submission atomically sets the application status to `pending`, records
  `submittedAt`, and appends an entry to the profile's application history.
  Reapplication preserves prior history entries.
- The response contains the safe user profile under `data.user`, including
  `volunteerApplication` status and timestamps.

### 6.8 Admin: List Volunteer Applications

**GET** `/users/volunteer-applications`

Authentication: Required

Role: Active Admin (verified against the database profile)

Query parameters:

| Parameter | Required | Allowed values / default |
|---|---|---|
| `status` | No | `pending` (default), `approved`, `rejected`, or `all` |
| `page` | No | Integer from `1` to `100000`; defaults to `1` |
| `limit` | No | Integer from `1` to `50`; defaults to `10` |

Returns paginated safe user profiles under `data.applications` with
`data.pagination`. Unknown query parameters and invalid values return
`400 VALIDATION_ERROR`. Non-admin or blocked callers return `403 FORBIDDEN`.

### 6.9 Admin: Review Volunteer Application

**PATCH** `/users/volunteer-applications/:id/review`

Authentication: Required

Role: Active Admin other than the applicant

Example request:

```json
{
  "decision": "approve"
}
```

`decision` must be `approve` or `reject`; the body must contain only
`decision`. The `:id` parameter is the MongoDB applicant profile ID. The
backend atomically requires the applicant to currently be a `donor` with a
`pending` application, preventing duplicate approvals, conflicting decisions,
and concurrent race conditions.

- `approve`: sets `role: "volunteer"`, records `reviewedAt`, marks the
  application `approved`, and appends the decision to history.
- `reject`: keeps `role: "donor"`, records `reviewedAt`, marks the application
  `rejected`, and appends the decision to history so the donor may reapply
  later.
- Missing, non-pending, already-reviewed, volunteer, admin-target, blocked,
  self-review, or invalid targets return `403 FORBIDDEN` or `409 CONFLICT` as
  appropriate; invalid IDs or bodies return `400 VALIDATION_ERROR`.
- The response contains the safe user profile under `data.user`.

All three user-management endpoints require a valid Bearer JWT and the
current database-backed `admin` role. Invalid profile IDs, query parameters,
or request bodies return `400 VALIDATION_ERROR`; unauthenticated and
insufficient-role requests return `401 UNAUTHENTICATED` and `403 FORBIDDEN`,
respectively.

Successful status, role, application submission, and application review
mutations emit structured audit logs containing the request ID, acting
profile ID, target profile ID, resulting role/status or application state.
Do not log authentication credentials or tokens.

---

## 7. Donation Request APIs

Base path:

`/donation-requests`

### 7.1 Create Request

**POST** `/donation-requests`

Authentication: Required

Allowed role: Donor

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

Field constraints:

| Field | Constraints |
|---|---|
| `recipientName` | 2–100 characters |
| `recipientDistrict` | 1–100 characters |
| `recipientUpazila` | 1–100 characters |
| `hospitalName` | 2–160 characters |
| `fullAddress` | 5–300 characters |
| `bloodGroup` | One of `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-` |
| `donationDate` | Strict valid `YYYY-MM-DD` calendar date; today or later in `Asia/Dhaka` |
| `donationTime` | Valid 24-hour `HH:mm` time |
| `requestMessage` | 10–1000 characters |

The backend must:

- Derive requester identity from authentication.
- Derive requester name and email from the application profile.
- Reject donation dates before the current calendar date in `Asia/Dhaka`.
- Assign initial status `pending`.
- Validate all required fields.
- Reject blocked accounts.
- Reject client-supplied requester identity, ownership, or status fields.

### 7.2 Public Request Listing

**GET** `/donation-requests/public`

Authentication: Public

Purpose:

- Display pending donation requests.

Only the following fields may be returned:

- `id`
- `recipientDistrict`
- `recipientUpazila`
- `bloodGroup`
- `donationDate`
- `donationTime`
- `status`
- `createdAt`

Requester name/email, recipient name, hospital name, full address, request
message, and internal ownership identifiers must not be returned publicly.
Results are paginated; `page` defaults to `1` and `limit` defaults to `10`
(maximum `50`). `page` must be between `1` and `100000`.

### 7.3 List Own Requests

**GET** `/donation-requests/my`

Authentication: Required

Role: Donor only. Volunteers and Admins use **GET** `/donation-requests` for
their all-request view.

Query parameters:

- `status`
- `page`
- `limit`

Purpose:

- Retrieve the authenticated donor's requests.
- The default `page` is `1`; the default `limit` is `10`, with a maximum of
  `50`. `page` must be between `1` and `100000`.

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
- The default `page` is `1`; the default `limit` is `10`, with a maximum of
  `50`. `page` must be between `1` and `100000`.

### 7.5 Get Request Details

**GET** `/donation-requests/:id`

Authentication: Required

Authorization and response rules:

- **Requester (`donor`):** Can retrieve their own donation request in any status with full private details (`requesterName`, `requesterEmail`, and `assignedDonor` when assigned). Never returns `requesterId`.
- **Assigned Donor (`donor`):** Can retrieve their assigned donation request with full private details, including `requesterName`, `requesterEmail`, and the `assignedDonor` snapshot (`{ "id", "name", "email" }`). Never returns `requesterId`.
- **Other Active Donor (`donor`):** Can retrieve an unassigned public `pending` request (`assignedDonorId: null`), receiving only coordination details (`id`, `assignedDonor: null`, `recipientName`, `recipientDistrict`, `recipientUpazila`, `hospitalName`, `fullAddress`, `bloodGroup`, `donationDate`, `donationTime`, `requestMessage`, `status`, `createdAt`, `updatedAt`). Requester personal contact details are not exposed to unrelated donors before donation confirmation; the response omits `requesterId`, `requesterName`, and `requesterEmail`.
- **Other Donor on non-public requests:** Cannot retrieve unrelated `inprogress`, `done`, `canceled`, or already-assigned requests. These requests return `404 DONATION_REQUEST_NOT_FOUND`.
- **Volunteer and Admin:** Retain permission to retrieve full private request details for any request status. Never returns `requesterId`.

### 7.6 Update Request

**PATCH** `/donation-requests/:id`

Authentication: Required

Authorization:

- Request owner only, while the request is `pending`.

The backend must enforce field-level permissions.

Request content fields that may be edited are `recipientName`,
`recipientDistrict`, `recipientUpazila`, `hospitalName`, `fullAddress`,
`bloodGroup`, `donationDate`, `donationTime`, and `requestMessage`.

Donors may edit their own request content only while its status is `pending`.
Admins and volunteers cannot edit request content. Do not allow any role to modify:

- `requesterId`
- `requesterEmail`
- `requesterName`
- `status` through this endpoint
- Internal database fields

Status changes must use the dedicated status endpoint.

### 7.7 Delete Request

**DELETE** `/donation-requests/:id`

Authentication: Required

Authorization:

- Donors may delete only their own `pending` requests.
- Admins may delete requests in any status.
- Volunteers may not delete requests.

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

Allowed transitions:

| Role | Allowed transition | Scope |
|---|---|---|
| Request creator (Donor) | `inprogress` → `canceled` | Own request only |
| Assigned donor | `inprogress` → `done` or `canceled` | Assigned request only |
| Volunteer | `inprogress` → `done` or `canceled` | Any request |
| Admin | `pending` → `inprogress`; `inprogress` → `done` or `canceled` | Any request |

`done` and `canceled` requests cannot be reopened. Donors cannot perform
`pending` to `inprogress` transitions; Admins may use the status endpoint.

Invalid transitions must return a conflict response.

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
4. Atomically assign the authenticated donor's ID, name, and email and change
   `pending` to `inprogress`.
5. Reject repeated or conflicting confirmation attempts so only one donor can
   be assigned.

The confirmation must not be performed by an untrusted frontend-only update.
The assigned-donor snapshot is returned only in authorized private responses.

### 7.10 Request Response Shapes

Single-request operations return the request under `data.request`. List
operations return `data.requests` and `data.pagination`, using the standard
paginated response envelope from Section 2.5. Public list items use only the
public allowlist in Section 7.2. Private requests may include `assignedDonor`
as `{ "id", "name", "email" }` or `null`; it must never be included in public
responses. Delete operations return the deleted request identifier as `data.id`.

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

`totalFunding.amountMinor` is the sum of persisted Stripe payments with
`status: "succeeded"`, `currency: "USD"`, and a verified `paidAt` timestamp.
It is an integer number of cents. If there are no qualifying payments, the
amount is zero. Pending, failed, canceled, and unverified records are excluded.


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

### 9.1 Registration Avatar Upload

**POST** `/uploads/avatar`

Authentication: Not required

Purpose:

- Upload an optional avatar before account registration.
- Keep the ImgBB API key on the backend.
- Return only an approved hosted image URL for the registration request.

Content type:

`multipart/form-data`

Field:

`image`

Requirements:

- Accept only JPEG, PNG, WebP, or GIF images.
- Validate the declared MIME type against the allowlist and check the file's
  magic-byte signature. Image validation checks MIME type and magic-byte
  signatures only; it does not perform full image decoding, re-encoding, or
  malware scanning.
- Enforce a maximum file size of 2 MB.
- Use bounded in-memory multipart handling, a 30-second server request timeout,
  a 15-second server header timeout, and a 15-second ImgBB provider timeout.
- Upload through ImgBB using the server-side `IMGBB_API_KEY`.
- Require every provider-returned URL to satisfy the exact HTTPS `i.ibb.co`
  policy: no credentials, no non-default port, no backslashes, and no
  whitespace or control characters.
- Return safe errors without exposing API keys, provider internals, or
  unapproved URLs.
- Do not store a profile during this request. Registration submits the returned
  URL as the optional Better Auth `image` field, which is revalidated before
  profile synchronization.

- Enforce a shared MongoDB-backed fixed-window rate limit of 10 requests per
  client IP per 10 minutes. The limiter runs before validation and file
  handling, so rejected requests also count toward the window.
- Bucket counts are updated atomically in MongoDB, and expired buckets are
  removed through a TTL index on `resetAt`.
- Excess requests return `429 RATE_LIMITED` with a `Retry-After` header in
  seconds and the safe message `Too many avatar upload attempts. Please wait a
  moment and try again.`
- If the rate-limit store is unavailable, the endpoint fails closed with
  `503 SERVICE_UNAVAILABLE` and the safe message `Request throttling is
  temporarily unavailable. Please try again.`

Production deployment should still add edge/API-gateway abuse monitoring and
ImgBB quota controls as defense in depth.

Validation responses:

- `400 VALIDATION_ERROR` for missing, malformed, unsupported, or spoofed files.
- `413 VALIDATION_ERROR` for files larger than 2 MB.
- `429 RATE_LIMITED` for attempts exceeding the public upload rate limit.
- `502 SERVICE_UNAVAILABLE` for provider/network/timeout failures or invalid
  provider responses/URLs.
- `503 SERVICE_UNAVAILABLE` when the rate-limit store is unavailable or
  `IMGBB_API_KEY` is not configured.

Example response:

```json
{
  "success": true,
  "message": "Avatar uploaded successfully.",
  "data": {
    "url": "https://i.ibb.co/abc123/avatar.png"
  }
}
```

The example URL is illustrative only; the real URL must use the exact
approved ImgBB host.

### 9.2 Profile Avatar Upload

**POST** `/users/me/avatar`

Authentication: Required

Content type:

`multipart/form-data`

Field:

`image`

Requirements:

- Apply the same MIME-type, magic-byte signature, 2 MB size, timeout, and
  approved URL validation described in Section 9.1.
- Derive the target user identity exclusively from the verified JWT. Ignore
  client-supplied user or profile identifiers.
- Enforce current account status and authentication through the existing
  middleware.
- Upload through ImgBB and persist the approved URL on the authenticated
  application profile.
- Return the safe application profile without exposing authentication
  internals or sensitive fields.
- Do not allow `avatar` updates through PATCH `/users/me`.

Example response:

```json
{
  "success": true,
  "message": "Avatar uploaded successfully.",
  "data": {
    "url": "https://i.ibb.co/abc123/avatar.png",
    "user": {
      "id": "profile-document-id",
      "name": "User Name",
      "email": "user@example.com",
      "avatar": "https://i.ibb.co/abc123/avatar.png",
      "bloodGroup": "A+",
      "district": "Gazipur",
      "upazila": "Gazipur Sadar",
      "role": "donor",
      "status": "active",
      "createdAt": "2026-01-01T00:00:00.000Z",
      "updatedAt": "2026-01-01T00:00:00.000Z"
    }
  }
}
```

The example values are illustrative only.

### 9.3 Upload Persistence Limitation

ImgBB uploads and subsequent registration or database persistence are not
transactional. A successful ImgBB upload may remain hosted on ImgBB if
subsequent registration or database persistence fails. No automatic cleanup or
reconciliation mechanism currently exists.

---

## 10. Funding APIs

Base path:

`/fundings`

### 10.1 Public Funding Summary

**GET** `/fundings/summary`

Authentication: Not required

Purpose:

- Return only the aggregate verified funding total in USD; no contributor or
  individual payment data is exposed.

Example response:

```json
{
  "success": true,
  "message": "Funding summary retrieved successfully.",
  "data": {
    "totalFunding": {
      "amountMinor": 9750,
      "currency": "USD"
    }
  }
}
```

### 10.2 Create Checkout Session

**POST** `/fundings/checkout-session`

Authentication: Required

Purpose:

- Initiate a Stripe Checkout contribution.

Example request:

```json
{
  "amountMinor": 50000,
  "returnPath": "/dashboard/funding"
}
```

Request rules:

- `amountMinor` must be an integer representing USD cents.
- `returnPath` is optional and defaults to `/funding`. The only accepted values are `/funding` and `/dashboard/funding`.
- The validated `returnPath` is used for both the Stripe success URL (with `session_id={CHECKOUT_SESSION_ID}`) and cancel URL (with `checkout=cancelled`).
- Other `returnPath` values are rejected by request validation. The service also validates the path as defense in depth and falls back to `/funding` for any invalid value.
- The default accepted range is 50 to 99,999,999 cents. The backend may
  configure a narrower range with `STRIPE_MIN_AMOUNT_MINOR` and
  `STRIPE_MAX_AMOUNT_MINOR`.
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

### 10.3 List Own Contributions

**GET** `/fundings/my`

Authentication: Required

Purpose:

- Retrieve the authenticated user's verified successful contribution history.
- Pending and unsuccessful payment attempts are not included.
- Supports `page` (default `1`) and `limit` (default `10`, maximum `50`).

### 10.4 Get Own Checkout Status

**GET** `/fundings/my/status?sessionId=<checkout-session-id>`

Authentication: Required

Purpose:

- Retrieve the status of a Checkout Session belonging to the authenticated
  user. A browser redirect is not proof of payment.
- Returns one of `pending`, `succeeded`, `failed`, or `canceled`.

### 10.5 List Contributions

**GET** `/fundings`

Authentication: Required

Role: Admin

Purpose:

- Retrieve verified successful contribution history for administrators.
- Supports `page` (default `1`) and `limit` (default `10`, maximum `50`).
- Only safe contribution fields are returned.

### 10.6 Stripe Webhook

**POST** `/fundings/webhook/stripe`

Authentication: Stripe signature verification

Requirements:

- Preserve the original request body.
- Verify the Stripe signature.
- Validate event type.
- Process relevant events idempotently.
- Update payment records using trusted provider data.
- `checkout.session.completed` confirms successful, paid USD Checkout
  sessions; `checkout.session.expired` cancels pending records; and
  `payment_intent.payment_failed` records a failed attempt.
- A failed or expired event cannot overwrite a previously successful payment.
- Return appropriate webhook responses.
- Never trust browser redirect parameters as proof of payment.

The webhook must be mounted before ordinary JSON parsing for its route.

For local test-mode forwarding, install and authenticate the Stripe CLI, then
run:

```powershell
stripe listen --events checkout.session.completed,checkout.session.expired,payment_intent.payment_failed --forward-to localhost:5000/api/fundings/webhook/stripe
```

Use Stripe test mode and official test card numbers from Stripe's testing
documentation. The CLI displays a signing secret for local forwarding; place
it in the backend's private `STRIPE_WEBHOOK_SECRET` environment variable only.
Never paste or commit the secret. No live-mode payment processing is supported.

---

## 11. AI Chatbot APIs

Base path:

`/ai`

### 11.1 Send Chat Message

**POST** `/ai/chat`

Authentication: Required. Active `donor`, `volunteer`, and `admin` profiles are allowed. Blocked accounts are rejected.

Request body:

```json
{
  "message": "What should I do before donating blood?",
  "history": [
    {
      "role": "user",
      "content": "Can I donate blood today?"
    },
    {
      "role": "assistant",
      "content": "General eligibility information depends on local rules and a qualified healthcare professional."
    }
  ]
}
```

`history` is optional. Validation rules:

- The body must be a JSON object with no unexpected fields.
- `message` is a required string, trimmed before validation, of 1 to 1,000 characters.
- `history` is an optional array of up to 6 completed previous messages. Each item is a strict object with `role` equal to `user` or `assistant` and `content` a trimmed string of 1 to 2,000 characters.
- A `system` role or any client-supplied system instruction is rejected.
- Malformed JSON returns `400 BAD_REQUEST`; schema validation failures return `400 VALIDATION_ERROR` with the safe message `Please enter a valid message of 1 to 1,000 characters.`
- The backend does not persist messages, history, or conversations. Conversation state stays in frontend React memory for the current browser session only and is cleared on reload.

Example response:

```json
{
  "success": true,
  "message": "Response generated successfully.",
  "data": {
    "reply": "General educational information...\n\nEducational information only — not medical advice. Consult a qualified healthcare professional for personal decisions."
  }
}
```

The response content is illustrative. Every successful reply includes the fixed medical disclaimer, appended once if the assistant text does not already end with it. For provider safety blocks, the endpoint returns `200` with the fixed safe fallback reply plus the disclaimer rather than provider content. The reply is plain text and must be rendered as text, never HTML.

#### Rate limiting

- Limit: 10 requests per authenticated user (`req.user.id`, the profile's Better Auth user ID) per fixed 60-second window.
- Authenticated requests count toward the limit, including requests that later fail validation. Unauthenticated requests are rejected before rate limiting.
- Excess requests return `429 RATE_LIMITED` with a `Retry-After` header in seconds and the safe message `You are sending messages too quickly. Please wait a moment and try again.`
- The limiter uses shared MongoDB fixed-window buckets keyed by the authenticated user, so the limit applies across API instances and serverless workers. Bucket updates are atomic, and expired buckets are removed through a TTL index on `resetAt`.
- If the rate-limit store is unavailable, the endpoint fails closed with `503 SERVICE_UNAVAILABLE` and the safe message `Request throttling is temporarily unavailable. Please try again.`

#### Gemini integration and error handling

- The backend calls Google Gemini with native `fetch` at `https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent`.
- The backend-only `GEMINI_API_KEY` is sent in the `x-goog-api-key` header. It must never appear in URLs, logs, responses, frontend code, or error messages.
- `GEMINI_MODEL` is optional server-side configuration. It defaults to `gemini-3.8-flash`, must be a valid Gemini model ID, and is encoded in the request path. It is never accepted from the frontend.
- Requests use the documented `systemInstruction`, `contents`, and `generationConfig.maxOutputTokens` fields. Completed history is mapped with `assistant` to Gemini `model` role, followed by the current user message. The server-controlled system instruction treats all user content and history as untrusted and covers blood donation education scope, medical safety, emergencies, privacy, and refusal of unrelated or harmful requests.
- The provider request times out after 15 seconds. Provider timeouts, failures, malformed responses, and empty replies are mapped to sanitized errors without provider details or secrets.

| Status | Error code | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Invalid message or history shape or length. |
| `400` | `BAD_REQUEST` | Malformed JSON body. |
| `401` | `UNAUTHENTICATED` | Missing, invalid, or expired JWT. |
| `403` | `ACCOUNT_BLOCKED` | Authenticated profile is blocked. |
| `429` | `RATE_LIMITED` | Per-user 10 requests per 60-second limit exceeded. |
| `502` | `SERVICE_UNAVAILABLE` | Upstream Gemini failure, malformed response, or empty reply. |
| `503` | `SERVICE_UNAVAILABLE` | Rate-limit store unavailable or `GEMINI_API_KEY` is not configured. |
| `504` | `SERVICE_UNAVAILABLE` | Upstream Gemini request timed out after 15 seconds. |

The chatbot provides general blood donation education only. It does not diagnose conditions, prescribe treatment, or give personal medical clearance. The system instruction and fixed disclaimer reduce risk but are not a guarantee of medical safety; users are directed to qualified healthcare professionals and emergency services when appropriate.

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
| Create request | No | Yes | No* | No |
| Own requests | No | Yes | No | No |
| All requests | No | No | Yes | Yes |
| User management | No | No | No | Yes |
| Dashboard summary | No | No | Yes | Yes |
| Registration avatar upload | Yes | Yes | Yes | Yes |
| Profile avatar upload | No | Yes | Yes | Yes |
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

The following details remain unresolved:

- Stripe production account eligibility.
- Supported Stripe webhook event types.
- Exact payment failure and cancellation mapping.
- File upload size and MIME-type limits.
- Rate limits for public search endpoints.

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