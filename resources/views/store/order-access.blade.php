<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Mi compra {{ $order->codigo }}</title>
<link rel="icon" type="image/png" href="{{ asset('favicon.png') }}">
<style>body{font:16px system-ui;background:#f5f7fa;color:#172b45;margin:0}main{max-width:800px;margin:30px auto;padding:24px;background:white;border-radius:16px}button{background:#004797;color:white;border:0;border-radius:8px;padding:12px;cursor:pointer}a{color:#004797}li{margin:12px 0}.notice{padding:12px;background:#f0f5ff;border-radius:8px}.order-brand-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:16px;margin-bottom:18px;border-bottom:1px solid #e6ecf5}.order-brand-bar img{height:clamp(38px,6vw,50px);width:auto;object-fit:contain;display:block}</style></head><body><main>
<div class="order-brand-bar"><a href="/" aria-label="Ir al inicio"><img src="{{ asset('images/logo-kimura-color.png') }}" alt="Logo Kimura"></a><a href="/">Volver a la tienda</a></div><h1>Tu compra {{ $order->codigo }}</h1><p>Estado: {{ $order->estado }} · Total: S/ {{ number_format($order->total,2) }}</p>
<p>Entrega: {{ $order->envio?->estado ?? 'Pendiente de preparación' }}@if($order->fulfilled_at) · Confirmada el {{ $order->fulfilled_at->format('d/m/Y') }}@endif</p>
@if(in_array($paymentStatus,['authorizing','approved','needs_review']))<p class="notice">Tu pago está en verificación. No vuelvas a pagar. Contacta a soporte con el código de esta compra.</p>
@elseif(strtolower($order->estado)==='pendiente')<form method="post" action="{{ $resumeUrl }}">@csrf<button>Recuperar esta compra para confirmar y pagar</button></form>@endif
@if(session('success'))<p role="status" class="notice">{{ session('success') }}</p>@endif
@if($errors->any())<div role="alert">@foreach($errors->all() as $error)<p>{{ $error }}</p>@endforeach</div>@endif
<ul>@foreach($order->items as $item)<li>{{ $item->producto_nombre ?: 'Artículo comprado' }} · {{ $item->sku }} · {{ $item->cantidad }} unidades</li>@endforeach</ul>
<p class="notice">Conserva este enlace privado. Su acceso permite consultar el estado de esta compra.</p>
</main></body></html>
