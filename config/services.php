<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'google' => [
        'maps_key' => env('GOOGLE_MAPS_BROWSER_KEY'),
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    'niubiz' => [
        'user' => env('NIUBIZ_USER'),
        'password' => env('NIUBIZ_PASSWORD'),
        'merchant_id' => env('NIUBIZ_MERCHANT_ID'),
        'env' => env('NIUBIZ_ENV', 'sandbox'),
        'allow_sandbox_in_production' => (bool) env('NIUBIZ_ALLOW_SANDBOX_IN_PRODUCTION', false),
    ],
    'culqi' => [
        'enabled' => (bool) env('CULQI_ENABLED', false),
        'mode' => env('CULQI_MODE', 'test'),
        'public_key' => env('CULQI_PUBLIC_KEY'),
        'secret_key' => env('CULQI_SECRET_KEY'),
        'api_url' => env('CULQI_API_URL', 'https://api.culqi.com/v2'),
        'currency' => env('CULQI_CURRENCY', 'PEN'),
        'rsa_id' => env('CULQI_RSA_ID'),
        'rsa_public_key' => env('CULQI_RSA_PUBLIC_KEY'),
        'timeout' => (int) env('CULQI_TIMEOUT', 30),
        'connect_timeout' => (int) env('CULQI_CONNECT_TIMEOUT', 10),
        'card_enabled' => (bool) env('CULQI_CARD_ENABLED', true),
        'yape_enabled' => (bool) env('CULQI_YAPE_ENABLED', false),
        'pagoefectivo_enabled' => false,
        'mobile_wallets_enabled' => false,
        'cuotealo_enabled' => false,
        'webhook_username' => env('CULQI_WEBHOOK_USERNAME'),
        'webhook_password' => env('CULQI_WEBHOOK_PASSWORD'),
    ],
    'apiperu' => [
        'url' => env('API_PERU_URL'),
        'document_url' => env('API_PERU_DOCUMENT_URL', 'https://api.apiperu.dev'),
        'token' => env('API_PERU_TOKEN'),
    ],
    'openwa' => [
        'url' => env('OPENWA_API_URL', 'http://localhost:2785'),
        'key' => env('OPENWA_API_KEY', ''),
        'session' => env('OPENWA_SESSION_NAME', 'default'),
    ],
    'gemini' => [
        'key' => env('GEMINI_API_KEY'),
        'secondary_key' => env('GEMINI_API_KEY_SECONDARY'),
        'ca_bundle' => env('GEMINI_CA_BUNDLE'),
    ],
    'groq' => [
        'key' => env('GROQ_API_KEY'),
        'secondary_key' => env('GROQ_API_KEY_SECONDARY'),
        'model' => env('GROQ_MODEL', 'openai/gpt-oss-120b'),
    ],
];
