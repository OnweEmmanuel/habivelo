# Architecture

Habivelo is a rental-property management platform for independent landlords.

## Applications

| App | Stack | Role |
| --- | --- | --- |
| `apps/web` | Angular 22 (standalone, signals, SCSS + Tailwind 4) | Landlord SPA + public maintenance report page |
| `apps/api` | Laravel 13 JSON API + Sanctum Bearer tokens | Auth, portfolio, rent, maintenance, account, reminders |

PostgreSQL stores application data. Local mail uses Mailpit; production mail uses Resend (or another Laravel mailer).

## Local development

Docker Compose (`docker-compose.yml`) runs:

| Service | Role | Port |
| --- | --- | --- |
| `web` | Angular `ng serve` with `/api` proxy | 4200 |
| `api` | Laravel (`Dockerfile` + volume mount) | 8000 |
| `scheduler` | `php artisan schedule:work` | — |
| `db` | PostgreSQL 17 | 5433 → 5432 |
| `mailpit` | SMTP capture | 1025 / 8025 |

The browser talks only to the Angular dev server. `apps/web/proxy.conf.json` forwards `/api/*` to `http://api:8000` on the Compose network (same-origin in the browser).

## Production (Render + Neon)

Documented in [deployment.md](deployment.md).

| Piece | Host |
| --- | --- |
| Angular static build | Render Static Site |
| Laravel API (`Dockerfile.prod`) | Render Web Service |
| PostgreSQL | Neon |
| Rent reminders | External cron → `POST /api/internal/scheduler/rent-reminders` |
| Mail | Resend via env |

The SPA is built with `API_BASE_URL` pointing at the API origin. CORS allows `FRONTEND_URL`. This differs from a same-origin nginx proxy; `infrastructure/nginx` remains optional for that alternate topology.

## Health

`GET /api/health` returns:

```json
{
  "status": "ok",
  "application": "habivelo-api"
}
```

Laravel’s built-in `/up` endpoint is also available.
