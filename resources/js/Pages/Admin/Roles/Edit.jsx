import React from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Check, Lock, Save, Shield, UserCheck, UserPlus } from 'lucide-react';

export default function Edit({ rol, permisos = [], staff = [] }) {
    const assignmentError = usePage().props.errors?.user_id;
    const { data, setData, put, processing, errors } = useForm({
        nombre: rol.nombre,
        descripcion: rol.descripcion,
        permisos: rol.permisos ? rol.permisos.map((p) => p.id) : [],
    });

    const isCoreRole = [
        'admin',
        'administracion',
        'cajero',
        'almacen',
        'atencion_digital',
        'cliente',
    ].includes(rol.nombre);

    const togglePermiso = (permisoId) => {
        if (rol.nombre === 'admin') return;
        const currentPermisos = data.permisos || [];
        if (currentPermisos.includes(permisoId)) {
            setData('permisos', currentPermisos.filter((id) => id !== permisoId));
        } else {
            setData('permisos', [...currentPermisos, permisoId]);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        put(`/admin/roles/${rol.id}`);
    };

    return (
        <AdminLayout title="Editar rol" section="Administración">
            <Head title={`Editar rol: ${rol.nombre}`} />

            <div className="mac-products" style={{ maxWidth: 960 }}>
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Editar rol</h1>
                        <p>
                            Configurando privilegios para{' '}
                            <strong style={{ color: 'var(--mac-text-primary)' }}>{rol.nombre}</strong>.
                        </p>
                    </div>

                    <div className="mac-header-actions">
                        <Link href="/admin/roles" className="mac-btn mac-btn--secondary">
                            <ArrowLeft size={15} />
                            Volver a roles
                        </Link>
                    </div>
                </header>

                <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-rol-nombre">
                                    Identificador (slug) <span>*</span>
                                </label>
                                <input
                                    id="edit-rol-nombre"
                                    type="text"
                                    className="mac-input"
                                    value={data.nombre}
                                    onChange={(e) => setData('nombre', e.target.value)}
                                    required
                                    disabled={isCoreRole}
                                />
                                {isCoreRole && (
                                    <span className="mac-field-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                        <Lock size={11} /> Rol protegido del sistema (el identificador no cambia).
                                    </span>
                                )}
                                {errors.nombre && <span className="mac-field-error">{errors.nombre}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-rol-desc">
                                    Descripción <span>*</span>
                                </label>
                                <input
                                    id="edit-rol-desc"
                                    type="text"
                                    className="mac-input"
                                    value={data.descripcion}
                                    onChange={(e) => setData('descripcion', e.target.value)}
                                    required
                                />
                                {errors.descripcion && <span className="mac-field-error">{errors.descripcion}</span>}
                            </div>
                        </div>
                    </section>

                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 14 }}>
                            <div>
                                <h2 className="mac-card-title">Módulos y permisos *</h2>
                                <p className="mac-card-subtitle">
                                    {rol.nombre === 'admin'
                                        ? 'El responsable empresarial conserva acceso completo.'
                                        : 'Activa o desactiva las acciones permitidas para este rol.'}
                                </p>
                            </div>
                        </div>

                        <div className="mac-perm-grid">
                            {permisos.map((p) => {
                                const isSelected = rol.nombre === 'admin' || data.permisos.includes(p.id);
                                return (
                                    <button
                                        type="button"
                                        key={p.id}
                                        onClick={() => togglePermiso(p.id)}
                                        className={`mac-perm-card ${isSelected ? 'is-checked' : ''}`}
                                        style={{ cursor: rol.nombre === 'admin' ? 'default' : 'pointer' }}
                                    >
                                        <span className="mac-perm-box">
                                            {isSelected && <Check size={12} strokeWidth={3} />}
                                        </span>
                                        <span style={{ minWidth: 0 }}>
                                            <strong
                                                style={{
                                                    display: 'block',
                                                    fontSize: 13,
                                                    fontWeight: 620,
                                                    color: isSelected ? 'var(--mac-accent)' : 'var(--mac-text-primary)',
                                                    marginBottom: 2,
                                                }}
                                            >
                                                {p.nombre}
                                            </strong>
                                            <span style={{ display: 'block', fontSize: 12, color: 'var(--mac-text-secondary)', lineHeight: 1.4 }}>
                                                {p.descripcion}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        {errors.permisos && (
                            <p className="mac-field-error" style={{ marginTop: 10 }}>
                                {errors.permisos}
                            </p>
                        )}
                    </section>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                        <Link href="/admin/roles" className="mac-btn mac-btn--secondary">
                            Cancelar
                        </Link>
                        <button type="submit" disabled={processing} className="mac-btn mac-btn--primary">
                            <Save size={15} />
                            {processing ? 'Guardando…' : 'Guardar cambios'}
                        </button>
                    </div>
                </form>

                {rol.nombre !== 'admin' && (
                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 12 }}>
                            <div>
                                <h2 className="mac-card-title">Asignar a personal existente</h2>
                                <p className="mac-card-subtitle">
                                    Agrega o retira este rol sin modificar los demás roles del trabajador.
                                </p>
                            </div>
                        </div>

                        {assignmentError && (
                            <p role="alert" className="mac-field-error" style={{ marginBottom: 10 }}>
                                {assignmentError}
                            </p>
                        )}

                        {staff.length === 0 ? (
                            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--mac-text-tertiary)' }}>
                                No hay personal administrativo registrado.
                            </p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                {staff.map((user) => (
                                    <div
                                        key={user.id}
                                        style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            gap: 12,
                                            padding: '10px 0',
                                            borderBottom: '1px solid var(--mac-divider)',
                                        }}
                                    >
                                        <div style={{ minWidth: 0 }}>
                                            <strong style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>
                                                {user.nombres} {user.apellidos}
                                            </strong>
                                            <span style={{ fontSize: 12, color: 'var(--mac-text-tertiary)' }}>
                                                {user.email}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            className={`mac-btn mac-btn--sm ${
                                                user.assigned ? 'mac-btn--secondary' : 'mac-btn--primary'
                                            }`}
                                            onClick={() =>
                                                router.post(
                                                    `/admin/roles/${rol.id}/asignaciones`,
                                                    { user_id: user.id, assigned: !user.assigned },
                                                    { preserveScroll: true }
                                                )
                                            }
                                        >
                                            {user.assigned ? (
                                                <>
                                                    <UserCheck size={13} /> Retirar rol
                                                </>
                                            ) : (
                                                <>
                                                    <UserPlus size={13} /> Asignar rol
                                                </>
                                            )}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        </AdminLayout>
    );
}
