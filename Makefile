.PHONY: setup up down logs status lint test key migrate seed wait-ready

setup:
	@if [ ! -f .env ]; then cp .env.example .env; echo "Created .env from .env.example"; else echo "Using existing .env"; fi
	docker pull postgres:17
	docker pull axllent/mailpit
	docker compose up -d --build
	@$(MAKE) wait-ready
	@$(MAKE) key
	@$(MAKE) migrate
	@echo ""
	@echo "Angular: http://localhost:4200"
	@echo "API health: http://localhost:8000/api/health"
	@echo "Mailpit: http://localhost:8025"

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f --tail=200

status:
	docker compose ps

lint:
	docker compose exec -T api vendor/bin/pint --test
	docker compose exec -T web npm run lint

test:
	docker compose exec -T api php artisan test
	docker compose exec -T web npm test

key:
	docker compose exec -T api sh -c 'if ! grep -Eq "^APP_KEY=base64:.+" .env; then php artisan key:generate --force --no-interaction; else echo "Application key already set"; fi'

migrate:
	docker compose exec -T api php artisan migrate --force --no-interaction

seed:
	docker compose exec -T api php artisan db:seed --force --no-interaction

wait-ready:
	@echo "Waiting for PostgreSQL..."
	@i=0; \
	until docker compose exec -T db sh -c 'pg_isready -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"' >/dev/null 2>&1; do \
		i=$$((i+1)); \
		if [ "$$i" -gt 60 ]; then \
			echo "PostgreSQL did not become ready."; \
			exit 1; \
		fi; \
		sleep 2; \
	done
	@echo "Waiting for the Laravel health endpoint..."
	@i=0; \
	until curl -fsS http://localhost:8000/api/health >/dev/null 2>&1; do \
		i=$$((i+1)); \
		if [ "$$i" -gt 120 ]; then \
			echo "Laravel health endpoint did not become ready."; \
			docker compose logs --tail=120 api; \
			exit 1; \
		fi; \
		sleep 2; \
	done
