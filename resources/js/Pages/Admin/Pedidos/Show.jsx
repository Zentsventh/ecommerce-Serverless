import React from 'react';
import { productImageProps, imageFallback } from '../../../utils/productImages';
import { Head, Link, useForm, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import OrderRefundPanel from '../../../Components/Admin/OrderRefundPanel';
import { useConfirm } from '@/Contexts/ConfirmContext';
import {
    AlertTriangle,
    ArrowLeft,
    Box,
    Calendar,
    ChevronDown,
    CreditCard,
    ExternalLink,
    MapPin,
    Package,
    RefreshCw,
    Save,
    Store,
    Truck,
    User,
} from 'lucide-react';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function Show({ pedido, paymentReviews = [], refunds = [], paymentProvider }) {
    const confirmDialog = useConfirm();
    const culqiRefund = useForm({ amount: '', reason: 'solicitud_comprador', verified: false });
    const confirmedRefunds = refunds.filter((refund) => refund.status === 'confirmed')
        .reduce((sum, refund) => sum + Number(refund.amount || 0), 0);
    const refundRemaining = Math.max(0, Number(pedido.pago?.monto || pedido.total || 0) - confirmedRefunds);

    const snap = pedido.direccion_envio_snapshot || {};
    const pickup = snap?.delivery_type === 'tienda' || snap?.shipping_quote?.source === 'pickup';

    const { data, setData, put, processing, errors } = useForm({
        estado: (pedido?.estado || '').toLowerCase(),
        fulfillment_reference: pedido.fulfillment_reference || '',
        tracking_number: pedido.tracking_number || pedido.envio?.tracking || '',
        courier_name: pedido.courier_name || pedido.envio?.proveedor || '',
        estado_envio: pedido.envio?.estado || '',
    });

    const updateStatus = (e) => {
        e.preventDefault();
        put(`/admin/pedidos/${pedido.id}/estado`, { preserveScroll: true });
    };

    const statusTone =
        data.estado === 'completado' || data.estado === 'pagado' || data.estado === 'enviado'
            ? 'ok'
            : data.estado === 'cancelado'
              ? 'danger'
              : 'warn';

    return (
        <AdminLayout title={`Pedido #${pedido.codigo}`}>
            <Head title={`Pedido ${pedido.codigo}`} />

            <div className="mac-products">
                {paymentReviews.length > 0 && (
                    <div
                        role="alert"
                        className="panel-flash"
                        style={{
                            marginBottom: 0,
                            borderColor: 'rgba(217, 119, 6, 0.35)',
                            background: 'var(--mac-warning-soft)',
                            color: 'var(--mac-warning)',
                        }}
                    >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 550 }}>
                            <AlertTriangle size={16} />
                            Este pedido registra {paymentReviews.length} intento(s) de pago que requieren conciliación con Niubiz. Verifica la transacción antes de solicitar otro cobro.
                        </span>
                    </div>
                )}

                {/* Executive Order Header */}
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Pedido #{pedido.codigo}</h1>
                            <span className={`mac-status mac-status--${statusTone}`}>
                                <span className="mac-dot" />
                                {(pedido.estado || 'pendiente').toUpperCase()}
                            </span>
                            <span className="mac-status mac-status--neutral">
                                {pickup ? <Store size={12.5} /> : <Truck size={12.5} />}
                                {pickup ? 'Retiro en tienda' : 'Envío a domicilio'}
                            </span>
                        </div>
                        <p className="mac-page-subtitle" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} />
                            Registrado el {new Date(pedido.created_at).toLocaleString('es-PE')}
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/pedidos" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver a pedidos</span>
                        </Link>
                    </div>
                </header>

                {/* Two-Column Fulfillment Workspace */}
                <div className="mac-bento-main" style={{ alignItems: 'start' }}>
                    {/* Left Column: Items + Delivery Info + Refunds */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        <section className="mac-table-surface">
                            <div style={{ padding: '16px 18px 12px', borderBottom: '1px solid var(--mac-divider)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Package size={16} style={{ color: 'var(--mac-accent)' }} />
                                    <h2 className="mac-card-title">Artículos del pedido</h2>
                                </div>
                                <span className="mac-count-badge">{pedido.items?.length || 0} ítems</span>
                            </div>

                            <div className="mac-table-scroll">
                                <table className="mac-table">
                                    <thead>
                                        <tr>
                                            <th>Producto</th>
                                            <th style={{ textAlign: 'right' }}>Precio unit.</th>
                                            <th style={{ textAlign: 'right' }}>Cant.</th>
                                            <th style={{ textAlign: 'right' }}>Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pedido.items?.map((item) => (
                                            <tr key={item.id}>
                                                <td>
                                                    <div className="mac-product-cell">
                                                        <div className="mac-thumb" style={{ cursor: 'default' }}>
                                                            {item.variante?.producto?.imagenes?.[0]?.url ? (
                                                                <img
                                                                    {...productImageProps(item.variante.producto.imagenes[0].url, 320, '48px')}
                                                                    alt={item.variante?.producto?.nombre || item.producto_nombre || 'Producto'}
                                                                    loading="lazy"
                                                                    onError={imageFallback}
                                                                />
                                                            ) : (
                                                                <Box size={16} style={{ color: '#94a3b8' }} />
                                                            )}
                                                        </div>
                                                        <div className="mac-product-meta">
                                                            <span style={{ fontWeight: 560, fontSize: 13 }}>
                                                                {item.variante?.producto?.nombre || item.producto_nombre || 'Producto'}
                                                            </span>
                                                            {item.variante?.sku && (
                                                                <span className="mac-product-sub" style={{ fontFamily: 'var(--mac-mono)' }}>
                                                                    SKU: {item.variante.sku}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="mac-col-num">S/ {fmt(item.precio_unitario)}</td>
                                                <td className="mac-col-num" style={{ fontWeight: 600 }}>{item.cantidad}</td>
                                                <td className="mac-col-num">
                                                    <span className="mac-price-main">S/ {fmt(item.subtotal)}</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Financial Footer */}
                            <div
                                style={{
                                    padding: '14px 18px',
                                    borderTop: '1px solid var(--mac-divider)',
                                    background: 'rgba(0, 71, 151, 0.02)',
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                }}
                            >
                                <div style={{ width: '100%', maxWidth: 260, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mac-text-secondary)' }}>
                                        <span>Subtotal artículos</span>
                                        <span>S/ {fmt(pedido.subtotal)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mac-text-secondary)' }}>
                                        <span>Costo de envío</span>
                                        <span>S/ {fmt(pedido.costo_envio)}</span>
                                    </div>
                                    {Number(pedido.descuento || 0) > 0 && (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mac-accent)', fontWeight: 600 }}>
                                            <span>Descuento</span>
                                            <span>− S/ {fmt(pedido.descuento)}</span>
                                        </div>
                                    )}
                                    <div
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            paddingTop: 8,
                                            marginTop: 4,
                                            borderTop: '1px solid var(--mac-border)',
                                            fontSize: 15.5,
                                            fontWeight: 700,
                                            color: 'var(--mac-accent)',
                                        }}
                                    >
                                        <span>Total orden</span>
                                        <span>S/ {fmt(pedido.total)}</span>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Delivery / Pickup Address Snapshot */}
                        {(snap?.direccion || snap?.distrito || pickup) && (
                            <section className="mac-card">
                                <div className="mac-card-head" style={{ marginBottom: 12 }}>
                                    <div>
                                        <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <MapPin size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                            Datos de entrega y logística
                                        </h2>
                                    </div>
                                </div>

                                <div className="mac-form-grid">
                                    <div className="mac-kv">
                                        <span className="mac-kv-label">Modalidad</span>
                                        <span className="mac-kv-value">
                                            {pickup ? 'Retiro en tienda física' : 'Despacho a domicilio'}
                                        </span>
                                    </div>
                                    {snap?.distrito && (
                                        <div className="mac-kv">
                                            <span className="mac-kv-label">Distrito / Zona</span>
                                            <span className="mac-kv-value">{snap.distrito}</span>
                                        </div>
                                    )}
                                    {snap?.direccion && (
                                        <div className="mac-kv" style={{ gridColumn: '1 / -1' }}>
                                            <span className="mac-kv-label">Dirección registrada</span>
                                            <span className="mac-kv-value" style={{ whiteSpace: 'normal' }}>
                                                {snap.direccion}
                                                {snap.referencia ? ` · Ref: ${snap.referencia}` : ''}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        <OrderRefundPanel orderId={pedido.id} refunds={refunds} paymentProvider={paymentProvider} />
                    </div>

                    {/* Right Column: Status Update + Customer + Payment */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        {/* Status & Dispatch Form */}
                        <section className="mac-card">
                            <div className="mac-card-head" style={{ marginBottom: 12 }}>
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <RefreshCw size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Gestión de estado y despacho
                                    </h2>
                                    <p className="mac-card-subtitle">
                                        Al cancelar antes del despacho, el stock retorna automáticamente al inventario.
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={updateStatus} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {Object.values(errors).map((error, i) => (
                                    <div key={i} role="alert" className="mac-field-error">
                                        {error}
                                    </div>
                                ))}

                                <div className="mac-field">
                                    <label className="mac-label">Estado del pedido</label>
                                    <div className="mac-select-wrap" style={{ width: '100%' }}>
                                        <select
                                            value={data.estado}
                                            onChange={(e) => setData('estado', e.target.value)}
                                            className="mac-select"
                                        >
                                            <option value="pendiente">Pendiente</option>
                                            <option value="pagado">Pagado</option>
                                            <option value="procesando">Procesando</option>
                                            {!pickup && <option value="enviado">Enviado</option>}
                                            <option value="completado">Completado</option>
                                            <option value="cancelado">Cancelado</option>
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={13.5} />
                                        </span>
                                    </div>
                                </div>

                                <div className="mac-field">
                                    <label className="mac-label">Estado logístico</label>
                                    <div className="mac-select-wrap" style={{ width: '100%' }}>
                                        <select
                                            value={data.estado_envio}
                                            onChange={(e) => setData('estado_envio', e.target.value)}
                                            className="mac-select"
                                        >
                                            <option value="">Seleccionar etapa…</option>
                                            <option value="Preparando">Preparando</option>
                                            {!pickup && <option value="Enviado">Enviado / En tránsito</option>}
                                            {!pickup && <option value="Entregado">Entregado</option>}
                                            {pickup && <option value="Listo para recoger">Listo para recoger</option>}
                                            {pickup && <option value="Recogido">Recogido</option>}
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={13.5} />
                                        </span>
                                    </div>
                                </div>

                                {!pickup && (
                                    <>
                                        <label className="mac-field">
                                            <span className="mac-label">Empresa de transporte</span>
                                            <input
                                                type="text"
                                                maxLength={100}
                                                value={data.courier_name}
                                                onChange={(e) => setData('courier_name', e.target.value)}
                                                placeholder="Ej. Entrega Kimora / Olva / Shalom"
                                                className="mac-input"
                                            />
                                        </label>

                                        <label className="mac-field">
                                            <span className="mac-label">Código de seguimiento (tracking)</span>
                                            <input
                                                type="text"
                                                maxLength={100}
                                                value={data.tracking_number}
                                                onChange={(e) => setData('tracking_number', e.target.value)}
                                                placeholder="Número de guía o seguimiento"
                                                className="mac-input"
                                            />
                                        </label>
                                    </>
                                )}

                                <label className="mac-field">
                                    <span className="mac-label">
                                        Constancia de recepción o retiro {data.estado === 'completado' ? '*' : ''}
                                    </span>
                                    <input
                                        type="text"
                                        required={data.estado === 'completado'}
                                        maxLength={255}
                                        value={data.fulfillment_reference}
                                        onChange={(e) => setData('fulfillment_reference', e.target.value)}
                                        placeholder="Guía firmada, DNI receptor o acta de entrega"
                                        className="mac-input"
                                    />
                                </label>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="mac-btn mac-btn--primary"
                                    style={{ width: '100%', height: 37, marginTop: 4 }}
                                >
                                    <Save size={15} />
                                    <span>{processing ? 'Guardando cambios…' : 'Actualizar estado'}</span>
                                </button>
                            </form>
                        </section>

                        {/* Customer Card */}
                        <section className="mac-card">
                            <div className="mac-card-head" style={{ marginBottom: 12 }}>
                                <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <User size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                    Datos del comprador
                                </h2>
                                {pedido.usuario?.id && (
                                    <Link
                                        href={`/admin/clientes/${pedido.usuario.id}`}
                                        className="mac-btn mac-btn--ghost"
                                        style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                                    >
                                        <span>Ficha</span>
                                        <ExternalLink size={12} />
                                    </Link>
                                )}
                            </div>

                            {pedido.usuario ? (
                                <div className="mac-stat-list">
                                    <div className="mac-stat-row">
                                        <span className="mac-stat-row-label">Cliente</span>
                                        <span className="mac-stat-row-val">
                                            {pedido.usuario.nombres} {pedido.usuario.apellidos}
                                        </span>
                                    </div>
                                    <div className="mac-stat-row">
                                        <span className="mac-stat-row-label">Correo</span>
                                        <span className="mac-stat-row-val" style={{ fontWeight: 500 }}>
                                            {pedido.usuario.email}
                                        </span>
                                    </div>
                                    <div className="mac-stat-row">
                                        <span className="mac-stat-row-label">Teléfono</span>
                                        <span className="mac-stat-row-val" style={{ fontWeight: 500 }}>
                                            {pedido.usuario.telefono || 'No registrado'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="mac-kv">
                                    <span className="mac-kv-label">Modalidad de cuenta</span>
                                    <span className="mac-kv-value">
                                        Compra realizada como invitado
                                        {pedido.documento_cliente ? ` · Doc: ${pedido.documento_cliente}` : ''}
                                    </span>
                                </div>
                            )}
                        </section>

                        {/* Payment & Niubiz Card */}
                        <section className="mac-card">
                            <div className="mac-card-head" style={{ marginBottom: 12 }}>
                                <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <CreditCard size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                    Transacción y pago
                                </h2>
                            </div>

                            <div className="mac-stat-list" style={{ marginBottom: 14 }}>
                                <div className="mac-stat-row">
                                    <span className="mac-stat-row-label">Pasarela / Método</span>
                                    <span className="mac-stat-row-val" style={{ textTransform: 'capitalize' }}>
                                        {pedido.pago?.metodo || 'No registrado'}
                                    </span>
                                </div>
                                <div className="mac-stat-row">
                                    <span className="mac-stat-row-label">Estado del cobro</span>
                                    <span
                                        className={`mac-status mac-status--${
                                            pedido.pago?.estado === 'completado'
                                                ? 'ok'
                                                : pedido.pago?.estado === 'pendiente'
                                                  ? 'warn'
                                                  : 'neutral'
                                        }`}
                                    >
                                        <span className="mac-dot" />
                                        {pedido.pago?.estado || 'Sin cobro'}
                                    </span>
                                </div>
                            </div>

                            {pedido.pago?.metodo === 'culqi' && ['completado', 'reembolso_parcial'].includes(pedido.pago?.estado) && pedido.estado !== 'cancelado' && refundRemaining > 0 ? (
                                <form onSubmit={(event) => {
                                    event.preventDefault();
                                    culqiRefund.post(`/admin/pedidos/${pedido.id}/reembolsar`, { preserveScroll: true });
                                }} style={{ display: 'grid', gap: 10 }}>
                                    <strong style={{ fontSize: 13 }}>Devolucion automatizada Culqi</strong>
                                    <label className="mac-field">
                                        <span className="mac-label">Importe (disponible S/ {fmt(refundRemaining)})</span>
                                        <input className="mac-input" type="number" inputMode="decimal" min="0.01" max={refundRemaining} step="0.01" required
                                            value={culqiRefund.data.amount} onChange={(event) => culqiRefund.setData('amount', event.target.value)} />
                                    </label>
                                    <label className="mac-field">
                                        <span className="mac-label">Motivo registrado en Culqi</span>
                                        <select className="mac-input" value={culqiRefund.data.reason} onChange={(event) => culqiRefund.setData('reason', event.target.value)}>
                                            <option value="solicitud_comprador">Solicitud del comprador</option>
                                            <option value="fraudulento">Fraudulento</option>
                                            <option value="duplicado">Duplicado</option>
                                            <option value="error_operativo">Error operativo</option>
                                        </select>
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12 }}>
                                        <input type="checkbox" required checked={culqiRefund.data.verified}
                                            onChange={(event) => culqiRefund.setData('verified', event.target.checked)} />
                                        Confirmo el importe y autorizo solicitar la devolucion a Culqi Sandbox.
                                    </label>
                                    <button type="submit" disabled={culqiRefund.processing} className="mac-btn mac-btn--danger">
                                        {culqiRefund.processing ? 'Procesando...' : 'Solicitar devolucion'}
                                    </button>
                                </form>
                            ) : pedido.pago?.metodo !== 'culqi' && pedido.pago?.estado === 'completado' && pedido.estado !== 'cancelado' ? (
                                <button
                                    type="button"
                                    className="mac-btn mac-btn--danger"
                                    style={{ width: '100%', height: 35 }}
                                    onClick={async () => {
                                        if (
                                            await confirmDialog(
                                                '¿Solicitar anulación manual del pago en Niubiz? El pedido seguirá activo hasta registrar la confirmación verificada.',
                                                {
                                                    title: 'Solicitar anulación Niubiz',
                                                    confirmText: 'Solicitar anulación',
                                                    tone: 'danger',
                                                }
                                            )
                                        ) {
                                            router.post(`/admin/pedidos/${pedido.id}/reembolsar`, {}, { preserveScroll: true });
                                        }
                                    }}
                                >
                                    <RefreshCw size={14.5} />
                                    <span>Solicitar anulación Niubiz</span>
                                </button>
                            ) : pedido.pago?.estado === 'reembolso_pendiente' ? (
                                <p style={{ margin: 0, fontSize: 12, color: 'var(--mac-warning)', fontWeight: 500 }}>
                                    Registra la evidencia verificada en la tarjeta «Devoluciones de dinero» para concluir el reembolso.
                                </p>
                            ) : (
                                <p style={{ margin: 0, fontSize: 12, color: 'var(--mac-text-tertiary)', textAlign: 'center' }}>
                                    No hay acciones de reembolso disponibles para el estado actual.
                                </p>
                            )}
                        </section>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
