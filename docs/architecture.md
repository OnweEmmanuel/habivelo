# Architecture

Habivelo is a rental-property management platform for independent landlords, preserved as a local-runnable portfolio project.

## Applications

| App | Stack | Role |
| --- | --- | --- |
| `apps/web` | Angular 22 (standalone, signals, SCSS + Tailwind 4) | Landlord SPA + public maintenance report page |
| `apps/api` | Laravel 13 JSON API + Sanctum Bearer tokens | Auth, portfolio, rent, maintenance, account, reminders |

PostgreSQL stores application data. Local mail is captured by Mailpit; no external email provider is required.

## Local development

Docker Compose (`docker-compose.yml`) runs:

| Service | Role | Port |
| --- | --- | --- |
| `web` | Angular `ng serve` with `/api` proxy | 4200 |
| `api` | Laravel (`Dockerfile` + volume mount) | 8000 |
| `scheduler` | `php artisan schedule:work` | — |
| `db` | PostgreSQL 17 | 5433 → 5432 |
| `mailpit` | SMTP capture and web inbox | 1025 / 8025 |

The browser talks only to the Angular dev server. `apps/web/proxy.conf.json` forwards `/api/*` to `http://api:8000` on the Compose network (same-origin in the browser).

The exchange-rate service optionally calls `EXCHANGE_RATE_API_URL` (default `https://open.er-api.com/v6/latest`) and falls back to approximate built-in NGN rates if the API is unavailable.

## Health

`GET /api/health` returns:

```json
{
  "status": "ok",
  "application": "habivelo-api"
}
```

Laravel’s built-in `/up` endpoint is also available.
