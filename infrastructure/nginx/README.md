# Nginx

This directory is reserved for the production reverse proxy.

Nginx will serve the compiled Angular assets and proxy same-origin `/api` requests to the Laravel PHP runtime. The development stack does not use Nginx. Angular's dev server proxies `/api` to the `api` container instead.

No Nginx configuration is included yet.
