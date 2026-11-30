<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Resumen de compra {{ $pedido->codigo }}</title>
    <style>
        @page { margin: 30px 38px 34px; }
        * { box-sizing: border-box; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; line-height: 1.45; color: #24354b; }
        .topline { height: 5px; background: #1473e6; margin: -30px -38px 24px; }
        .header { width: 100%; border-bottom: 1px solid #dce5ef; padding-bottom: 17px; }
        .brand { width: 54%; vertical-align: middle; }
        .brand img { width: 185px; height: auto; }
        .doc-title { width: 46%; text-align: right; vertical-align: middle; }
        .doc-title .eyebrow { font-size: 8px; color: #66809d; text-transform: uppercase; letter-spacing: 1.3px; }
        .doc-title h1 { margin: 4px 0; font-size: 18px; color: #123f73; }
        .doc-title .code { color: #52657c; font-size: 10px; }
        .notice { margin: 15px 0 18px; padding: 9px 12px; border-left: 3px solid #e7a52b; background: #fff8e9; color: #72531c; font-size: 9px; }
        .section-title { margin: 18px 0 8px; color: #123f73; font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: .7px; }
        .seller { color: #52657c; font-size: 9px; line-height: 1.55; }
        table.meta { width: 100%; border-collapse: collapse; }
        table.meta td { width: 50%; padding: 3px 7px 3px 0; vertical-align: top; }
        .label { color: #76869a; }
        .value { color: #24354b; font-weight: bold; }
        table.items { width: 100%; border-collapse: collapse; margin-top: 8px; }
        table.items th { padding: 8px 7px; background: #123f73; color: #fff; text-align: left; font-size: 8px; text-transform: uppercase; }
        table.items td { padding: 8px 7px; border-bottom: 1px solid #e5ebf1; vertical-align: top; }
        table.items .right { text-align: right; white-space: nowrap; }
        table.items .center { text-align: center; }
        .product-name { font-weight: bold; color: #24354b; }
        .sku { margin-top: 2px; color: #8794a3; font-size: 8px; }
        table.summary { width: 48%; margin: 13px 0 0 auto; border-collapse: collapse; }
        table.summary td { padding: 4px 2px; text-align: right; }
        table.summary .total td { padding: 8px 7px; background: #eef4fb; color: #123f73; font-size: 12px; font-weight: bold; border-top: 1px solid #cbd9e8; }
        .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #dce5ef; color: #8794a3; text-align: center; font-size: 8px; }
    </style>
</head>
<body>
    @php
        $logoPath = public_path('images/logo-kimura-color.png');
        if (! is_file($logoPath)) {
            $logoPath = base_path('public/images/logo-kimura-color.png');
        }
        $logoData = is_file($logoPath) ? 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath)) : null;
        $address = $pedido->direccion_envio_snapshot ?? [];
        $corporate = \App\Services\Storefront\CommercePolicy::corporateIdentity();
        $sellerIdentity = $corporate['business_identity'];
    @endphp

    <div class="topline"></div>
    <table class="header">
        <tr>
            <td class="brand">
                @if($logoData)<img src="{{ $logoData }}" alt="{{ $corporate['business_trade_name'] }}">@else <strong style="font-size:20px;color:#123f73;">{{ $corporate['business_trade_name'] }}</strong>@endif
            </td>
            <td class="doc-title">
                <div class="eyebrow">{{ $corporate['business_trade_name'] }}</div>
                <h1>Resumen de compra</h1>
                <div class="code">Pedido {{ $pedido->codigo }}</div>
            </td>
        </tr>
    </table>

    <div class="notice"><strong>Documento informativo.</strong> Este resumen no es una boleta o factura electrónica ni acredita su emisión ante SUNAT.</div>

    <div class="section-title">Datos del vendedor</div>
    <div class="seller">
        <strong>{{ $corporate['business_legal_name'] }}</strong> ({{ $corporate['business_trade_name'] }}) · <strong>RUC:</strong> {{ $corporate['business_ruc'] }}<br>
        <strong>Domicilio fiscal:</strong> {{ $corporate['business_fiscal_address'] }}<br>
        @if($corporate['telefono_contacto'] || $corporate['email_contacto'])
            <strong>Contacto:</strong> {{ trim($corporate['telefono_contacto'].' · '.$corporate['email_contacto'], ' ·') }}
        @endif
    </div>

    <div class="section-title">Datos de la compra</div>
    <table class="meta">
        <tr>
            <td><span class="label">Fecha del pedido:</span> <span class="value">{{ optional($pedido->created_at)->format('d/m/Y H:i') ?: '—' }}</span></td>
            <td><span class="label">Estado:</span> <span class="value">{{ ucfirst((string) $pedido->estado) }}</span></td>
        </tr>
        <tr>
            <td><span class="label">Cliente:</span> <span class="value">{{ $pedido->nombre_facturacion ?: ($pedido->usuario?->nombres ?: 'Cliente') }}</span></td>
            <td><span class="label">Documento:</span> <span class="value">{{ $pedido->documento_cliente ?: 'No consignado' }}</span></td>
        </tr>
        @if($pedido->direccion_facturacion || !empty($address['direccion']))
        <tr>
            <td colspan="2"><span class="label">Dirección:</span> <span class="value">{{ $pedido->direccion_facturacion ?: $address['direccion'] }}@if(!empty($address['distrito'])), {{ $address['distrito'] }}@endif</span></td>
        </tr>
        @endif
        @if($pedido->pago?->metodo)
        <tr><td colspan="2"><span class="label">Medio de pago:</span> <span class="value">{{ ucfirst((string) $pedido->pago->metodo) }}</span></td></tr>
        @endif
    </table>

    <div class="section-title">Detalle de productos</div>
    <table class="items">
        <thead>
            <tr><th>Producto</th><th class="center">Cant.</th><th class="right">Precio unitario</th><th class="right">Importe</th></tr>
        </thead>
        <tbody>
            @foreach($pedido->items as $item)
                @php
                    $name = $item->producto_nombre ?: ($item->variante?->producto?->nombre ?: 'Producto');
                    $lineTotal = (float) ($item->net_total ?? ((float) $item->cantidad * (float) $item->precio_unitario - (float) ($item->discount_amount ?? 0)));
                @endphp
                <tr>
                    <td><div class="product-name">{{ $name }}</div>@if($item->sku)<div class="sku">SKU: {{ $item->sku }}</div>@endif</td>
                    <td class="center">{{ $item->cantidad }}</td>
                    <td class="right">S/ {{ number_format($item->precio_unitario, 2) }}</td>
                    <td class="right">S/ {{ number_format($lineTotal, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="summary">
        <tr><td>Productos</td><td>S/ {{ number_format($pedido->subtotal, 2) }}</td></tr>
        @if((float) $pedido->descuento > 0)
            <tr><td>Descuento</td><td>− S/ {{ number_format($pedido->descuento, 2) }}</td></tr>
        @endif
        <tr><td>Envío</td><td>S/ {{ number_format($pedido->costo_envio, 2) }}</td></tr>
        <tr class="total"><td>TOTAL PAGADO</td><td>S/ {{ number_format($pedido->total, 2) }}</td></tr>
    </table>

    <div class="footer">Gracias por elegir KIMORA. Para consultas sobre tu pedido, conserva el código {{ $pedido->codigo }}.</div>
</body>
</html>
