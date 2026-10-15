# Habivelo

Habivelo is a rental-property management platform for independent landlords—properties, tenants, tenancies, rent tracking, maintenance, and rent-due reminders in one workspace.

## Stack

- **Frontend:** Angular 22 (`apps/web`)
- **Backend:** Laravel 13 JSON API + Sanctum (`apps/api`)
- **Database:** PostgreSQL 17
- **Local orchestration:** Docker Compose + Makefile

## Prerequisites

- Docker Desktop (with Compose)

## First run

```bash
make setup
```

## Daily commands

```bash
make up
make down
make logs
make test
make lint
```

`make down` stops the stack and keeps the PostgreSQL volume.

## Local URLs

- Angular: http://localhost:4200
- API health: http://localhost:8000/api/health
- Mailpit: http://localhost:8025

PostgreSQL is published on `localhost:5433`.

## Project structure

```text
apps/api/                  Laravel API
apps/web/                  Angular frontend
infrastructure/nginx/      optional same-origin proxy (not used on Render)
docs/architecture.md       system shape
docs/local-development.md  day-to-day commands
docs/deployment.md         Render + Neon production guide
docker-compose.yml         local Docker Compose stack
docker-compose.prod.yml    production reference (not used by Render)
Makefile
.env.example
```

## Documentation

- [Architecture](docs/architecture.md)
- [Local development](docs/local-development.md)
- [Production deployment (Render + Neon)](docs/deployment.md)
