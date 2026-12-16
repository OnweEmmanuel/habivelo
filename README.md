# Habivelo

**A rental-property management workspace for independent landlords.**

Habivelo is a personal portfolio project that was built as a web application for independent landlords and small property owners who manage a handful of rental units. It brings properties, tenants, tenancies, rent schedules, maintenance requests, and rent-due reminders into one place.

> **Project status: discontinued.** Habivelo is no longer actively developed and is not maintained or production-ready. There is no active production deployment. The repository is preserved as a personal portfolio project, and the full application can still be run locally with Docker. No production services, cloud accounts, or real credentials are required.

## What Habivelo was built to solve

Independent landlords often track rent, tenancy dates, tenant contacts, repairs, and payment details across spreadsheets, chat messages, and paper notes. Habivelo was built to solve that by providing:

- One place to record properties, tenants, and lease terms
- A rent schedule generated from each tenancy, with paid/unpaid tracking and a dashboard of collections and arrears
- Automatic rent-due reminder emails containing payment details and a tenant payment reference
- A simple public repair-report link for tenants, with no tenant account required
- A dark, responsive Angular interface for managing the workspace

### Intended users

- **Independent landlords and small property owners** managing their own rental portfolio
- **Tenants** who only interact through a private, tokenised maintenance-report link shared by their landlord

## Features

### Fully implemented

#### Authentication and account management
- Landlord signup with bcrypt-hashed passwords and validated password rules
- Signed email-verification links (60-minute expiry) and resend-verification flow
- Login blocked until the email address is verified
- Laravel Sanctum bearer-token authentication for API requests
- Logout revokes the current access token
- 6-digit emailed password-reset flow with hashed codes, 15-minute expiry, 60-second resend cooldown, and lockout after repeated wrong guesses
- Password change with current-password verification; changing or resetting the password revokes existing Sanctum tokens
- Profile name update, preferred display currency, bank/payment details, and email-reminder preference

#### Properties, tenants, and tenancies
- Owner-scoped CRUD for properties and tenants
- Create tenancies with a term preset (1, 6, or 12 months) or an explicit end date
- Renew, edit, and end active tenancies; ending cancels future pending rent charges
- Automatic completion of tenancies whose end date has passed
- Multiple tenants can share one property; a tenant cannot have overlapping active tenancies
- Generated tenant payment references (`HV` + 8 alphanumeric characters) and private maintenance-report tokens
- Account and portfolio data scoped to the authenticated landlord
- Free-plan limits: 1 property, 3 tenants, and 3 active agreements

#### Rent tracking and dashboard
- Automatic monthly rent-charge schedule generated from tenancy dates, rent amount, and due day (1–28)
- Sync of pending charge amounts when a tenancy is edited; pruning of pending charges outside the tenancy window
- Rent roll showing the current charge for each active tenancy, ordered by urgency
- Mark charges paid/unpaid and track payment timestamps
- Dashboard with monthly expected/collected/outstanding totals, collection percentage, overdue totals, month-by-month chart data, upcoming charges, and attention lists
- Scheduled `habivelo:send-rent-due-reminders` command that emails tenants on the charge due date
- Reminder emails include the tenant's payment reference, landlord payment details (with local demo fallbacks), and the tenant's repair-report link
- Reminder delivery deduplication via `notification_deliveries`, plus skipping of disabled reminders, inactive tenancies, paid charges, and placeholder tenant emails

#### Maintenance requests
- Landlord maintenance list with status filtering, create, update, and delete actions
- Priorities (`low`, `medium`, `high`) and statuses (`queued`, `in_progress`, `done`, `cancelled`)
- Public maintenance page addressed by a tenant's private token
- Public page shows the tenant's active property, whether submissions are open, and the tenant's five most recent requests
- Public submissions require an active, unexpired tenancy and create a tenant-sourced request
- Landlord request details include property and optional tenant information

#### Currency conversion
- NGN-base exchange rates endpoint (`GET /api/currency/rates`) with a currency metadata catalog
- Rates cached for six hours; optional live source (`open.er-api.com` by default, configurable with `EXCHANGE_RATE_API_URL`)
- Built-in approximate fallback rates if the live exchange-rate API is unavailable or offline
- User preferred display currency stored on the account; the frontend converts NGN amounts for display

