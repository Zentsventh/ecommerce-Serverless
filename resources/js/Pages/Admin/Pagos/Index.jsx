import { Head, Link } from '@inertiajs/react';
import { CreditCard, RotateCcw, ShieldAlert, CircleCheck, CircleX, Clock3, Download, Hourglass } from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';

const money = (value) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);
const labels = {
    prepared: 'Preparado', authorizing: 'Autorizando', requires_action: 'Requiere 3DS', approved: 'Aprobado',
    applied: 'Aplicado', declined: 'Rechazado', expired: 'Vencido', needs_review: 'En revision',
};

function SummaryCard({ icon: Icon, label, value, note }) {
    return <article className="mac-card" style={{ padding: 18, minHeight: 118 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: '#62748a', fontSize: 12 }}><Icon size={16} />{label}</div>
        <strong style={{ display: 'block', marginTop: 12, color: '#102746', fontSize: 22 }}>{value}</strong>
        {note && <small style={{ color: '#718197' }}>{note}</small>}
    </article>;
}

export default function Index({ transactions, filters = {}, summary, culqi, webhookUrl, lastReconciliationAt, lastSanitizedError }) {
    return <AdminLayout title="Pagos" section="Ventas">
        <Head title="Pagos y conciliacion" />
        <main style={{ display: 'grid', gap: 18, padding: 22 }}>
            <header>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><CreditCard color="#004797" /><h1 style={{ margin: 0, fontSize: 23 }}>Pagos y conciliacion</h1></div>
                <p style={{ color: '#64748b', margin: '7px 0 0' }}>Estado registrado en KIMORA. Las comisiones del proveedor no se estiman.</p>
                <a className="mac-btn" href={`/admin/pagos/exportar${window.location.search}`} style={{ display: 'inline-flex', gap: 8, alignItems: 'center', marginTop: 10 }}><Download size={15} /> Exportar CSV</a>
            </header>

            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12 }}>
                <SummaryCard icon={CircleCheck} label="Pagos aplicados" value={summary.paid_count} />
                <SummaryCard icon={Hourglass} label="Pagos pendientes" value={summary.pending_count} />
                <SummaryCard icon={ShieldAlert} label="En revision" value={summary.review_count} />
                <SummaryCard icon={CircleX} label="Rechazados" value={summary.declined_count} />
                <SummaryCard icon={Clock3} label="Vencidos" value={summary.expired_count} />
                <SummaryCard icon={CircleCheck} label="Tasa de aprobacion" value={summary.approval_rate === null ? '—' : `${summary.approval_rate}%`} />
                <SummaryCard icon={CreditCard} label="Importe bruto aplicado" value={money(summary.gross_amount)} />
                <SummaryCard icon={RotateCcw} label="Devoluciones confirmadas" value={money(summary.refund_amount)} note={`${summary.refund_count} operaciones`} />
                <SummaryCard icon={CreditCard} label="Neto antes de comisiones" value={money(summary.net_before_fees)} note="Comision real: no disponible en esta integracion" />
            </section>

            <section className="mac-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                    <div>
                        <h2 style={{ margin: 0, fontSize: 15 }}>Culqi Sandbox</h2>
                        <p style={{ margin: '6px 0', color: '#64748b', fontSize: 12 }}>
                            Integracion: {culqi.enabled ? 'habilitada' : 'pendiente de llaves Sandbox'} · Tarjeta: {culqi.methods.card ? 'activa' : 'inactiva'}
                        </p>
                    </div>
                    <code style={{ overflowWrap: 'anywhere', color: '#38516c', fontSize: 11 }}>{webhookUrl}</code>
                </div>
                <p style={{ margin: '8px 0 0', color: '#64748b', fontSize: 12 }}>
                    Yape, PagoEfectivo, billeteras y Cuotéalo permanecen deshabilitados hasta implementar y validar sus flujos asincronos.
                </p>
                <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 12 }}>
                    Ultima actividad de conciliacion: {lastReconciliationAt || 'sin operaciones'}{lastSanitizedError ? ` · Ultimo codigo de error: ${lastSanitizedError}` : ''}
                </p>
            </section>

            <form method="get" action="/admin/pagos" className="mac-card" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
                <label className="mac-field"><span className="mac-label">Desde</span><input className="mac-input" type="date" name="from" defaultValue={filters.from || ''} /></label>
                <label className="mac-field"><span className="mac-label">Hasta</span><input className="mac-input" type="date" name="to" defaultValue={filters.to || ''} /></label>
                <label className="mac-field"><span className="mac-label">Proveedor</span><select className="mac-input" name="provider" defaultValue={filters.provider || ''}><option value="">Todos</option><option value="culqi">Culqi</option><option value="niubiz">Niubiz (histórico)</option></select></label>
                <label className="mac-field"><span className="mac-label">Medio</span><select className="mac-input" name="method" defaultValue={filters.method || ''}><option value="">Todos</option><option value="card">Tarjeta</option><option value="yape">Yape</option><option value="pagoefectivo">PagoEfectivo</option><option value="mobile_wallet">Billetera</option><option value="cuotealo">Cuotéalo</option></select></label>
                <label className="mac-field"><span className="mac-label">Entorno</span><select className="mac-input" name="environment" defaultValue={filters.environment || ''}><option value="">Todos</option><option value="test">Sandbox</option><option value="live">Produccion</option><option value="unknown">Sin clasificar</option></select></label>
                <label className="mac-field"><span className="mac-label">Estado</span><select className="mac-input" name="status" defaultValue={filters.status || ''}><option value="">Todos</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
                <label className="mac-field"><span className="mac-label">Cliente / correo</span><input className="mac-input" name="customer" maxLength="120" defaultValue={filters.customer || ''} /></label>
                <label className="mac-field"><span className="mac-label">Pedido</span><input className="mac-input" name="order" maxLength="100" defaultValue={filters.order || ''} /></label>
                <label className="mac-field"><span className="mac-label">Referencia interna</span><input className="mac-input" name="reference" maxLength="120" defaultValue={filters.reference || ''} /></label>
                <label className="mac-field"><span className="mac-label">Referencia proveedor</span><input className="mac-input" name="external_reference" maxLength="128" defaultValue={filters.external_reference || ''} /></label>
                <button type="submit" className="mac-btn mac-btn--primary" style={{ alignSelf: 'end' }}>Filtrar</button>
            </form>

            <section className="mac-card" style={{ overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                    <table className="mac-table" style={{ width: '100%', minWidth: 1120 }}>
                        <thead><tr><th>Fecha</th><th>Pedido</th><th>Cliente</th><th>Proveedor / medio</th><th>Entorno</th><th>Referencia interna</th><th>Referencia proveedor</th><th>Importe</th><th>Estado</th><th>Detalle</th></tr></thead>
                        <tbody>
                            {transactions.data.length ? transactions.data.map((payment) => <tr key={payment.id}>
                                <td>{new Date(payment.created_at).toLocaleString('es-PE')}</td>
                                <td><Link href={`/admin/pedidos/${payment.order_id}`}>{payment.order_code}</Link></td>
                                <td>{[payment.customer_name, payment.customer_surname].filter(Boolean).join(' ') || payment.customer_email || 'Invitado'}</td>
                                <td>{payment.provider} · {payment.payment_method || 'No especificado'}</td>
                                <td>{payment.environment || 'Sin clasificar'}</td>
                                <td><code>{payment.purchase_number}</code></td>
                                <td><code>{payment.provider_reference || '—'}</code></td>
                                <td>{money(payment.amount)} {payment.currency || 'PEN'}</td>
                                <td><span className={`mac-status mac-status--${payment.status === 'applied' ? 'ok' : payment.status === 'needs_review' ? 'warn' : payment.status === 'declined' ? 'danger' : 'neutral'}`}><span className="mac-dot" />{labels[payment.status] || payment.status}</span></td>
                                <td><Link href={`/admin/pagos/${payment.id}`}>Ver detalle</Link></td>
                            </tr>) : <tr><td colSpan="10" style={{ padding: 28, textAlign: 'center', color: '#718197' }}>No hay operaciones que coincidan con los filtros.</td></tr>}
                        </tbody>
                    </table>
                </div>
                {transactions.links?.length > 3 && <nav aria-label="Paginacion" style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, padding: 14 }}>
                    {transactions.links.map((link, index) => <Link key={`${index}-${link.label}`} href={link.url || '#'} preserveScroll
                        aria-current={link.active ? 'page' : undefined} className="mac-btn" style={{ opacity: link.url ? 1 : .45 }}>
                        {link.label.replace('&laquo;', '‹').replace('&raquo;', '›')}
                    </Link>)}
                </nav>}
            </section>
        </main>
    </AdminLayout>;
}
