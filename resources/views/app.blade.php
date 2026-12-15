<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @php
        $corporate = \App\Services\Storefront\CommercePolicy::corporateIdentity();
        $seoProduct = data_get($page, 'props.producto');
        $seoTitle = $corporate['seo_title'] ?: ($corporate['business_trade_name'].' | Tu tienda de productos de Ferretería');
        $seoDescription = $seoProduct
            ? \Illuminate\Support\Str::limit(strip_tags(data_get($seoProduct, 'descripcion') ?: data_get($seoProduct, 'nombre')), 160, '')
            : ($corporate['seo_description'] ?: ($corporate['business_trade_name'].': máquinas de soldar, taladros, amoladoras, demoledores, compresoras y herramientas profesionales con entrega en Lima Metropolitana.'));
        $orgSchema = array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'HardwareStore',
            'name' => $corporate['business_trade_name'] ?: 'KIMORA Ferretería',
            'legalName' => $corporate['business_legal_name'] ?: 'INVERSIONES KIMORA E.I.R.L.',
            'taxID' => $corporate['business_ruc'] ?: '20547867352',
            'foundingDate' => '2026-10-21',
            'url' => url('/'),
            'logo' => asset(ltrim((string) ($corporate['logo_url'] ?: 'images/logo-kimura-color.png'), '/')),
            'email' => $corporate['email_contacto'] ?: null,
            'telephone' => $corporate['telefono_contacto'] ?: null,
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => $corporate['business_fiscal_address'],
                'addressLocality' => 'Ate',
                'addressRegion' => 'Lima',
                'addressCountry' => 'PE',
            ],
            'sameAs' => array_values(array_filter([$corporate['facebook_url'] ?: null, $corporate['instagram_url'] ?: null])),
        ]);
    @endphp
    <meta name="description" content="{{ $seoDescription }}" inertia="description">
    <script type="application/ld+json">{!! json_encode($orgSchema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) !!}</script>
    @if($seoProduct)
        <link rel="canonical" href="{{ data_get($page, 'props.canonicalUrl') }}" inertia="canonical">
        @php
            $productSchema = ['@context' => 'https://schema.org', '@type' => 'Product',
                'name' => data_get($seoProduct, 'nombre'), 'description' => $seoDescription,
                'image' => data_get($seoProduct, 'imagen'), 'url' => data_get($page, 'props.canonicalUrl'),
                'offers' => ['@type' => 'Offer', 'priceCurrency' => 'PEN', 'price' => data_get($seoProduct, 'precio_actual'),
                    'availability' => data_get($seoProduct, 'stock', 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                    'url' => data_get($page, 'props.canonicalUrl')]];
            if (data_get($seoProduct, 'marca')) $productSchema['brand'] = ['@type' => 'Brand', 'name' => data_get($seoProduct, 'marca')];
            if (data_get($page, 'props.totalReviews', 0) > 0) $productSchema['aggregateRating'] = ['@type' => 'AggregateRating', 'ratingValue' => data_get($page, 'props.promedioEstrellas'), 'reviewCount' => data_get($page, 'props.totalReviews')];
        @endphp
        <script type="application/ld+json">{!! json_encode($productSchema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) !!}</script>
    @endif
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @if(config('broadcasting.default') === 'reverb' && config('broadcasting.connections.reverb.key') && config('broadcasting.connections.reverb.options.host'))
        <meta name="reverb-app-key" content="{{ config('broadcasting.connections.reverb.key') }}">
        <meta name="reverb-host" content="{{ config('broadcasting.connections.reverb.options.host') }}">
        <meta name="reverb-port" content="{{ config('broadcasting.connections.reverb.options.port', 443) }}">
        <meta name="reverb-scheme" content="{{ config('broadcasting.connections.reverb.options.scheme', 'https') }}">
    @endif
    <title inertia>{{ $seoTitle }}</title>
    <link rel="icon" type="image/png" sizes="64x64" href="{{ asset('favicon.png') }}?v={{ file_exists(public_path('favicon.png')) ? filemtime(public_path('favicon.png')) : '1' }}">
    <link rel="shortcut icon" href="{{ asset('favicon.ico') }}?v={{ file_exists(public_path('favicon.ico')) ? filemtime(public_path('favicon.ico')) : '1' }}">
    <link rel="apple-touch-icon" sizes="180x180" href="{{ asset('apple-touch-icon.png') }}?v={{ file_exists(public_path('apple-touch-icon.png')) ? filemtime(public_path('apple-touch-icon.png')) : '1' }}">
    @if(!$seoProduct)
        <meta property="og:image" content="{{ asset('images/logo-kimura.png') }}" inertia="og:image">
    @endif

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">

    <!-- Scripts -->
    @routes
    <script>
        window.addEventListener('error', function(event) {
            fetch('/api/log-frontend-error', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: event.message, stack: event.error ? event.error.stack : null })
            });
        });
        window.addEventListener('unhandledrejection', function(event) {
            fetch('/api/log-frontend-error', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: event.reason, stack: event.reason ? event.reason.stack : null })
            });
        });
    </script>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    @inertiaHead
</head>
<body class="font-sans antialiased">
    @inertia
</body>
</html>
