# Habivelo API

Laravel JSON API for Habivelo. Local setup, URLs, and Compose commands live in the repository root [README](../../README.md).

`GET /api/health` reports that the API process is up. PostgreSQL and Mailpit are configured from environment variables supplied by Docker Compose. Tests run against an in-memory SQLite database and do not require external services.
