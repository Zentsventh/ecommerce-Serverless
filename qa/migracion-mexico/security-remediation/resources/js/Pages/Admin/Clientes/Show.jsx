import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { canAccess } from '../../../Components/Admin/navigation';
import {
    ArrowLeft,
    ExternalLink,
    Heart,
    KeyRound,
    Lock,
    MapPin,
    MessageSquare,
    Pencil,
    Plus,
    ShoppingCart,
    StickyNote,
    Trash2,
    Unlock,
    User,
} from 'lucide-react';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function Show({ cliente, totalCompras, totalPedidos }) {
    const confirmDialog = useConfirm();
    const user = usePage().props.auth?.user;
    const canEdit = canAccess(user, 'editar_usuario');

    const [notaText, setNotaText] = useState('');

    const handleDelete = async () => {
        if (
            await confirmDialog('¿Deseas mover este cliente a la papelera?', {
                title: 'Eliminar cliente',
                confirmText: 'Eliminar',
                tone: 'danger',
            })
        ) {
            router.delete(`/admin/clientes/${cliente.id}`);
        }
    };

    const toggleBloqueo = () => {
        router.post(`/admin/clientes/${cliente.id}/bloquear`, {}, { preserveScroll: true });
    };

    const resetPassword = async () => {
        if (
            await confirmDialog('Se generará una contraseña temporal nueva para este cliente.', {
                title: '¿Restablecer contraseña?',
                confirmText: 'Restablecer',
            })
        ) {
            router.post(`/admin/clientes/${cliente.id}/reset-password`, {}, { preserveScroll: true });
        }
    };

    const handleAddNota = (e) => {
        e.preventDefault();
        if (!notaText.trim()) return;
        router.post(
            `/admin/clientes/${cliente.id}/notas`,
            { nota: notaText },
            {
                preserveScroll: true,
                onSuccess: () => setNotaText(''),
            }
        );
    };

    const handleDeleteNota = async (notaId) => {
        if (
            await confirmDialog('¿Eliminar esta nota interna del expediente?', {
                title: 'Eliminar nota',
                confirmText: 'Eliminar',
                tone: 'danger',
            })
        ) {
            router.delete(`/admin/clientes/${cliente.id}/notas/${notaId}`, { preserveScroll: true });
        }
    };

    const isBlocked = cliente.estado === 'bloqueado';
    const initials = `${cliente.nombres?.charAt(0) || ''}${cliente.apellidos?.charAt(0) || ''}`.toUpperCase() || 'C';

    return (
        <AdminLayout title={`${cliente.nombres} ${cliente.apellidos}`}>
            <Head title={`Cliente · ${cliente.nombres} ${cliente.apellidos}`} />

            <div className="mac-products">
                {/* Header */}
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">
                                {cliente.nombres} {cliente.apellidos}
                            </h1>
                            <span className={`mac-status mac-status--${isBlocked ? 'danger' : 'ok'}`}>
                                <span className="mac-dot" />
                                {isBlocked ? 'Bloqueado' : 'Activo'}
                            </span>
                            <span className="mac-count-badge" style={{ fontFamily: 'var(--mac-mono)' }}>
                                CLI-{String(cliente.id).padStart(5, '0')}
                            </span>
                        </div>
                        <p className="mac-page-subtitle">
                            Expediente comercial, notas internas de atención y actividad omnicanal
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/clientes" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver</span>
                        </Link>
                        {canEdit && (
                            <>
                                <button type="button" onClick={toggleBloqueo} className="mac-btn">
                                    {isBlocked ? <Unlock size={14.5} /> : <Lock size={14.5} />}
                                    <span>{isBlocked ? 'Desbloquear' : 'Bloquear'}</span>
                                </button>
                                <button type="button" onClick={resetPassword} className="mac-btn">
                                    <KeyRound size={14.5} />
                                    <span>Nueva clave</span>
                                </button>
                                <Link href={`/admin/clientes/${cliente.id}/edit`} className="mac-btn mac-btn--primary">
                                    <Pencil size={14.5} />
                                    <span>Editar</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleDelete}
                                    className="mac-btn mac-btn--danger"
                                    title="Eliminar cliente"
                                >
                                    <Trash2 size={14.5} />
                                </button>
                            </>
                        )}
                    </div>
                </header>

                {/* Two-Column CRM Profile */}
                <div className="mac-bento-main" style={{ alignItems: 'start' }}>
                    {/* Left Column: Notes & Omnichannel Activity */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        {/* Internal CRM Notes */}
                        <section className="mac-card">
                            <div className="mac-card-head">
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <StickyNote size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Notas internas de seguimiento
                                    </h2>
                                    <p className="mac-card-subtitle">
                                        Visibles únicamente para el equipo administrativo y asesores
                                    </p>
                                </div>
                            </div>

                            {canEdit && (
                                <form onSubmit={handleAddNota} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                                    <textarea
                                        rows={3}
                                        value={notaText}
                                        onChange={(e) => setNotaText(e.target.value)}
                                        placeholder="Registrar acuerdos comerciales, llamadas o preferencias de entrega…"
                                        className="mac-textarea"
                                        required
                                    />
                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                        <button
                                            type="submit"
                                            disabled={!notaText.trim()}
                                            className="mac-btn mac-btn--primary"
                                            style={{ height: 32 }}
                                        >
                                            <Plus size={14} />
                                            <span>Guardar nota</span>
                                        </button>
                                    </div>
                                </form>
                            )}

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {cliente.notas && cliente.notas.length > 0 ? (
                                    cliente.notas.map((nota) => (
                                        <div key={nota.id} className="mac-kv" style={{ padding: '11px 13px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                                                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                                                    {nota.nota}
                                                </p>
                                                {canEdit && (
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => handleDeleteNota(nota.id)}
                                                        title="Eliminar nota"
                                                    >
                                                        <Trash2 size={13.5} />
                                                    </button>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 11, color: 'var(--mac-text-tertiary)' }}>
                                                <span>
                                                    Por: {nota.autor ? `${nota.autor.nombres} ${nota.autor.apellidos}` : 'Equipo'}
                                                </span>
                                                <span>{new Date(nota.created_at).toLocaleString('es-PE')}</span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="mac-kv" style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--mac-text-tertiary)', fontSize: 12.5 }}>
                                        Sin notas registradas para este cliente.
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Omnichannel Conversations */}
                        <section className="mac-card">
                            <div className="mac-card-head">
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <MessageSquare size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Conversaciones Omnicanal
                                    </h2>
                                    <p className="mac-card-subtitle">
                                        Historial de atención por WhatsApp, Webchat y canales digitales
                                    </p>
                                </div>
                                <Link href="/admin/inbox" className="mac-btn" style={{ height: 29, fontSize: 12 }}>
                                    <span>Abrir Inbox</span>
                                    <ExternalLink size={13} />
                                </Link>
                            </div>

                            {cliente.omnichannel_contacts &&
                            cliente.omnichannel_contacts.some((c) => c.conversations?.length > 0) ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {cliente.omnichannel_contacts.flatMap((contact) =>
                                        (contact.conversations || []).map((conv) => (
                                            <div
                                                key={conv.id}
                                                className="mac-kv"
                                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 13px' }}
                                            >
                                                <div>
                                                    <div style={{ fontSize: 13, fontWeight: 580 }}>
                                                        {conv.subject || 'Conversación de atención'}
                                                    </div>
                                                    <div style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginTop: 2 }}>
                                                        {conv.last_message_at
                                                            ? new Date(conv.last_message_at).toLocaleString('es-PE')
                                                            : 'Reciente'}{' '}
                                                        · Canal: {(conv.channel || 'web').toUpperCase()}
                                                    </div>
                                                </div>
                                                <Link href="/admin/inbox" className="mac-btn" style={{ height: 28, fontSize: 11.5 }}>
                                                    Ver hilo
                                                </Link>
                                            </div>
                                        ))
                                    )}
                                </div>
                            ) : (
                                <div className="mac-kv" style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--mac-text-tertiary)', fontSize: 12.5 }}>
                                    Sin conversaciones registradas en la bandeja omnicanal.
                                </div>
                            )}
                        </section>

                        {/* Active Cart & Wishlists if present */}
                        {(cliente.carrito?.items?.length > 0 || cliente.listas?.length > 0) && (
                            <div className="mac-bento-two">
                                <section className="mac-card">
                                    <h3 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                                        <ShoppingCart size={15} style={{ color: 'var(--mac-accent)' }} />
                                        Carrito en curso
                                    </h3>
                                    {cliente.carrito?.items?.length > 0 ? (
                                        <div className="mac-stat-list">
                                            {cliente.carrito.items.map((item) => (
                                                <div key={item.id} className="mac-stat-row">
                                                    <span className="mac-stat-row-label">
                                                        {item.producto?.nombre || 'Producto'} × {item.cantidad}
                                                    </span>
                                                    <span className="mac-stat-row-val">
                                                        S/ {fmt(item.precio * item.cantidad)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="mac-field-hint">El carrito actual está vacío.</span>
                                    )}
                                </section>

                                <section className="mac-card">
                                    <h3 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 12 }}>
                                        <Heart size={15} style={{ color: 'var(--mac-accent)' }} />
                                        Listas de deseos
                                    </h3>
                                    {cliente.listas?.length > 0 ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                            {cliente.listas.map((lista) => (
                                                <div key={lista.id} className="mac-kv">
                                                    <span className="mac-kv-label">{lista.nombre}</span>
                                                    <span style={{ fontSize: 12 }}>
                                                        {(lista.items || [])
                                                            .map((it) => it.producto?.nombre)
                                                            .filter(Boolean)
                                                            .join(', ') || 'Sin artículos'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="mac-field-hint">Sin listas guardadas.</span>
                                    )}
                                </section>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Profile Identity & Metrics */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        <section className="mac-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--mac-divider)' }}>
                                <div
                                    style={{
                                        width: 48,
                                        height: 48,
                                        borderRadius: 12,
                                        background: 'var(--mac-accent)',
                                        color: '#ffffff',
                                        display: 'grid',
                                        placeItems: 'center',
                                        fontSize: 16,
                                        fontWeight: 700,
                                        flexShrink: 0,
                                    }}
                                >
                                    {initials}
                                </div>
                                <div>
                                    <div style={{ fontSize: 15, fontWeight: 650 }}>
                                        {cliente.nombres} {cliente.apellidos}
                                    </div>
                                    <div style={{ fontSize: 12, color: 'var(--mac-text-tertiary)' }}>
                                        Registrado el {new Date(cliente.created_at).toLocaleDateString('es-PE')}
                                    </div>
                                </div>
                            </div>

                            <div className="mac-form-grid" style={{ marginBottom: 14 }}>
                                <div className="mac-kv">
                                    <span className="mac-kv-label">Pedidos</span>
                                    <span className="mac-kv-value" style={{ fontSize: 18, color: 'var(--mac-accent)' }}>
                                        {totalPedidos}
                                    </span>
                                </div>
                                <div className="mac-kv">
                                    <span className="mac-kv-label">Total comprado</span>
                                    <span className="mac-kv-value" style={{ fontSize: 18 }}>
                                        S/ {fmt(totalCompras)}
                                    </span>
                                </div>
                            </div>

                            <div className="mac-stat-list">
                                <div className="mac-stat-row">
                                    <span className="mac-stat-row-label">Correo</span>
                                    <span className="mac-stat-row-val" style={{ fontWeight: 500 }}>
                                        {cliente.email}
                                    </span>
                                </div>
                                <div className="mac-stat-row">
                                    <span className="mac-stat-row-label">Documento</span>
                                    <span className="mac-stat-row-val" style={{ fontFamily: 'var(--mac-mono)' }}>
                                        {cliente.dni || 'No registrado'}
                                    </span>
                                </div>
                                <div className="mac-stat-row">
                                    <span className="mac-stat-row-label">Teléfono</span>
                                    <span className="mac-stat-row-val" style={{ fontWeight: 500 }}>
                                        {cliente.telefono || 'No registrado'}
                                    </span>
                                </div>
                            </div>
                        </section>

                        <section className="mac-card">
                            <h3 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                                <MapPin size={15} style={{ color: 'var(--mac-accent)' }} />
                                Dirección principal
                            </h3>
                            {cliente.direccion ? (
                                <div className="mac-kv">
                                    <div style={{ fontSize: 13, fontWeight: 550 }}>{cliente.direccion}</div>
                                    <div style={{ fontSize: 12, color: 'var(--mac-text-secondary)', marginTop: 3 }}>
                                        {[cliente.distrito, cliente.provincia, cliente.departamento]
                                            .filter(Boolean)
                                            .join(', ')}
                                    </div>
                                    {cliente.referencia && (
                                        <div style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginTop: 4 }}>
                                            Ref: {cliente.referencia}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <span className="mac-field-hint">
                                    El cliente aún no ha guardado una dirección de despacho.
                                </span>
                            )}
                        </section>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
