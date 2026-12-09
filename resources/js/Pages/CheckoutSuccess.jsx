import { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Copy, MapPin, MessageCircle, Package, Store } from 'lucide-react';
import PurchaseHeader from '../Components/Home/PurchaseHeader';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

export default function CheckoutSuccess({ pedido, orderAccessUrl }) {
    const { auth, globalConfig } = usePage().props;
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (window.top !== window.self) window.top.location.href = window.location.href;
        [
            'checkout_address',
            'checkout_delivery',
            'checkout_shipping_cost',
            'checkout_customer',
        ].forEach((key) => sessionStorage.removeItem(key));
    }, []);

    const shipping =
        typeof pedido?.direccion_envio_snapshot === 'string'
            ? (() => {
                  try {
                      return JSON.parse(pedido.direccion_envio_snapshot);
                  } catch {
                      return {};
                  }
              })()
            : pedido?.direccion_envio_snapshot || {};

    const invoice =
        typeof pedido?.invoice_snapshot === 'string'
            ? (() => {
                  try {
                      return JSON.parse(pedido.invoice_snapshot);
                  } catch {
                      return {};
                  }
              })()
            : pedido?.invoice_snapshot || {};

    const items = Array.isArray(invoice?.items) ? invoice.items : [];
    const isPickup = !shipping?.direccion;
    const whatsappBase = String(globalConfig?.whatsapp_url || 'https://wa.me/51988262351').split('?')[0];

    const copyCode = () => {
        if (!pedido?.codigo || !navigator?.clipboard) return;
        navigator.clipboard.writeText(pedido.codigo).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    return (
        <div className="purchase-page">
            <Head title="Compra confirmada | KIMORA Ferretería">
                <meta name="robots" content="noindex,nofollow" />
            </Head>
            <PurchaseHeader stage={3} complete />

            <main className="purchase-container">
                <section
                    className="purchase-card purchase-status purchase-status-rich"
                    aria-labelledby="purchase-confirmed"
                >
                    <span className="purchase-status-icon is-ok">
                        <Check size={32} aria-hidden="true" />
                    </span>
                    <h1 id="purchase-confirmed">¡Gracias! Tu compra está confirmada</h1>
                    <p>
                        Hemos registrado tu pago exitosamente. Guarda tu código de orden para consultar el avance del despacho o recoger en tienda.
                    </p>

                    <div className="purchase-order-code-box">
                        <div>
                            <span>Código de pedido</span>
                            <strong>{pedido?.codigo}</strong>
                        </div>
                        <button type="button" className="purchase-outline purchase-btn-sm" onClick={copyCode}>
                            <Copy size={15} aria-hidden="true" />
                            <span>{copied ? 'Copiado' : 'Copiar código'}</span>
                        </button>
                    </div>

                    <dl className="purchase-success-dl">
                        <div>
                            <dt>Estado del pedido</dt>
                            <dd className="is-badge">{pedido?.estado || 'Pagado'}</dd>
                        </div>
                        <div>
                            <dt>Modalidad de entrega</dt>
                            <dd>
                                {isPickup ? (
                                    <span className="purchase-inline-icon">
                                        <Store size={15} /> Retiro en sede Ate, Lima
                                    </span>
                                ) : (
                                    <span className="purchase-inline-icon">
                                        <MapPin size={15} /> {shipping.direccion}
                                        {shipping.distrito ? `, ${shipping.distrito}` : ''}
                                    </span>
                                )}
                            </dd>
                        </div>
                        {shipping?.email && (
                            <div>
                                <dt>Confirmación enviada a</dt>
                                <dd>{shipping.email}</dd>
                            </div>
                        )}
                        <div>
                            <dt>Comprobante web</dt>
                            <dd>Ticket / Constancia de compra</dd>
                        </div>
                        <div>
                            <dt>Importe total pagado</dt>
                            <dd className="is-amount">{money(pedido?.total)}</dd>
                        </div>
                    </dl>

                    {items.length > 0 && (
                        <div className="purchase-success-items">
                            <h2>Detalle de productos ({items.length})</h2>
                            <ul>
                                {items.map((it, idx) => (
                                    <li key={idx}>
                                        <span>
                                            <strong>{it.cantidad}×</strong> {it.producto_nombre || it.nombre}
                                        </span>
                                        <strong>
                                            {money(Number(it.precio_unitario || 0) * Number(it.cantidad || 1))}
                                        </strong>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <p className="purchase-receipt-note">
                        ¿Necesitas Boleta o Factura Electrónica SUNAT? Solicítala por WhatsApp o correo comercial indicando tu código <strong>{pedido?.codigo}</strong> y tu DNI o RUC.
                    </p>

                    <div className="purchase-status-actions">
                        <Link
                            className="purchase-primary"
                            href={`/seguimiento?codigo=${encodeURIComponent(pedido?.codigo || '')}`}
                        >
                            <Package size={17} />
                            Ver seguimiento del pedido
                        </Link>
                        {orderAccessUrl && (
                            <a className="purchase-outline" href={orderAccessUrl}>
                                Ver constancia de compra
                            </a>
                        )}
                        {auth?.user && (
                            <Link className="purchase-outline" href="/perfil?tab=compras">
                                Ir a mis compras
                            </Link>
                        )}
                        <a
                            className="purchase-outline"
                            href={`${whatsappBase}?text=${encodeURIComponent(
                                `Hola KIMORA, acabo de confirmar mi pedido ${pedido?.codigo || ''}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <MessageCircle size={16} />
                            Atención WhatsApp
                        </a>
                        <Link className="purchase-outline" href="/catalogo">
                            Seguir comprando
                            <ArrowRight size={16} />
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}
