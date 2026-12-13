import React, { useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import useDocumentLookup, { fullLastName } from '../../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../../Components/DocumentSearchButton';
import { ArrowLeft, Shield, Check, Save, Lock, Eye, EyeOff } from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function Edit({ trabajador, roles = [] }) {
    const { auth } = usePage().props;
    const canManageRoles = auth?.user?.roles?.some((role) => role.nombre === 'admin');
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, put, processing, errors } = useForm({
        nombres: trabajador.nombres || '',
        apellidos: trabajador.apellidos || '',
        email: trabajador.email || '',
        password: '',
        roles: trabajador.roles ? trabajador.roles.map((r) => r.id) : [],
        dni: trabajador.dni || '',
        telefono: trabajador.telefono || '',
    });

    const lookup = useDocumentLookup({
        tipo: 'DNI',
        numero: data.dni,
        onFound: ({ data: found }) =>
            setData((prev) => ({
                ...prev,
                nombres: found.nombres || prev.nombres,
                apellidos: fullLastName(found) || prev.apellidos,
            })),
    });
    const { loading: lookupLoading, status: lookupStatus } = lookup;

    const toggleRole = (roleId) => {
        if (!canManageRoles) return;
        const currentRoles = data.roles || [];
        if (currentRoles.includes(roleId)) {
            setData('roles', currentRoles.filter((id) => id !== roleId));
        } else {
            setData('roles', [...currentRoles, roleId]);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        put(`/admin/trabajadores/${trabajador.id}`);
    };

    return (
        <AdminLayout title="Editar trabajador" section="Administración">
            <Head title={`Editar ${trabajador.nombres} · KIMORA`} />

            <div className="mac-products" style={{ maxWidth: 960 }}>
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Editar trabajador</h1>
                        <p>
                            Actualizando datos y accesos de{' '}
                            <strong style={{ color: 'var(--mac-text-primary)' }}>
                                {trabajador.nombres} {trabajador.apellidos}
                            </strong>
                            .
                        </p>
                    </div>

                    <div className="mac-header-actions">
                        <Link href="/admin/trabajadores" className="mac-btn mac-btn--secondary">
                            <ArrowLeft size={15} />
                            Volver a trabajadores
                        </Link>
                    </div>
                </header>

                <form onSubmit={submit} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 16 }}>
                            <div>
                                <h2 className="mac-card-title">Identidad y contacto</h2>
                                <p className="mac-card-subtitle">Datos personales y documento de identificación.</p>
                            </div>
                            <span className="mac-sku-chip">TRB-{String(trabajador.id).padStart(5, '0')}</span>
                        </div>

                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-dni">DNI (8 dígitos)</label>
                                <input
                                    id="edit-dni"
                                    type="text"
                                    className="mac-input"
                                    value={data.dni}
                                    onChange={(e) => setData('dni', e.target.value.replace(/\D/g, '').slice(0, 8))}
                                    inputMode="numeric"
                                    maxLength={8}
                                    placeholder="Documento de identidad"
                                />
                                <DocumentSearchButton lookup={lookup} />
                                {lookupLoading && (
                                    <span className="mac-field-hint" style={{ color: 'var(--mac-accent)' }}>
                                        Consultando datos del DNI…
                                    </span>
                                )}
                                {lookupStatus && !lookupLoading && (
                                    <span
                                        className="mac-field-hint"
                                        style={{
                                            color: lookupStatus.type === 'success' ? 'var(--mac-success)' : 'var(--mac-text-tertiary)',
                                        }}
                                    >
                                        {lookupStatus.text}
                                    </span>
                                )}
                                {errors.dni && <span className="mac-field-error">{errors.dni}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-telefono">Teléfono de contacto</label>
                                <input
                                    id="edit-telefono"
                                    type="text"
                                    className="mac-input"
                                    value={data.telefono}
                                    onChange={(e) => setData('telefono', e.target.value)}
                                    placeholder="+51 999 999 999"
                                />
                                {errors.telefono && <span className="mac-field-error">{errors.telefono}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-nombres">
                                    Nombres <span>*</span>
                                </label>
                                <input
                                    id="edit-nombres"
                                    type="text"
                                    className="mac-input"
                                    value={data.nombres}
                                    onChange={(e) => setData('nombres', e.target.value)}
                                    required
                                    autoComplete="off"
                                />
                                {errors.nombres && <span className="mac-field-error">{errors.nombres}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-apellidos">
                                    Apellidos <span>*</span>
                                </label>
                                <input
                                    id="edit-apellidos"
                                    type="text"
                                    className="mac-input"
                                    value={data.apellidos}
                                    onChange={(e) => setData('apellidos', e.target.value)}
                                    required
                                    autoComplete="off"
                                />
                                {errors.apellidos && <span className="mac-field-error">{errors.apellidos}</span>}
                            </div>
                        </div>
                    </section>

                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 16 }}>
                            <div>
                                <h2 className="mac-card-title">Credenciales de acceso</h2>
                                <p className="mac-card-subtitle">Deja la contraseña en blanco si deseas conservar la clave actual.</p>
                            </div>
                        </div>

                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-email">
                                    Correo electrónico <span>*</span>
                                </label>
                                <input
                                    id="edit-email"
                                    type="email"
                                    className="mac-input"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    required
                                    autoComplete="off"
                                />
                                {errors.email && <span className="mac-field-error">{errors.email}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="edit-password">Nueva contraseña (opcional)</label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        id="edit-password"
                                        type={showPassword ? 'text' : 'password'}
                                        minLength={12}
                                        className="mac-input"
                                        style={{ paddingRight: 38 }}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        autoComplete="new-password"
                                        placeholder="En blanco para conservar la actual"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                        style={{
                                            position: 'absolute',
                                            right: 8,
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            border: 0,
                                            background: 'transparent',
                                            color: 'var(--mac-text-tertiary)',
                                            cursor: 'pointer',
                                            display: 'grid',
                                            placeItems: 'center',
                                            padding: 4,
                                        }}
                                    >
                                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                    </button>
                                </div>
                                {errors.password && <span className="mac-field-error">{errors.password}</span>}
                            </div>
                        </div>
                    </section>

                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 16 }}>
                            <div>
                                <h2 className="mac-card-title">Roles y permisos *</h2>
                                <p className="mac-card-subtitle">
                                    {canManageRoles
                                        ? 'Activa o desactiva las funciones operativas asignadas al trabajador.'
                                        : 'Solo el responsable empresarial puede modificar la asignación de roles.'}
                                </p>
                            </div>
                            {!canManageRoles && (
                                <span className="mac-badge mac-badge--neutral">
                                    <Lock size={11} /> Solo lectura
                                </span>
                            )}
                        </div>

                        <div className="mac-perm-grid">
                            {roles.map((r) => {
                                const isSelected = data.roles.includes(r.id);
                                return (
                                    <div
                                        key={r.id}
                                        role={canManageRoles ? 'checkbox' : undefined}
                                        aria-checked={canManageRoles ? isSelected : undefined}
                                        tabIndex={canManageRoles ? 0 : undefined}
                                        onKeyDown={(e) => {
                                            if (canManageRoles && (e.key === ' ' || e.key === 'Enter')) {
                                                e.preventDefault();
                                                toggleRole(r.id);
                                            }
                                        }}
                                        onClick={() => toggleRole(r.id)}
                                        className={`mac-perm-card ${isSelected ? 'is-checked' : ''}`}
                                        style={{ cursor: canManageRoles ? 'pointer' : 'default', opacity: canManageRoles ? 1 : 0.78 }}
                                    >
                                        <span className="mac-perm-box">
                                            {isSelected && <Check size={12} strokeWidth={3} />}
                                        </span>
                                        <div style={{ minWidth: 0 }}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 6,
                                                    fontSize: 13.5,
                                                    fontWeight: 620,
                                                    color: isSelected ? 'var(--mac-accent)' : 'var(--mac-text-primary)',
                                                    marginBottom: 3,
                                                }}
                                            >
                                                <Shield size={13} />
                                                {ROLE_LABELS[r.nombre] || r.nombre}
                                            </div>
                                            <div style={{ fontSize: 12, color: 'var(--mac-text-secondary)', lineHeight: 1.45 }}>
                                                {r.descripcion || 'Perfil operativo del sistema'}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {errors.roles && (
                            <p className="mac-field-error" style={{ marginTop: 10 }}>
                                {errors.roles}
                            </p>
                        )}
                    </section>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                        <Link href="/admin/trabajadores" className="mac-btn mac-btn--secondary">
                            Cancelar
                        </Link>
                        <button type="submit" disabled={processing} className="mac-btn mac-btn--primary">
                            <Save size={15} />
                            {processing ? 'Actualizando...' : 'Guardar cambios'}
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
