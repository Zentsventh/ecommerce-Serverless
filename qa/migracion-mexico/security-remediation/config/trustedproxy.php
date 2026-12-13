<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | Define las IPs o rangos CIDR de proxies inversos confiables (separados por
    | coma, o '*' únicamente detrás de un balanceador aislado). Por defecto es
    | null para impedir evasión de rate-limiting mediante X-Forwarded-For falso.
    |
    */
    'proxies' => env('TRUSTED_PROXIES') ?: null,
];
