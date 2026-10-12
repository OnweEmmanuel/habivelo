# habivelo
Habivelo is a modern rental-property management platform for independent landlords—bringing properties, tenants, rent tracking, leases, and maintenance into one clear, reliable workspace.

Habivelo currently contains infrastructure only. There are no product features, authentication flows, or property-management screens yet.

## Prerequisites

- Docker Desktop
- Docker Compose (included with Docker Desktop)

## First run

```bash
cd /Users/3mmanu3l/Projects/habivelo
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
infrastructure/nginx/      future Nginx placeholder
docs/architecture.md       application and deployment shape
docs/local-development.md  day-to-day commands and troubleshooting
docker-compose.yml         local Docker Compose stack
docker-compose.prod.yml    intended production topology
Makefile
.env.example
```

## Documentation

- [Architecture](docs/architecture.md)
- [Local development](docs/local-development.md)