#### Frontend application
- Landing page with product story, features, how-it-works, pricing presentation, FAQ, and signup CTA
- Login, signup, check-email, and forgotten-password pages
- Landlord workspace shell with dashboard, properties, tenants, rent, maintenance, and account pages
- Share-repair-link dialog with WhatsApp/email links, copyable URL, QR code, and printable QR card
- Tenant public maintenance-report page
- Privacy policy, terms of use, and a development health page (`/_dev/health`)
- Responsive dark UI with shared dialogs, toasts, tooltips, currency picker, and loading/error states

#### API and developer tooling
- Laravel JSON API with health check (`GET /api/health`)
- Request validation with JSON validation errors
- Rate limiting on authentication, password-reset, verification, and public maintenance endpoints
- Feature tests against isolated in-memory SQLite; Angular unit tests with Vitest and jsdom
- Docker Compose stack with PostgreSQL, Mailpit, Laravel API, scheduler, and Angular dev server

### Incomplete or unavailable

These items exist only as plan metadata, UI presentation, or placeholders and are **not implemented**:

- **Paid plans and billing:** Free, Pro, and Portfolio limits/feature flags exist in code, but there is no checkout, subscription billing, or upgrade flow. Signup always creates a `free` account; paid plans can only be set directly in the database.
- **WhatsApp reminders:** Shown in the account UI/plan metadata but disabled; no WhatsApp sending integration exists.
- **Data import, exports/reports, team members, and custom branding:** Listed in Portfolio plan feature metadata only; no functional implementation or endpoints exist.
- **Maintenance attachments/photos:** Not supported by the API or UI.
- **Real external email delivery:** Local development captures mail in Mailpit. The project is discontinued and ships no production email-provider configuration or credentials.
- **Production deployment configuration:** Intentionally absent; the repository is local-Docker focused.
- **Admin/team roles:** There is a single landlord user role; all data is isolated per landlord account.

## Screenshots

All screenshots below were captured from the actual application running locally via Docker Compose with demo data (not mockups or generated images). They are stored in [`docs/screenshots/`](docs/screenshots/).

### Landing page

![Habivelo landing page](docs/screenshots/landing.jpg)

### Landlord workspace

#### Dashboard

![Habivelo dashboard showing rent collection and attention lists](docs/screenshots/dashboard.jpg)

#### Properties

![Habivelo properties page](docs/screenshots/properties.jpg)

#### Tenants

![Habivelo tenants page](docs/screenshots/tenants.jpg)

#### Rent roll

![Habivelo rent roll page](docs/screenshots/rent.jpg)

#### Maintenance

![Habivelo maintenance list](docs/screenshots/maintenance.jpg)

#### Account and settings

![Habivelo account settings page](docs/screenshots/account.jpg)

### Forms and workflows

| Login | Create account | Forgot password |
| --- | --- | --- |
| ![Login form](docs/screenshots/login.jpg) | ![Signup form](docs/screenshots/signup.jpg) | ![Forgot password flow](docs/screenshots/forgot-password.jpg) |

#### Share repair link

![Share repair link dialog with QR code](docs/screenshots/share-repair-link.jpg)

#### Public tenant repair-report page

![Public tenant maintenance report page](docs/screenshots/tenant-report.jpg)

## Technology stack

| Layer | Technology |
| --- | --- |
| Backend | Laravel 13 (`^13.17`), PHP 8.5 in Docker (Composer constraint `^8.3`) |
| API authentication | Laravel Sanctum (`^4.3`) bearer tokens, Laravel email verification, bcrypt password hashing |
| Frontend | Angular 22 (`^22.2.0`, standalone components, signals), TypeScript `~6.0.2`, RxJS `~7.8`, SCSS + Tailwind CSS 4 |
| Frontend libraries | Font Awesome Free 7, GSAP, Lenis, qrcode-generator |
| Database | PostgreSQL 17 (Docker); SQLite in-memory for API tests |
| Local email | Mailpit (SMTP capture + web inbox) |
| Local orchestration | Docker Compose, Makefile; `php:8.5-cli-bookworm` and `node:24-bookworm` images |
| Backend testing/tooling | PHPUnit 12, Laravel Pint, Faker, Mockery, Collision |
| Frontend testing/tooling | Vitest 5, jsdom, Angular ESLint, Prettier |
| External integration | Optional exchange-rate API (`https://open.er-api.com/v6/latest` by default) with built-in fallback rates |

No API documentation framework or Swagger/OpenAPI package is installed. The API reference is maintained as Markdown in [`docs/api.md`](docs/api.md) so no additional dependency is required.

