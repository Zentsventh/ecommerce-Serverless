import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function OrderRefundPanel({ orderId, refunds = [], paymentProvider = 'niubiz' }) {
    const [selected, setSelected] = useState(null);
    const confirm = useForm({
        amount: '',
        provider_reference: '',
        evidence: '',
        verified: false,
    });

    if (!refunds || refunds.length === 0) return null;

    return (
        <section className="mac-card" style={{ marginTop: 16 }}>
            <div className="mac-card-head">
                <div>
                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <RotateCcw size={15.5} style={{ color: 'var(--mac-accent)' }} />
                        Devoluciones de dinero y conciliación
                    </h2>
                    <p className="mac-card-subtitle">
                        {paymentProvider === 'culqi' ? 'Consulta las devoluciones Culqi registradas. Las operaciones inciertas requieren conciliacion manual.' : 'Completa la devolucion de Niubiz y registra su referencia verificada.'}
                    </p>
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {refunds.map((refund) => {
                    const isPending = ['pending', 'processing', 'needs_review'].includes(refund.status);
                    const statusLabel = refund.status === 'needs_review' ? 'En revision'
                        : refund.status === 'processing' ? 'Procesando con proveedor'
                          : refund.status === 'pending' ? 'Pendiente de confirmacion' : 'Confirmada';
                    return (
                        <div
                            key={refund.id}
                            className="mac-kv"
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 12,
                                flexWrap: 'wrap',
                                padding: '11px 14px',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span className={`mac-status mac-status--${isPending ? 'warn' : 'ok'}`}>
                                    <span className="mac-dot" />
                                    {statusLabel}
                                </span>
                                <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                                    Solicitud #{refund.id} · S/ {fmt(refund.amount)}
                                </span>
                                {refund.provider_reference && (
                                    <span className="mac-tag" style={{ fontFamily: 'var(--mac-mono)' }}>
                                        Ref: {refund.provider_reference}
                                    </span>
                                )}
                            </div>

                            {isPending && paymentProvider !== 'culqi' && refund.status === 'pending' && (
                                <button
                                    type="button"
                                    className="mac-btn mac-btn--primary"
                                    style={{ height: 30, fontSize: 12 }}
                                    onClick={() => {
                                        setSelected(refund);
                                        confirm.setData({
                                            amount: refund.amount,
                                            provider_reference: '',
                                            evidence: '',
                                            verified: false,
                                        });
                                    }}
                                >
                                    <ShieldCheck size={14} />
                                    <span>Registrar devolución confirmada</span>
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {selected && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        confirm.post(`/admin/pedidos/${orderId}/reembolsos/${selected.id}/confirmar`, {
                            preserveScroll: true,
                            onSuccess: () => setSelected(null),
                        });
                    }}
                    style={{
                        marginTop: 16,
                        paddingTop: 16,
                        borderTop: '1px solid var(--mac-divider)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                    }}
                >
                    <h3 style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>
                        Confirmar solicitud #{selected.id}
                    </h3>

                    {Object.values(confirm.errors).map((error, i) => (
                        <div key={i} role="alert" className="mac-field-error" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <AlertCircle size={14} />
                            <span>{error}</span>
                        </div>
                    ))}

                    <div className="mac-form-grid">
                        <label className="mac-field">
                            <span className="mac-label">Importe exacto devuelto (S/) *</span>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                required
                                value={confirm.data.amount}
                                onChange={(e) => confirm.setData('amount', e.target.value)}
                                className="mac-input"
                            />
                        </label>

                        <label className="mac-field">
                            <span className="mac-label">Referencia de transacción Niubiz *</span>
                            <input
                                required
                                maxLength={128}
                                value={confirm.data.provider_reference}
                                onChange={(e) => confirm.setData('provider_reference', e.target.value)}
                                placeholder="Código de operación o liquidación"
                                className="mac-input"
                            />
                        </label>
                    </div>

                    <label className="mac-field">
                        <span className="mac-label">Evidencia detallada de la devolución (mín. 20 caracteres) *</span>
                        <textarea
                            rows={3}
                            required
                            minLength={20}
                            maxLength={5000}
                            value={confirm.data.evidence}
                            onChange={(e) => confirm.setData('evidence', e.target.value)}
                            placeholder="Detalla fecha, número de operación bancaria/Niubiz y comprobante verificado…"
                            className="mac-textarea"
                        />
                    </label>

                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                        <input
                            type="checkbox"
                            required
                            checked={confirm.data.verified}
                            onChange={(e) => confirm.setData('verified', e.target.checked)}
                            style={{ accentColor: 'var(--mac-accent)', width: 15, height: 15 }}
                        />
                        <span>Verifiqué el importe exacto y la referencia en el panel de Niubiz</span>
                    </label>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        <button type="button" className="mac-btn" onClick={() => setSelected(null)}>
                            Cerrar
                        </button>
                        <button type="submit" disabled={confirm.processing} className="mac-btn mac-btn--primary">
                            <CheckCircle2 size={14.5} />
                            <span>{confirm.processing ? 'Confirmando…' : 'Confirmar con evidencia'}</span>
                        </button>
                    </div>
                </form>
            )}
        </section>
    );
}
