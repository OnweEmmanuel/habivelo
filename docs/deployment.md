# Production deployment (Render + Neon)

Target topology for a free-tier-friendly setup:

| Component | Where it runs |
| --- | --- |
| Angular SPA | Render **Static Site** |
| Laravel JSON API | Render **Web Service** (Docker, `apps/api/Dockerfile.prod`) |
| PostgreSQL | **Neon** (managed) |
| Rent reminder schedule | External free cron → secured API endpoint (not Compose `scheduler`) |
| Mail | Resend via its HTTP API (`MAIL_MAILER=resend`); SMTP is blocked on Render's free plan |

Local-only (do **not** expect these on Render): Compose `db`, `mailpit`, `web` (`ng serve`), `scheduler`, and `docker-compose.yml`.

`docker-compose.prod.yml` is a sketch of a same-origin nginx topology. Render Static Site + separate API is **cross-origin**; the SPA is built with `API_BASE_URL` and the API CORS allowlist uses `FRONTEND_URL`.

---

## 1. Neon database

1. Create a Neon project and copy the connection string (include `sslmode=require`).
2. You will set either `DB_URL` or discrete `DB_*` + `DB_SSLMODE=require` on the API service.
3. Do not commit the connection string.

Run migrations **once** after the API is deployable (see step 4). Do not rely on concurrent auto-migrate across multiple instances.

---

## 2. Laravel API on Render (Docker)

1. Create a Render **Web Service**.
2. Connect this repository.
3. Settings:
   - **Root directory:** `apps/api` (or set Dockerfile path accordingly)
   - **Dockerfile path:** `Dockerfile.prod`
   - **Health check path:** `/api/health`
4. Environment variables (placeholders only):

| Variable | Example / notes |
| --- | --- |
| `APP_NAME` | `Habivelo` |
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_KEY` | From `php artisan key:generate --show` (keep secret) |
| `APP_URL` | `https://YOUR-API.onrender.com` |
| `FRONTEND_URL` | `https://YOUR-STATIC.onrender.com` |
| `LOG_CHANNEL` | `stderr` |
| `LOG_LEVEL` | `warning` or `error` |
| `DB_CONNECTION` | `pgsql` |
| `DB_URL` | Neon URL with `sslmode=require` |
| `DB_SSLMODE` | `require` (if not using `DB_URL`) |
| `CACHE_STORE` | `database` |
| `SESSION_DRIVER` | `database` |
| `QUEUE_CONNECTION` | `database` (mail is sync today; no worker required) |
| `MAIL_MAILER` | `resend` (Resend's HTTP API over port 443). Render's free plan blocks outbound SMTP ports 25, 465 and 587, so SMTP hangs and requests end in a 502. |
| `RESEND_API_KEY` | Resend API key (keep secret) |
| `MAIL_FROM_ADDRESS` | Verified sender/domain in Resend |
| `MAIL_FROM_NAME` | `Habivelo` |
| `CRON_SECRET` | Long random string (scheduler HTTP trigger) |
| `EXCHANGE_RATE_API_URL` | `https://open.er-api.com/v6/latest` |
| `RUN_MIGRATIONS` | Leave unset/`false`. Prefer one-off migrate. |

Generate `APP_KEY` locally (never commit it):

```bash
docker compose exec api php artisan key:generate --show
# or: cd apps/api && php artisan key:generate --show
```

### Migrations

After the first successful deploy, run once from the Render shell (or a one-off job):

```bash
php artisan migrate --force --no-interaction
```

Only set `RUN_MIGRATIONS=true` if you accept migrate-on-boot and run a **single** instance.

### Start behaviour

`Dockerfile.prod` entrypoint:

1. Requires `APP_KEY`
2. Optionally migrates if `RUN_MIGRATIONS=true`
3. Caches config/routes/views
4. Serves on `$PORT` (Render injects this)

---

## 3. Angular on Render (Static Site)

1. Create a Render **Static Site** from this repository.
2. Settings:
   - **Root directory:** `apps/web`
   - **Build command:** `npm ci && API_BASE_URL=https://YOUR-API.onrender.com npm run build`
   - **Publish directory:** `dist/web/browser`
3. SPA deep links: `public/_redirects` rewrites `/*` → `/index.html` (status 200).

`API_BASE_URL` must be the public API origin only (no trailing slash, no secrets, no database URLs). Local Docker keeps relative `/api` via the Angular proxy; do not set `API_BASE_URL` for local `ng serve`.

---

## 4. Email (Resend API)

1. Create a Resend account and API key (free tier is enough to start).
2. Verify your sending domain in Resend and add the DNS records it gives you (in Cloudflare if the domain lives there). Until then Resend only delivers to your own Resend account email.
3. On the API service set `MAIL_MAILER=resend`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS` (an address on the verified domain) and `MAIL_FROM_NAME`. Remove any old `MAIL_HOST`/`MAIL_PORT`/`MAIL_USERNAME`/`MAIL_PASSWORD`/`MAIL_SCHEME`.
4. Don't use SMTP on Render's free plan: outbound SMTP ports are blocked, so sends hang until the request times out.
5. If mail is down, signup still creates the account and the check-email page offers "Resend verification email".

---

## 5. Scheduled rent reminders (free hosting)

Local Compose runs `scheduler` → `php artisan schedule:work`.

Render free web services do **not** provide a reliable always-on cron/worker. Habivelo exposes:

```http
POST /api/internal/scheduler/rent-reminders
X-Cron-Secret: <CRON_SECRET>
```

Use a free external cron (e.g. [cron-job.org](https://cron-job.org)) daily at **07:00 UTC** (08:00 Africa/Lagos, no DST).

`notification_deliveries` still dedupes, so accidental double triggers will not email twice for the same charge.

Alternative (if your cron can hit every few minutes):

```http
POST /api/internal/scheduler/run
X-Cron-Secret: <CRON_SECRET>
```

That runs `php artisan schedule:run` and respects the built-in `dailyAt('08:00')` Africa/Lagos rule.

If `CRON_SECRET` is empty, both routes return 404.

---

## 6. Manual checklist after deploy

1. `GET https://YOUR-API.onrender.com/api/health` → `{"status":"ok",...}`
2. Open the static site; signup → verification email (Resend) → login
3. Confirm CORS: browser network tab shows API calls to `API_BASE_URL`, not the static host
4. Trigger rent reminders once with curl to verify mail + secret
5. Confirm Neon shows migrated tables

---

## Free-tier limitations

- Render free web services **spin down** when idle → cold starts; first request after sleep is slow.
- Neon free projects may **suspend** when idle → first DB query after wake is slow.
- No persistent Compose `scheduler` → external cron required for reminders.
- `php artisan serve` in `Dockerfile.prod` is acceptable for a low-traffic MVP on free Render; it is not a hardened multi-worker app server.
- Background queue workers are not included; mail is sent synchronously today.
