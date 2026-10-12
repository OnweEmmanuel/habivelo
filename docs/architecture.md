# Architecture

Habivelo is a Docker Compose application with an Angular frontend, a Laravel JSON API, and PostgreSQL. Mailpit captures outbound mail in development. The repository currently contains this infrastructure only.

## Applications

Angular (`apps/web`) is a strict standalone application with routing and SCSS. Tailwind is integrated with the Angular CLI (`ng add tailwindcss`), which adds `src/tailwind.css`, PostCSS, and the Tailwind styles entry. Global semantic tokens live in `src/styles.scss`: background, surface, text, muted text, border, primary, success, warning, danger, radius, and shadow.

The browser talks only to the Angular dev server on port 4200. `proxy.conf.json` forwards `/api/*` to `http://api:8000` on the Compose network. That keeps API calls same-origin during development. The stack does not use permissive CORS for this path.

Laravel (`apps/api`) is a JSON API. `GET /api/health` returns:

```json
{
  "status": "ok",
  "application": "habivelo-api"
}
```

PostgreSQL connection settings and the Mailpit SMTP host come from environment variables. Compose supplies them from the repository root `.env`. The Laravel application key stays in `apps/api/.env`.

## Local Compose services

| Service | Role | Published port |
| --- | --- | --- |
| `web` | Angular dev server, source-mounted with live reload | 4200 |
| `api` | Laravel, source-mounted, hostname `api` | 8000 |
| `db` | PostgreSQL, database and user `habivelo`, named volume | 5433 |
| `mailpit` | SMTP capture and web inbox | 1025 and 8025 |

Inside Compose, the API reaches PostgreSQL at `db:5432` and Mailpit at `mailpit:1025`.

## Production direction

`docker-compose.prod.yml` describes the intended production topology. It is not a finished deployment.

- Angular is compiled to static assets.
- Nginx serves those assets and proxies `/api` to Laravel, so the browser still uses one origin.
- Laravel runs on a production PHP runtime.
- PostgreSQL is a managed database outside Compose.
- Secrets and connection settings come from the deployment environment, not from a committed env file.

`infrastructure/nginx` is the placeholder for that future Nginx configuration.
