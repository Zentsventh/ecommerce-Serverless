import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import {
    Shield,
    CheckCircle2,
    Lock,
    Unlock,
    KeyRound,
    Edit2,
    Trash2,
    ArrowLeft,
    Mail,
    Phone,
    CreditCard,
    Calendar,
} from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function Show({ trabajador }) {
    const confirmDialog = useConfirm();
    const { auth } = usePage().props;
    const canManage = auth?.user?.roles?.some((role) => role.nombre === 'admin');
    const isAdmin = trabajador.roles?.some((role) => role.nombre === 'admin');
    const isBloqueado = trabajador.estado === 'bloqueado';

    const handleDelete = async (id) => {
        if (await confirmDialog('¿Estás seguro de eliminar este trabajador? (Mover a la papelera)')) {
            router.delete(`/admin/trabajadores/${id}`, { preserveScroll: true });
        }
    };

    const toggleBloqueo = (id) => {
        router.post(`/admin/trabajadores/${id}/bloquear`, {}, { preserveScroll: true });
    };

    const resetPassword = async (id) => {
        if (await confirmDialog('¿Restablecer la contraseña? Se generará una clave temporal nueva.')) {
            router.post(`/admin/trabajadores/${id}/reset-password`, {}, { preserveScroll: true });
        }
    };

    const roles = trabajador.roles || [];
    const permisos = Array.from(
        new Map(roles.flatMap((r) => r.permisos || []).map((p) => [p.id, p])).values()
    );
    const initials = `${(trabajador.nombres || 'T').charAt(0)}${(trabajador.apellidos || '').charAt(0)}`.toUpperCase();

    return (
        <AdminLayout title="Ficha del trabajador" section="Administración">
            <Head title={`${trabajador.nombres} ${trabajador.apellidos} · KIMORA`} />

            <div className="mac-products">
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Ficha del trabajador</h1>
                        <p>Detalle de identidad laboral, roles asignados y permisos efectivos en el sistema.</p>
                    </div>

                    <div className="mac-header-actions">
                        {canManage && (
                            <>
                                <Link href={`/admin/trabajadores/${trabajador.id}/edit`} className="mac-btn mac-btn--primary">
                                    <Edit2 size={14} />
                                    Editar
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => toggleBloqueo(trabajador.id)}
                                    className="mac-btn mac-btn--secondary"
                                >
                                    {isBloqueado ? <Unlock size={14} /> : <Lock size={14} />}
                                    {isBloqueado ? 'Desbloquear' : 'Bloquear'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => resetPassword(trabajador.id)}
                                    className="mac-btn mac-btn--secondary"
                                >
                                    <KeyRound size={14} />
                                    Restablecer clave
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(trabajador.id)}
                                    className="mac-btn mac-btn--danger"
                                >
                                    <Trash2 size={14} />
                                    Eliminar
                                </button>
                            </>
                        )}
                        <Link href="/admin/trabajadores" className="mac-btn mac-btn--secondary">
                            <ArrowLeft size={14} />
                            Volver
                        </Link>
                    </div>
                </header>

                <div className="mac-bento-main" style={{ gridTemplateColumns: '320px minmax(0, 1fr)' }}>
                    <aside className="mac-card" style={{ padding: 22 }}>
                        <div style={{ textAlign: 'center', paddingBottom: 18, borderBottom: '1px solid var(--mac-divider)' }}>
                            <div
                                style={{
                                    width: 64,
                                    height: 64,
                                    borderRadius: 16,
                                    background: 'var(--mac-accent)',
                                    color: '#ffffff',
                                    display: 'grid',
                                    placeItems: 'center',
                                    fontSize: 22,
                                    fontWeight: 700,
                                    margin: '0 auto 12px',
                                    boxShadow: 'var(--mac-shadow-sm)',
                                }}
                            >
                                {initials}
                            </div>
                            <h2 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 680, color: 'var(--mac-text-primary)' }}>
                                {trabajador.nombres} {trabajador.apellidos}
                            </h2>
                            <span className={`mac-badge ${isBloqueado ? 'mac-badge--danger' : 'mac-badge--success'}`}>
                                <span className={`mac-dot ${isBloqueado ? 'mac-dot--red' : 'mac-dot--green'}`} />
                                {isBloqueado ? 'Bloqueado' : 'Activo'}
                            </span>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 13, paddingTop: 16, fontSize: 13 }}>
                            <div>
                                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginBottom: 4 }}>
                                    Código de trabajador
                                </span>
                                <span className="mac-sku-chip">TRB-{String(trabajador.id).padStart(5, '0')}</span>
                            </div>

                            <div>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginBottom: 3 }}>
                                    <Mail size={12} /> Correo corporativo
                                </span>
                                <strong style={{ fontWeight: 560, wordBreak: 'break-word' }}>{trabajador.email}</strong>
                            </div>

                            <div>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginBottom: 3 }}>
                                    <CreditCard size={12} /> Documento (DNI)
                                </span>
                                <strong style={{ fontWeight: 560, fontVariantNumeric: 'tabular-nums' }}>{trabajador.dni || '—'}</strong>
                            </div>

                            <div>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginBottom: 3 }}>
                                    <Phone size={12} /> Teléfono
                                </span>
                                <strong style={{ fontWeight: 560 }}>{trabajador.telefono || '—'}</strong>
                            </div>

                            <div>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginBottom: 3 }}>
                                    <Calendar size={12} /> Fecha de alta
                                </span>
                                <strong style={{ fontWeight: 560 }}>
                                    {trabajador.created_at
                                        ? new Date(trabajador.created_at).toLocaleDateString('es-PE')
                                        : '—'}
                                </strong>
                            </div>
                        </div>
                    </aside>

                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 14 }}>
                            <div>
                                <h2 className="mac-card-title">Área del organigrama y rol asignado</h2>
                                <p className="mac-card-subtitle">Funciones administrativas y operativas vinculadas a esta cuenta.</p>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10, marginBottom: 20 }}>
                            {roles.length > 0 ? (
                                roles.map((r) => (
                                    <div
                                        key={r.id}
                                        style={{
                                            padding: '13px 15px',
                                            borderRadius: 10,
                                            border: '1px solid var(--mac-accent)',
                                            background: 'var(--mac-accent-soft)',
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 7,
                                                color: 'var(--mac-accent)',
                                                fontWeight: 650,
                                                fontSize: 13.5,
                                                marginBottom: 4,
                                            }}
                                        >
                                            <Shield size={15} />
                                            {ROLE_LABELS[r.nombre] || r.nombre}
                                        </div>
                                        <div style={{ fontSize: 12, color: 'var(--mac-text-secondary)', lineHeight: 1.45 }}>
                                            {r.descripcion || 'Área operativa del sistema'}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <p style={{ margin: 0, fontSize: 13, color: 'var(--mac-text-tertiary)' }}>
                                    Este trabajador no tiene un rol asignado.
                                </p>
                            )}
                        </div>

                        {isAdmin && (
                            <div
                                style={{
                                    padding: '10px 13px',
                                    borderRadius: 9,
                                    background: 'var(--mac-accent-soft)',
                                    color: 'var(--mac-accent)',
                                    fontSize: 12.5,
                                    fontWeight: 550,
                                    marginBottom: 16,
                                }}
                            >
                                El responsable empresarial tiene acceso total, incluidos los permisos nuevos.
                            </div>
                        )}

                        <div style={{ borderTop: '1px solid var(--mac-divider)', paddingTop: 16 }}>
                            <h3 style={{ margin: '0 0 12px', fontSize: 13.5, fontWeight: 650, color: 'var(--mac-text-primary)' }}>
                                Permisos habilitados ({permisos.length})
                            </h3>

                            {permisos.length > 0 ? (
                                <div className="mac-perm-grid">
                                    {permisos.map((p) => (
                                        <div
                                            key={p.id}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'flex-start',
                                                gap: 9,
                                                padding: '10px 12px',
                                                borderRadius: 9,
                                                border: '1px solid var(--mac-border)',
                                                background: 'var(--mac-surface-elevated)',
                                            }}
                                        >
                                            <CheckCircle2 size={15} style={{ color: 'var(--mac-accent)', flexShrink: 0, marginTop: 1 }} />
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--mac-text-primary)' }}>
                                                    {p.descripcion || p.nombre}
                                                </div>
                                                <div style={{ fontSize: 11, fontFamily: 'var(--mac-mono)', color: 'var(--mac-text-tertiary)' }}>
                                                    {p.nombre}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--mac-text-tertiary)' }}>
                                    Sin permisos específicos asignados.
                                </p>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </AdminLayout>
    );
}
