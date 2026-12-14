# HEIST Production Backend API Requirements

This document is a future integration contract only. Version 4 contains no backend, authentication service, database or real payment processing.

## Common requirements

- Base path recommendation: `/api/v1`.
- JSON request/response bodies, ISO 8601 UTC timestamps and stable opaque IDs.
- Validation errors: `{ "error": { "code": string, "message": string, "fields"?: Record<string,string> } }`.
- Pagination: `page`, `limit`, `total`, `items`.
- Role-based access: participant, event coordinator and administrator.
- CSRF protection where cookie sessions are used; rate limits for authentication, registration and payment callbacks.
- Audit logs for admin mutations, payment verification and check-in.

## Events

- `GET /events`: public published events with category, owner, rules, eligibility, team limits, fee, venue, schedule and registration status.
- `GET /events/:id`: full event detail.
- Admin: `POST /events`, `PATCH /events/:id`, publish/unpublish and capacity controls.

## Registration and participants

- `POST /registrations`: authenticated participant details plus selected event IDs; server calculates authoritative fees.
- `GET /registrations/me`, `PATCH /registrations/:id` before lock, and cancellation policy endpoint.
- Participant records: name, verified email, phone, institution, consent timestamps and emergency/contact fields only if officially required.
- Enforce event capacity, eligibility, duplicate-registration and team-size rules transactionally.

## Authentication

- `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, password reset and email-verification flows.
- Use secure, HTTP-only, same-site cookies unless the production platform mandates another reviewed approach.
- Admin MFA and role/permission checks are required; UI route hiding is not authorization.

## Payment verification

- Create an order/payment intent from server-calculated registration totals.
- Provider webhook endpoint must verify signatures, be idempotent and persist raw provider references securely.
- Payment states: `created`, `pending`, `verified`, `failed`, `refunded`.
- Never trust a client-side “verified” button. Version 4's payment controls are simulation states only.

## Digital entry passes

- Issue only after required payment/approval state.
- QR payload must be signed, short-lived or revocable, and must not expose participant PII.
- Check-in endpoint must be authenticated, idempotent and return already-used/revoked status.

## Admin management and reports

- Event CRUD/publishing, participant search, registration review, payment reconciliation, schedule management, QR check-in and role management.
- Reports should be generated server-side with authorization, date filters and export audit records.
- Define retention, deletion, privacy and breach-response policies before collecting real participant data.

## Frontend integration boundary

Current mock records live in `src/data/heist.ts`. Replace that module through a typed API client/query layer rather than placing network calls directly inside visual components. Loading, empty, stale, validation and retry states must not block access to public event information.