## Architecture

Habivelo is a two-application repository:

- `apps/web`: Angular single-page application. In local Docker, `ng serve` runs on port `4200` and proxies `/api/*` requests to the Laravel service at `http://api:8000` on the Compose network. The browser therefore makes same-origin requests to the Angular dev server.
- `apps/api`: Laravel JSON API. It stores data in PostgreSQL, authenticates authenticated routes with Sanctum bearer tokens, sends rendered emails through the configured mailer (Mailpit locally), and serves the public tenant maintenance endpoints.
- `scheduler`: runs the same Laravel image with `php artisan schedule:work`, executing the daily rent-reminder command at 08:00 Africa/Lagos.
- `db`: PostgreSQL 17 with a persistent named volume (`habivelo_postgres`).
- `mailpit`: local SMTP capture service with a web inbox for verification links, password-reset codes, and rent reminders.
- Optional external exchange-rate API: called by `ExchangeRateService`; failures fall back to built-in approximate NGN-base rates.

```mermaid
flowchart LR
    Browser["Browser<br/>(Angular SPA)"]

    subgraph Docker["Docker Compose local stack"]
        Web["web<br/>Angular ng serve :4200"]
        API["api<br/>Laravel JSON API :8000"]
        Scheduler["scheduler<br/>php artisan schedule:work"]
        DB[("db<br/>PostgreSQL 17 :5432")]
        Mailpit["mailpit<br/>SMTP :1025<br/>web inbox :8025"]
    end

    FX["Optional external<br/>open.er-api.com"]

    Browser -->|"HTTP :4200"| Web
    Web -->|"proxy /api/*"| API
    API -->|"SQL"| DB
    API -->|"SMTP email"| Mailpit
    API -.->|"HTTPS rates (fallback if offline)"| FX
    Scheduler -->|"runs daily reminder command"| DB
    Scheduler -->|"SMTP reminder emails"| Mailpit
```

## Repository structure

```text
apps/api/                  Laravel JSON API
  app/Http/Controllers/    Auth, account, properties, tenants, tenancies, rent, maintenance, health
  app/Models/              User, Property, Tenant, Tenancy, RentCharge, MaintenanceRequest, NotificationDelivery
  app/Services/            Rent scheduling, tenancy rules, exchange rates, password-reset codes
  app/Support/             Plan limits, currency catalog, payment-detail fallbacks
  app/Mail/                Password reset and rent-due reminder mailables
  database/migrations/     PostgreSQL schema migrations
  database/seeders/        Local demo user seeder
  routes/api.php           JSON API routes
  tests/                   PHPUnit feature tests (in-memory SQLite)
apps/web/                  Angular SPA
  src/app/                 Landing, auth, dashboard, properties, tenants, rent, maintenance, account, legal
  src/environments/        Same-origin /api configuration
  proxy.conf.json          Local /api proxy to http://api:8000
docs/
  api.md                   Complete API reference
  architecture.md          System shape and local service topology
  local-development.md     Local workflow and troubleshooting
  screenshots/             Screenshots captured from the running app
docker-compose.yml         Local Compose stack (db, mailpit, api, scheduler, web)
Makefile                   setup, up, down, logs, status, lint, test, key, migrate, seed
.env.example               Safe local Compose environment variables
```

## Local development

The verified way to run Habivelo locally is Docker Compose. All commands below are run from the repository root.

### Prerequisites

- Docker Desktop with Docker Compose
- `make` (optional; equivalent `docker compose` commands are shown below)
- Free ports `4200`, `8000`, `5433`, `1025`, and `8025`
- No API keys, cloud accounts, production credentials, or external services are needed

### Environment configuration

1. Create the root environment file from the safe local example:
   ```bash
   cp .env.example .env
   ```
   `make setup` also does this automatically when `.env` is missing.

   | Variable | Local default | Purpose |
   | --- | --- | --- |
   | `DB_DATABASE` | `habivelo` | PostgreSQL database name |
   | `DB_USERNAME` | `habivelo` | PostgreSQL user |
   | `DB_PASSWORD` | `habivelo` | Local-only PostgreSQL password |
   | `MAIL_FROM_ADDRESS` | `hello@habivelo.test` | Sender for local Mailpit mail |
   | `MAIL_FROM_NAME` | `Habivelo` | Sender name |
   | `FRONTEND_URL` | `http://localhost:4200` | Frontend origin for links and CORS |
   | `EXCHANGE_RATE_API_URL` | `https://open.er-api.com/v6/latest` | Optional exchange-rate source |

