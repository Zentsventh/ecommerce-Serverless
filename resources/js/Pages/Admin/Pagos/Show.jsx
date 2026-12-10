import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CreditCard, RotateCcw, ShieldCheck, Clock3 } from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';

const statusLabels = {
    prepared: 'Preparado',
    authorizing: 'Autorizando',
    requires_action: 'Requiere autenticación 3DS',
    approved: 'Aprobado',
    applied: 'Aplicado',
    declined: 'Rechazado',
    expired: 'Vencido',
    needs_review: 'En revisión',
    pending: 'Pendiente',
    processed: 'Procesado',
    failed: 'Fallido',
    confirmed: 'Confirmado',
};

const date = (value) => value ? new Date(value).toLocaleString('es-PE') : '—';
const money = (value, currency = 'PEN') => new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: currency || 'PEN',
}).format(Number(value) || 0);

function Section({ title, icon: Icon, children }) {
    return <section className="mac-card" style={{ padding: 18 }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 9, margin: '0 0 14px', color: '#102746', fontSize: 16 }}>
            <Icon size={17} color="#004797" />{title}
        </h2>
        {children}
    </section>;
}

function DataTable({ headers, rows, empty }) {
    return rows.length ? <div style={{ overflowX: 'auto' }}>
        <table className="mac-table" style={{ width: '100%', minWidth: 700 }}>
            <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>{rows}</tbody>
        </table>
    </div> : <p style={{ margin: 0, color: '#64748b' }}>{empty}</p>;
}

export default function Show({ transaction, attempts = [], webhooks = [], refunds = [], providerTransactions = [] }) {
    const customer = [transaction.customer_name, transaction.customer_surname].filter(Boolean).join(' ') || 'Cliente invitado';
    const providerReference = transaction.provider === 'culqi' ? transaction.provider_reference : null;

    return <AdminLayout title="Detalle del pago" section="Ventas">
        <Head title={`Pago ${transaction.purchase_number}`} />
        <main style={{ display: 'grid', gap: 16, padding: 22 }}>
            <header>
                <Link href="/admin/pagos" className="mac-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <ArrowLeft size={15} /> Volver a pagos
                </Link>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
                    <CreditCard color="#004797" />
                    <h1 style={{ margin: 0, color: '#102746', fontSize: 23 }}>Detalle de conciliación</h1>
                </div>
                <p style={{ margin: '7px 0 0', color: '#64748b' }}>
                    Pedido <Link href={`/admin/pedidos/${transaction.pedido_id}`}>{transaction.order_code}</Link>
                    {' · '}Intento {transaction.purchase_number}
                </p>
            </header>

            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 12 }}>
                {[
                    ['Estado del intento', statusLabels[transaction.status] || transaction.status],
                    ['Importe solicitado', money(transaction.amount, transaction.currency)],
                    ['Proveedor / método', `${transaction.provider}${transaction.payment_method ? ` · ${transaction.payment_method}` : ''}`],
                    ['Entorno', transaction.environment === 'test' ? 'Sandbox' : transaction.environment === 'live' ? 'Producción' : 'Sin clasificar'],
                ].map(([label, value]) => <article key={label} className="mac-card" style={{ padding: 16 }}>
                    <small style={{ color: '#64748b' }}>{label}</small>
                    <strong style={{ display: 'block', marginTop: 7, color: '#102746' }}>{value}</strong>
                </article>)}
            </section>

            <Section title="Pedido y cliente" icon={ShieldCheck}>
                <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12, margin: 0 }}>
                    <div><dt style={{ color: '#64748b' }}>Cliente</dt><dd style={{ margin: '4px 0 0' }}>{customer}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Correo</dt><dd style={{ margin: '4px 0 0', overflowWrap: 'anywhere' }}>{transaction.customer_email || '—'}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Estado del pedido</dt><dd style={{ margin: '4px 0 0' }}>{transaction.order_status || '—'}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Total del pedido</dt><dd style={{ margin: '4px 0 0' }}>{money(transaction.order_total, transaction.currency)}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Referencia interna</dt><dd style={{ margin: '4px 0 0' }}>{transaction.purchase_number}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Referencia Culqi</dt><dd style={{ margin: '4px 0 0' }}>{providerReference || '—'}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Creado</dt><dd style={{ margin: '4px 0 0' }}>{date(transaction.created_at)}</dd></div>
                    <div><dt style={{ color: '#64748b' }}>Aplicado</dt><dd style={{ margin: '4px 0 0' }}>{date(transaction.approved_at)}</dd></div>
                </dl>
                <p style={{ margin: '14px 0 0', color: '#64748b', fontSize: 12 }}>
                    No se muestran tokens, datos de tarjeta ni el contenido original de los webhooks.
                </p>
            </Section>

            <Section title="Intentos del pedido" icon={Clock3}>
                <DataTable
                    headers={['Fecha', 'Referencia interna', 'Proveedor', 'Referencia proveedor', 'Entorno', 'Importe', 'Estado']}
                    empty="No hay otros intentos registrados."
                    rows={attempts.map((attempt) => <tr key={attempt.id}>
                        <td>{date(attempt.created_at)}</td>
                        <td>{attempt.purchase_number}</td>
                        <td>{attempt.provider}</td>
                        <td>{attempt.provider === 'culqi' ? attempt.provider_reference || '—' : '—'}</td>
                        <td>{attempt.environment === 'test' ? 'Sandbox' : attempt.environment === 'live' ? 'Producción' : '—'}</td>
                        <td>{money(attempt.amount, attempt.currency)}</td>
                        <td>{statusLabels[attempt.status] || attempt.status}</td>
                    </tr>)}
                />
            </Section>

            <Section title="Eventos de webhook" icon={ShieldCheck}>
                <DataTable
                    headers={['Recibido', 'Proveedor', 'Evento', 'Estado', 'Intentos', 'Procesado']}
                    empty="No hay eventos de webhook asociados."
                    rows={webhooks.map((event) => <tr key={event.id}>
                        <td>{date(event.received_at || event.created_at)}</td>
                        <td>{event.provider}</td>
                        <td>{event.type}</td>
                        <td>{statusLabels[event.status] || event.status}</td>
                        <td>{event.attempt_count ?? '—'}</td>
                        <td>{date(event.processed_at)}</td>
                    </tr>)}
                />
            </Section>

            <Section title="Devoluciones" icon={RotateCcw}>
                <DataTable
                    headers={['Fecha', 'Importe', 'Estado', 'Confirmado']}
                    empty="No hay devoluciones registradas para este pedido."
                    rows={refunds.map((refund) => <tr key={refund.id}>
                        <td>{date(refund.created_at)}</td>
                        <td>{money(refund.amount, transaction.currency)}</td>
                        <td>{statusLabels[refund.status] || refund.status}</td>
                        <td>{date(refund.confirmed_at)}</td>
                    </tr>)}
                />
            </Section>

            <Section title="Registro de transacciones" icon={CreditCard}>
                <DataTable
                    headers={['Fecha', 'Proveedor', 'Importe', 'Estado']}
                    empty="No hay registros adicionales de transacción."
                    rows={providerTransactions.map((providerTransaction) => <tr key={providerTransaction.id}>
                        <td>{date(providerTransaction.created_at)}</td>
                        <td>{providerTransaction.pasarela}</td>
                        <td>{money(providerTransaction.monto, transaction.currency)}</td>
                        <td>{statusLabels[providerTransaction.estado] || providerTransaction.estado}</td>
                    </tr>)}
                />
            </Section>
        </main>
    </AdminLayout>;
}
