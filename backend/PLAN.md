# Backend plan (Go + PostgreSQL)

Module: `residence-operations/api`. Source of truth: `AoL Database.docx` (schema + API list, prefix `/api/v1`).

## Layers (dependencies point inward)
- `internal/domain`: entities, enums, state-transition rules, domain errors, repository ports. No imports from other layers.
- `internal/usecase`: business logic, depends only on domain ports.
- `internal/infrastructure/postgres`: pgx repositories, transaction support, migration runner.
- `internal/infrastructure/security`: bcrypt hasher, HS256 JWT issuer.
- `internal/infrastructure/config`: env config (`.env.example`).
- `internal/delivery/httpapi`: router (`route` = auth + role check), handlers, error mapping.
- `cmd/api`, `cmd/migrate`: composition roots.
- `migrations/001_init.sql`: full schema, applied by `go run ./cmd/migrate` (runner wraps each file in a transaction).

## Run
1. Copy `.env.example` to `.env`, set the PostgreSQL password and a JWT secret.
2. Create the database `residence_operations`.
3. `go run ./cmd/migrate`
4. `go run ./cmd/api`

## Progress
- [x] migrations/001_init.sql (21 tables from the doc + auth_users, written, NOT yet applied/tested)
- [x] domain layer for all modules (A..E): compiles, vet clean
- [x] infrastructure: config, security, postgres core + migrate runner
- [x] auth, me, units, users: usecase + postgres repo + HTTP (vet/build clean, not run against a DB)
- [x] usecase + repo + HTTP for every module: access cards and card requests, tariffs/invoices/utility records/token purchases,
      packages, laundry, facilities/bookings, maintenance, visitors, parking/vehicles, permits, emergency, lost and found,
      announcements, role dashboards (vet + build clean, never run against a DB)
- [x] tests: domain rules, route registration (no mux conflicts), 401 on protected routes
- [ ] apply migration to local DB, smoke-test every module (verify pgx uuid/named-string/nullable scanning and numeric/date casts)
- [ ] usecase tests with fakes, postgres integration tests

## API (prefix /api/v1, bearer token, role prefix decides access)
Prefixes: `admin`, `resident`, `security`, `laundry` (laundry staff), `technician`. Lists accept `limit`, `offset` and filters.
- auth: `POST /auth/login`, `GET|PATCH /me`, `POST /me/password`
- units/users (admin): `/admin/units`, `/admin/users`; `GET /resident/unit`
- access cards: `/{admin,resident,security}/access-cards` (+ admin `POST`, `PATCH /{id}`, `POST /{id}/status`; RFID masked for non-admin)
- card requests: `/{admin,resident}/card-requests` (resident `POST`, admin `POST /{id}/process`)
- finance: `/{admin,resident}/tariffs`, `/invoices` (admin `POST`, `/{id}/verify`, `/{id}/cancel`; resident `/{id}/payment-proof`),
  `/admin/billing-summary`, `/{admin,resident}/utility-records` (admin `POST`), `/{admin,resident}/token-purchases` (resident `POST`)
- packages: `/{admin,resident,security}/packages` (admin/security `POST`, `/{id}/collect`)
- laundry: `/{admin,resident}/laundry-orders`, `/laundry/orders`, `/{admin,laundry}/laundry-report|report`
- facilities: `/{admin,resident}/facilities`, `/{admin,resident,security}/facility-bookings` (resident `POST`, `/{id}/cancel`)
- maintenance: `/{admin,resident,technician}/maintenance-tickets` (admin `/{id}/assign`)
- visitors: `/{admin,resident,security}/visitor-passes` (security `/lookup/{code}`, `/{id}/check-in`, `/{id}/check-out`)
- parking: `/{admin,security}/parking-slots`, `/{admin,resident,security}/vehicles` (admin `POST /{id}/slot`)
- permits: `/{admin,resident,security}/permits` (admin `POST /{id}/decision`)
- emergency: `/{admin,resident,security}/emergency-alerts` (resident `POST`, admin/security `POST /{id}/status`)
- lost and found: `/{admin,resident,security}/lost-and-found` (`POST`, resident `/{id}/claim`, admin/security `/{id}/close`)
- announcements: `/admin/announcements` (CRUD), `GET /announcements` for every role
- dashboards: `GET /{admin,resident,security,laundry,technician}/dashboard`