2. The API container automatically creates `apps/api/.env` from `apps/api/.env.example` on first start and generates `APP_KEY` if it is missing. Both `.env` files are ignored by Git.

### Build and start the stack

One-shot setup (copies `.env` if needed, builds images, starts services, waits for PostgreSQL and the API health check, generates the Laravel key, and runs migrations):

```bash
make setup
```

Or manually:

```bash
docker compose up -d --build
# wait for the API to become healthy:
curl -fsS http://localhost:8000/api/health
docker compose exec api php artisan migrate --force --no-interaction
```

The first build installs Composer and npm dependencies and can take several minutes. If `make key` is needed after a manual start, run:

```bash
docker compose exec -T api sh -c 'if ! grep -Eq "^APP_KEY=base64:.+" .env; then php artisan key:generate --force --no-interaction; fi'
```

Useful lifecycle commands:

```bash
make up        # start existing containers
make status    # show container status
make logs      # follow logs from all services (Ctrl+C stops following)
docker compose ps
```

### Run database migrations

```bash
make migrate
# or:
docker compose exec api php artisan migrate --force --no-interaction
```

Migrations run against PostgreSQL. The API tests use a separate in-memory SQLite database and never touch PostgreSQL data.

### Seed the database

The seeder creates (idempotently) a verified local demo landlord account:

- Email: `test@example.com`
- Password: `password`

Run it with:

```bash
make seed
# or:
docker compose exec api php artisan db:seed --force --no-interaction
```

### Access the application

| Service | URL |
| --- | --- |
| Angular frontend | http://localhost:4200 |
| API health check | http://localhost:8000/api/health |
| Laravel `/up` health endpoint | http://localhost:8000/up |
| API root | http://localhost:8000 |
| Mailpit inbox | http://localhost:8025 |
| Mailpit SMTP | `localhost:1025` |
| PostgreSQL from host | `localhost:5433` → container `5432` |

After signing up, open Mailpit at http://localhost:8025 to click the verification link, then sign in at `/login`. The forgotten-password flow also delivers its 6-digit code to Mailpit. To trigger rent-due reminders immediately (normally run daily at 08:00 Africa/Lagos by the `scheduler` service):

```bash
docker compose exec api php artisan habivelo:send-rent-due-reminders
```

Open `http://localhost:4200/report/<tenant-token>` (available from the tenant's **Share repair link** dialog) to test the public tenant repair-report page.

### Run tests and lint checks

With the stack running (containers already have dependencies installed):

```bash
make test
# Equivalent individual commands:
docker compose exec -T api php artisan test
docker compose exec -T web npm test

make lint
# Equivalent individual commands:
docker compose exec -T api vendor/bin/pint --test
docker compose exec -T web npm run lint
```

The API suite covers health, auth/email verification, password reset, account settings, plan limits, portfolio/tenancy rules, rent charges, maintenance, mail-outage resilience, and rent reminders using SQLite/fakes. The Angular suite uses Vitest and jsdom without requiring a running API or browser.

### Stop containers

```bash
make down
# or:
docker compose down
```

`make down` stops and removes containers and the Compose network while preserving the `habivelo_postgres` volume. Do not run `docker compose down -v` unless you intend to delete local database data.

### Local limitations

- Email is captured by Mailpit only; no real messages are delivered.
- The exchange-rate API is optional and needs internet access; built-in fallback rates are used offline.
- The local scheduler runs only while the `scheduler` container is running.
- Paid plans, WhatsApp reminders, import/export, team access, and branding are not implemented.
- No production deployment or production credentials exist in this repository.

## API documentation

See [`docs/api.md`](docs/api.md) for the full endpoint reference: authentication, Sanctum token usage, local credential flow, every route, validation rules, request/response examples, error handling, rate limits, plan limits, and public maintenance endpoints.

Quick health check:

```bash
curl http://localhost:8000/api/health
# {"status":"ok","application":"habivelo-api"}
```

## Project status

Habivelo is a discontinued personal project retained as a portfolio and learning artifact. It is **not actively maintained** and is **not production-ready**. The repository is published to demonstrate the design and implementation of a full-stack Laravel + Angular application; it is runnable locally through the Docker setup above without any production services or credentials.

## Documentation

- [API reference](docs/api.md)
- [Architecture](docs/architecture.md)
- [Local development](docs/local-development.md)
