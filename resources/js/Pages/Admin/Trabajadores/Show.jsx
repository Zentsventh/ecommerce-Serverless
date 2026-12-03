import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { Shield, CheckCircle2, Lock, Unlock, KeyRound, Edit2, Trash2, ArrowLeft, Mail, Phone, CreditCard, Calendar } from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function Show({ trabajador }) {
    const confirmDialog = useConfirm();
    const { flash, errors, auth } = usePage().props;
    const canManage = auth?.user?.roles?.some(role => role.nombre === 'admin');
    const isAdmin = trabajador.roles?.some(role => role.nombre === 'admin');

    const handleDelete = async (id) => {
        if (await confirmDialog('¿Estás seguro de eliminar este trabajador? (Mover a la papelera)')) {
            router.delete(`/admin/trabajadores/${id}`, { preserveScroll: true });
        }
    };

    const toggleBloqueo = async (id) => {
        router.post(`/admin/trabajadores/${id}/bloquear`, {}, { preserveScroll: true });
    };

    const resetPassword = async (id) => {
        if (await confirmDialog('¿Restablecer la contraseña? Se generará una clave temporal nueva.')) {
            router.post(`/admin/trabajadores/${id}/reset-password`, {}, { preserveScroll: true });
        }
    };

    const roles = trabajador.roles || [];
    const permisos = Array.from(
        new Map(
            roles.flatMap(r => r.permisos || []).map(p => [p.id, p])
        ).values()
    );

    return (
        <AdminLayout logoUrl={null}>
            <Head title={`Trabajador: ${trabajador.nombres} ${trabajador.apellidos}`} />

            <div style={{ fontFamily: "'Inter', sans-serif", padding: '24px 32px', maxWidth: '1200px', margin: '0 auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                    <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#1E293B', margin: 0 }}>Ficha del Trabajador</h1>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        {canManage && <>
                        <Link href={`/admin/trabajadores/${trabajador.id}/edit`} style={{ background: '#F0F9FF', color: '#004797', border: '1px solid #BAE6FD', textDecoration: 'none', padding: '10px 16px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Edit2 size={16} /> Editar
                        </Link>
                        <button onClick={() => toggleBloqueo(trabajador.id)} style={{ background: '#F8FAFC', color: '#475569', border: '1px solid #E2E8F0', cursor: 'pointer', padding: '10px 16px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            {trabajador.estado === 'bloqueado' ? <Unlock size={16} /> : <Lock size={16} />}
                            {trabajador.estado === 'bloqueado' ? 'Desbloquear' : 'Bloquear'}
                        </button>
                        <button onClick={() => resetPassword(trabajador.id)} style={{ background: '#F8FAFC', color: '#475569', border: '1px solid #E2E8F0', cursor: 'pointer', padding: '10px 16px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <KeyRound size={16} /> Restablecer clave
                        </button>
                        <button onClick={() => handleDelete(trabajador.id)} style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', cursor: 'pointer', padding: '10px 16px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <Trash2 size={16} /> Eliminar
                        </button>
                        </>}
                        <Link href="/admin/trabajadores" style={{ color: '#475569', background: '#ffffff', textDecoration: 'none', padding: '10px 16px', border: '1px solid #E2E8F0', borderRadius: '10px', fontWeight: 600, fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <ArrowLeft size={16} /> Volver
                        </Link>
                    </div>
                </div>

                {flash?.success && (
                    <div style={{ background: '#F0FDF4', color: '#16A34A', padding: '14px 18px', borderRadius: '12px', marginBottom: '20px', fontWeight: 600, border: '1px solid #BBF7D0' }}>
                        {flash.success}
                    </div>
                )}

                {(flash?.error || errors?.error) && (
                    <div style={{ background: '#FEF2F2', color: '#DC2626', padding: '14px 18px', borderRadius: '12px', marginBottom: '20px', fontWeight: 600, border: '1px solid #FECACA' }}>
                        {flash?.error || errors?.error}
                    </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: '24px', alignItems: 'start' }}>
                    {/* Ficha de Identidad Laboral */}
                    <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px -2px rgba(0,0,0,0.03)' }}>
                        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                            <div style={{ width: '76px', height: '76px', borderRadius: '50%', background: 'linear-gradient(135deg, #004797, #1e3a8a)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', fontWeight: 800, margin: '0 auto 12px auto' }}>
                                {(trabajador.nombres || 'T').charAt(0)}{(trabajador.apellidos || '').charAt(0)}
                            </div>
                            <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#1E293B', margin: '0 0 6px 0' }}>
                                {trabajador.nombres} {trabajador.apellidos}
                            </h2>
                            <span style={{
                                background: trabajador.estado === 'bloqueado' ? '#FEF2F2' : '#F0FDF4',
                                color: trabajador.estado === 'bloqueado' ? '#DC2626' : '#16A34A',
                                border: `1px solid ${trabajador.estado === 'bloqueado' ? '#FECACA' : '#BBF7D0'}`,
                                padding: '4px 12px', borderRadius: '12px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase'
                            }}>
                                {trabajador.estado === 'bloqueado' ? 'Bloqueado' : 'Activo'}
                            </span>
                        </div>

                        <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
                            <div>
                                <div style={{ color: '#64748B', fontWeight: 600, marginBottom: '4px' }}>Código de Trabajador</div>
                                <span style={{ color: '#004797', fontFamily: 'monospace', fontWeight: 700, fontSize: '14px', background: '#F0F9FF', padding: '3px 8px', borderRadius: '6px', border: '1px solid #BAE6FD' }}>
                                    TRB-{String(trabajador.id).padStart(5, '0')}
                                </span>
                            </div>
                            <div>
                                <div style={{ color: '#64748B', fontWeight: 600, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}><Mail size={14} /> Correo Corporativo</div>
                                <div style={{ color: '#1E293B', fontWeight: 600 }}>{trabajador.email}</div>
                            </div>
                            <div>
                                <div style={{ color: '#64748B', fontWeight: 600, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}><CreditCard size={14} /> Documento (DNI)</div>
                                <div style={{ color: '#1E293B', fontWeight: 600 }}>{trabajador.dni || '—'}</div>
                            </div>
                            <div>
                                <div style={{ color: '#64748B', fontWeight: 600, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}><Phone size={14} /> Teléfono de Contacto</div>
                                <div style={{ color: '#1E293B', fontWeight: 600 }}>{trabajador.telefono || '—'}</div>
                            </div>
                            <div>
                                <div style={{ color: '#64748B', fontWeight: 600, marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}><Calendar size={14} /> Fecha de Alta</div>
                                <div style={{ color: '#1E293B', fontWeight: 600 }}>{trabajador.created_at ? new Date(trabajador.created_at).toLocaleDateString('es-PE') : '—'}</div>
                            </div>
                        </div>
                    </div>

                    {/* Área del Organigrama y Permisos Operativos */}
                    <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px -2px rgba(0,0,0,0.03)' }}>
                        <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#1E293B', margin: '0 0 16px 0', paddingBottom: '12px', borderBottom: '1px solid #E2E8F0' }}>
                            Área del Organigrama y Rol Asignado
                        </h2>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
                            {roles.length > 0 ? roles.map(r => (
                                <div key={r.id} style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '12px', padding: '14px 18px', flex: '1 1 260px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#004797', fontWeight: 800, fontSize: '15px', marginBottom: '4px' }}>
                                        <Shield size={18} /> {ROLE_LABELS[r.nombre] || r.nombre}
                                    </div>
                                    <div style={{ color: '#475569', fontSize: '13px' }}>
                                        {r.descripcion || 'Área operativa del sistema'}
                                    </div>
                                </div>
                            )) : (
                                <div style={{ color: '#64748B', fontSize: '14px' }}>Este trabajador no tiene un rol asignado.</div>
                            )}
                        </div>

                        {isAdmin && <p>El responsable empresarial tiene acceso total, incluidos los permisos nuevos.</p>}
                        <h3 style={{ fontSize: '15px', fontWeight: 800, color: '#1E293B', margin: '0 0 14px 0' }}>
                            Permisos habilitados ({permisos.length})
                        </h3>
                        {permisos.length > 0 ? (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '10px' }}>
                                {permisos.map(p => (
                                    <div key={p.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                                        <CheckCircle2 size={16} color="#004797" style={{ flexShrink: 0, marginTop: '2px' }} />
                                        <div>
                                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>{p.descripcion || p.nombre}</div>
                                            <div style={{ fontSize: '11px', color: '#64748B', fontFamily: 'monospace' }}>{p.nombre}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p style={{ color: '#64748B', fontSize: '13px', margin: 0 }}>Sin permisos específicos asignados.</p>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
