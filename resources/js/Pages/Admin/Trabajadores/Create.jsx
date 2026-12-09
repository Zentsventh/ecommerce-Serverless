import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Shield, Check, Save, Eye, EyeOff } from 'lucide-react';
import useDocumentLookup, { fullLastName } from '../../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../../Components/DocumentSearchButton';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function Create({ roles = [] }) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        nombres: '',
        apellidos: '',
        email: '',
        password: '',
        roles: [],
        dni: '',
        telefono: '',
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
        const currentRoles = data.roles || [];
        if (currentRoles.includes(roleId)) {
            setData('roles', currentRoles.filter((id) => id !== roleId));
        } else {
            setData('roles', [...currentRoles, roleId]);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        post('/admin/trabajadores');
    };

    return (
        <AdminLayout title="Nuevo trabajador" section="Administración">
            <Head title="Nuevo trabajador · KIMORA" />

            <div className="mac-products" style={{ maxWidth: 960 }}>
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Registrar nuevo trabajador</h1>
                        <p>Registra la identidad laboral del colaborador y define sus roles operativos.</p>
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
                                <p className="mac-card-subtitle">Ingresa el DNI primero para autocompletar nombres y apellidos.</p>
                            </div>
                        </div>

                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <label className="mac-label" htmlFor="trb-dni">DNI (8 dígitos)</label>
                                <input
                                    id="trb-dni"
                                    type="text"
                                    className="mac-input"
                                    value={data.dni}
                                    onChange={(e) => setData('dni', e.target.value.replace(/\D/g, '').slice(0, 8))}
                                    inputMode="numeric"
                                    maxLength={8}
                                    placeholder="Ej. 72849102"
                                />
                                <DocumentSearchButton lookup={lookup} />
                                {lookupLoading && (
                                    <span className="mac-field-hint" style={{ color: 'var(--mac-accent)' }}>
                                        Consultando padrón de identidad…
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
                                <label className="mac-label" htmlFor="trb-telefono">Teléfono de contacto</label>
                                <input
                                    id="trb-telefono"
                                    type="text"
                                    className="mac-input"
                                    value={data.telefono}
                                    onChange={(e) => setData('telefono', e.target.value)}
                                    placeholder="+51 999 999 999"
                                />
                                {errors.telefono && <span className="mac-field-error">{errors.telefono}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="trb-nombres">
                                    Nombres <span>*</span>
                                </label>
                                <input
                                    id="trb-nombres"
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
                                <label className="mac-label" htmlFor="trb-apellidos">
                                    Apellidos <span>*</span>
                                </label>
                                <input
                                    id="trb-apellidos"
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
                                <p className="mac-card-subtitle">Correo corporativo y contraseña inicial para ingresar al panel.</p>
                            </div>
                        </div>

                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <label className="mac-label" htmlFor="trb-email">
                                    Correo electrónico <span>*</span>
                                </label>
                                <input
                                    id="trb-email"
                                    type="email"
                                    className="mac-input"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    required
                                    autoComplete="off"
                                    placeholder="colaborador@kimora.pe"
                                />
                                {errors.email && <span className="mac-field-error">{errors.email}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="trb-password">
                                    Contraseña inicial <span>*</span>
                                </label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        id="trb-password"
                                        type={showPassword ? 'text' : 'password'}
                                        minLength={12}
                                        className="mac-input"
                                        style={{ paddingRight: 38 }}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        required
                                        autoComplete="new-password"
                                        placeholder="Mínimo 12 caracteres"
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
                                <h2 className="mac-card-title">Roles y permisos operativos *</h2>
                                <p className="mac-card-subtitle">Selecciona al menos un rol para habilitar los módulos correspondientes.</p>
                            </div>
                        </div>

                        <div className="mac-perm-grid">
                            {roles.map((r) => {
                                const isSelected = data.roles.includes(r.id);
                                return (
                                    <button
                                        type="button"
                                        key={r.id}
                                        onClick={() => toggleRole(r.id)}
                                        className={`mac-perm-card ${isSelected ? 'is-checked' : ''}`}
                                    >
                                        <span className="mac-perm-box">
                                            {isSelected && <Check size={12} strokeWidth={3} />}
                                        </span>
                                        <span style={{ minWidth: 0 }}>
                                            <strong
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
                                            </strong>
                                            <span style={{ display: 'block', fontSize: 12, color: 'var(--mac-text-secondary)', lineHeight: 1.45 }}>
                                                {r.descripcion || 'Perfil operativo del sistema'}
                                            </span>
                                        </span>
                                    </button>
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
                            {processing ? 'Guardando...' : 'Crear trabajador'}
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
