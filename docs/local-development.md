# Local development

Start the stack from the repository root with `make setup`. Later sessions use `make up`.

`make setup` creates `.env` from `.env.example` only when `.env` is missing, builds and starts Compose, waits for PostgreSQL and `GET /api/health`, generates the Laravel application key when it is missing, and runs migrations. The first run builds the PHP and Node images and can take several minutes. Angular's first compile can finish after the API URL is already printed.

## Docker is not running

Start Docker Desktop and wait until it reports that the engine is running. Then run `make setup` again. `make up` and `make status` fail while the engine is stopped.

## Port conflicts

The stack publishes:

- Angular on `4200`
- Laravel on `8000`
- PostgreSQL on `5433`
- Mailpit SMTP on `1025` and the inbox on `8025`

If a container stays in `created` or exits immediately, another process is already bound to one of those ports. Stop that process, or change the published port in `docker-compose.yml`, then run `make up`.

## Database startup

PostgreSQL can take longer than the API image on a cold start. `make setup` waits for `pg_isready` and then for `http://localhost:8000/api/health` before migrating. If that wait ends with an error, run `make logs` and `make status`. A slow first boot is normal. Run `make setup` again after Docker has finished starting; it will not recreate `.env` or wipe the database volume.

## Seeding the local database

The included seeder creates a verified local user (`test@example.com` / `password`):

```bash
make seed
# or: docker compose exec api php artisan db:seed --force --no-interaction
```

API tests use an in-memory SQLite database configured in `apps/api/phpunit.xml` and never touch the Compose PostgreSQL data.

## Auth and email verification

Signup creates an account with a bcrypt-hashed password and sends a signed verification link. Open Mailpit at `http://localhost:8025`, click the Habivelo verification email, then sign in at `/login`. Unverified accounts cannot log in. After sign-in, the landlord dashboard is at `/app`. Display currency defaults to NGN; rates are loaded from the optional exchange-rate API via `GET /api/currency/rates`, with built-in fallback rates if it is unavailable.

## Rent due reminder emails

Local mail uses Mailpit (`MAIL_MAILER=smtp`, host `mailpit`). The `scheduler` Compose service runs `php artisan schedule:work` and sends due-day rent reminders daily at 08:00 Africa/Lagos. To send immediately while testing:

```bash
docker compose exec api php artisan habivelo:send-rent-due-reminders
```

Then open Mailpit at `http://localhost:8025`. Each email includes the tenant payment reference, landlord bank details (or demo placeholders), and the maintenance report link. No external mail service or credentials are required locally.

## Logs

`make logs` follows logs from every service. Ctrl+C stops following and leaves the containers running. `make status` shows which services are up.

## Stopping the stack

`make down` stops and removes the containers and the Compose network. It keeps the `habivelo_postgres` volume, so database data remains for the next `make up`.

There is no reset command. Do not run `docker compose down -v` unless you intend to delete the PostgreSQL data.
