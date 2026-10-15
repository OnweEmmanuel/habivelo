# Nginx

No Nginx configuration is required for the Render + Neon deployment described in `docs/deployment.md`.

- The Angular app is a Render Static Site.
- The Laravel API is a separate Render Web Service.
- The browser calls the API at `API_BASE_URL` (cross-origin) with Sanctum Bearer tokens.
- CORS is configured in `apps/api/config/cors.php` using `FRONTEND_URL`.

If you later deploy a same-origin setup (one host serving the SPA and proxying `/api` to Laravel), place the Nginx config here and keep `API_BASE_URL` empty so the SPA uses relative `/api` paths.
