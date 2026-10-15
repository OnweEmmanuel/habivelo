<?php

// Production must set FRONTEND_URL explicitly. The localhost default is for
// local Compose only; config:cache would otherwise freeze it into responses.
$frontendUrl = rtrim((string) env(
    'FRONTEND_URL',
    env('APP_ENV', 'production') === 'production' ? '' : 'http://localhost:4200',
), '/');

$extraOrigins = array_values(array_filter(array_map(
    static fn (string $origin): string => rtrim(trim($origin), '/'),
    explode(',', (string) env('CORS_ALLOWED_ORIGINS', '')),
)));

$allowedOrigins = array_values(array_unique(array_filter([
    $frontendUrl,
    ...$extraOrigins,
])));

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
