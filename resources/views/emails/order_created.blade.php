<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Confirmación de pedido {{ $pedido->codigo }}</title>
</head>
<body style="margin:0;padding:0;background:#f2f5f9;font-family:Arial,Helvetica,sans-serif;color:#172b4d;">
    @php
        $address = $pedido->direccion_envio_snapshot ?? [];
    @endphp
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f2f5f9;padding:28px 12px;">
        <tr><td align="center">
            <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
                <tr>
                    <td align="center" style="background:#123f73;padding:24px 20px;">
                        <img src="cid:kimora-logo-mono@kimora.local" width="190" alt="Kimora Ferretería" style="display:block;width:190px;max-width:80%;height:auto;border:0;">
                    </td>
                </tr>
                <tr><td style="padding:30px 32px 12px;">
                    <p style="margin:0 0 8px;color:#52708f;font-size:12px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase;">Pedido confirmado</p>
                    <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;color:#123f73;">¡Gracias por tu compra!</h1>
                    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;">Hola {{ $pedido->usuario?->nombres ?: ($pedido->nombre_facturacion ?: 'Cliente') }},</p>
                    <p style="margin:0;font-size:14px;line-height:1.65;color:#52657c;">Recibimos el pedido <strong style="color:#172b4d;">{{ $pedido->codigo }}</strong> y ya lo estamos procesando. Aquí tienes el resumen:</p>
                </td></tr>
                <tr><td style="padding:16px 32px 8px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e5ebf2;border-radius:9px;">
                        <tr><td colspan="2" style="padding:16px 16px 10px;font-size:16px;font-weight:bold;color:#123f73;">Detalle del pedido</td></tr>
                        @foreach($pedido->items as $item)
                            @php
                                $lineTotal = (float) ($item->net_total ?? ((float) $item->cantidad * (float) $item->precio_unitario - (float) ($item->discount_amount ?? 0)));
                                $productName = $item->producto_nombre ?: ($item->variante?->producto?->nombre ?: 'Producto');
                            @endphp
                            <tr>
                                <td style="padding:10px 16px;border-top:1px solid #edf1f5;font-size:13px;line-height:1.45;color:#52657c;">{{ $item->cantidad }} × {{ $productName }}</td>
                                <td align="right" style="padding:10px 16px;border-top:1px solid #edf1f5;font-size:13px;white-space:nowrap;color:#172b4d;">S/ {{ number_format($lineTotal, 2) }}</td>
                            </tr>
                        @endforeach
                        <tr><td colspan="2" style="padding:12px 16px;border-top:1px solid #dce4ed;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                                <tr><td style="padding:3px 0;font-size:13px;color:#52657c;">Productos</td><td align="right" style="padding:3px 0;font-size:13px;color:#52657c;">S/ {{ number_format($pedido->subtotal, 2) }}</td></tr>
                                @if((float) $pedido->descuento > 0)
                                    <tr><td style="padding:3px 0;font-size:13px;color:#237a58;">Descuento</td><td align="right" style="padding:3px 0;font-size:13px;color:#237a58;">− S/ {{ number_format($pedido->descuento, 2) }}</td></tr>
                                @endif
                                <tr><td style="padding:3px 0;font-size:13px;color:#52657c;">Envío</td><td align="right" style="padding:3px 0;font-size:13px;color:#52657c;">S/ {{ number_format($pedido->costo_envio, 2) }}</td></tr>
                                <tr><td style="padding:10px 0 2px;font-size:16px;font-weight:bold;color:#123f73;">Total pagado</td><td align="right" style="padding:10px 0 2px;font-size:18px;font-weight:bold;color:#123f73;">S/ {{ number_format($pedido->total, 2) }}</td></tr>
                            </table>
                        </td></tr>
                    </table>
                </td></tr>
                <tr><td style="padding:16px 32px 4px;font-size:13px;line-height:1.65;color:#52657c;">
                    @if(!empty($address['direccion']))
                        <strong style="color:#172b4d;">Entrega:</strong> {{ $address['direccion'] }}@if(!empty($address['distrito'])), {{ $address['distrito'] }}@endif<br>
                    @endif
                    Te avisaremos cuando el pedido avance a entrega o retiro.
                </td></tr>
                <tr><td align="center" style="padding:20px 32px 10px;">
                    <a href="{{ \Illuminate\Support\Facades\URL::temporarySignedRoute('store.order.access', now()->addDays(60), ['codigo' => $pedido->codigo]) }}" style="display:inline-block;padding:13px 22px;border-radius:6px;background:#1473e6;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;">Consultar mi compra</a>
                </td></tr>
                @php
                    $corporate = \App\Services\Storefront\CommercePolicy::corporateIdentity();
                @endphp
                <tr><td style="padding:8px 32px 28px;text-align:center;font-size:12px;line-height:1.6;color:#7b8999;">Conserva este enlace privado: también funciona sin iniciar sesión.<br>¿Necesitas ayuda? Contáctanos en {{ trim(($corporate['email_contacto'] ?: '').' · '.($corporate['telefono_contacto'] ?: ''), ' ·') }}.</td></tr>
                <tr><td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e8edf3;text-align:center;font-size:11px;line-height:1.5;color:#8995a3;">© {{ now()->year }} {{ $corporate['business_trade_name'] }} · {{ $corporate['business_legal_name'] }} (RUC {{ $corporate['business_ruc'] }})<br>{{ $corporate['business_fiscal_address'] }}</td></tr>
            </table>
        </td></tr>
    </table>
</body>
</html>
