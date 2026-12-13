import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, ChevronDown, Save, UserPlus } from 'lucide-react';
import useDocumentLookup, { fullLastName } from '../../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../../Components/DocumentSearchButton';

export default function Create() {
    const { data, setData, post, processing, errors } = useForm({
        nombres: '',
        apellidos: '',
        email: '',
        password: '',
        tipo_documento: 'DNI',
        dni: '',
        telefono: '+51 ',
        telefono_secundario: '',
    });

    const lookup = useDocumentLookup({
        tipo: data.tipo_documento,
        numero: data.dni,
        onFound: ({ tipo, data: found }) => {
            if (tipo === 'RUC') {
                setData((previous) => ({ ...previous, nombres: found.nombre_o_razon_social || previous.nombres, apellidos: previous.apellidos || '-' }));
            } else {
                setData((prev) => ({
                    ...prev,
                    nombres: found.nombres || prev.nombres,
                    apellidos: fullLastName(found) || prev.apellidos,
                }));
            }
        },
    });
    const { loading: lookupLoading, status: lookupStatus } = lookup;

    const submit = (e) => {
        e.preventDefault();
        post('/admin/clientes');
    };

    return (
        <AdminLayout title="Nuevo cliente">
            <Head title="Nuevo Cliente" />

            <div className="mac-products" style={{ maxWidth: 820 }}>
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Registrar Nuevo Cliente</h1>
                        </div>
                        <p className="mac-page-subtitle">
                            Ingresa el DNI o RUC y pulsa Buscar para completar los datos.
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/clientes" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver a clientes</span>
                        </Link>
                    </div>
                </header>

                <section className="mac-card">
                    <form onSubmit={submit} autoComplete="off" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="mac-form-grid">
                            <div className="mac-field">
                                <span className="mac-label">Documento de identidad</span>
                                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr auto', gap: 8 }}>
                                    <div className="mac-select-wrap" style={{ minWidth: 0 }}>
                                        <select
                                            value={data.tipo_documento}
                                            onChange={(e) => setData('tipo_documento', e.target.value)}
                                            className="mac-select"
                                            style={{ height: 36 }}
                                        >
                                            <option value="DNI">DNI</option>
                                            <option value="RUC">RUC</option>
                                            <option value="CE">C.E.</option>
                                            <option value="PAS">PAS</option>
                                            <option value="OTRO">OTRO</option>
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={13} />
                                        </span>
                                    </div>
                                    <input
                                        type="text"
                                        value={data.dni}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (data.tipo_documento === 'DNI' || data.tipo_documento === 'RUC') {
                                                const max = data.tipo_documento === 'DNI' ? 8 : 11;
                                                if (new RegExp(`^\\d{0,${max}}$`).test(val)) setData('dni', val);
                                            } else {
                                                setData('dni', val);
                                            }
                                        }}
                                        minLength={data.tipo_documento === 'DNI' ? 8 : undefined}
                                        maxLength={data.tipo_documento === 'DNI' ? 8 : data.tipo_documento === 'RUC' ? 11 : undefined}
                                        required={data.tipo_documento === 'DNI'}
                                        placeholder="Número de documento"
                                        className="mac-input"
                                    />
                                    <DocumentSearchButton lookup={lookup} />
                                </div>
                                {lookupLoading && (
                                    <span className="mac-field-hint" style={{ color: 'var(--mac-accent)', fontWeight: 550 }}>
                                        Consultando padrón oficial…
                                    </span>
                                )}
                                {lookupStatus && !lookupLoading && (
                                    <span
                                        className="mac-field-hint"
                                        style={{
                                            color: lookupStatus.type === 'success' ? 'var(--mac-success)' : undefined,
                                            fontWeight: 550,
                                        }}
                                    >
                                        {lookupStatus.text}
                                    </span>
                                )}
                                {errors.dni && <span className="mac-field-error">{errors.dni}</span>}
                            </div>

                            <label className="mac-field">
                                <span className="mac-label">Correo electrónico *</span>
                                <input
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="cliente@correo.com"
                                    required
                                    autoComplete="new-password"
                                    className="mac-input"
                                />
                                {errors.email && <span className="mac-field-error">{errors.email}</span>}
                            </label>
                        </div>

                        <div className="mac-form-grid">
                            <label className="mac-field">
                                <span className="mac-label">Nombres / Razón social *</span>
                                <input
                                    type="text"
                                    value={data.nombres}
                                    onChange={(e) => setData('nombres', e.target.value)}
                                    required
                                    autoComplete="off"
                                    className="mac-input"
                                />
                                {errors.nombres && <span className="mac-field-error">{errors.nombres}</span>}
                            </label>

                            <label className="mac-field">
                                <span className="mac-label">Apellidos *</span>
                                <input
                                    type="text"
                                    value={data.apellidos}
                                    onChange={(e) => setData('apellidos', e.target.value)}
                                    required
                                    autoComplete="off"
                                    className="mac-input"
                                />
                                {errors.apellidos && <span className="mac-field-error">{errors.apellidos}</span>}
                            </label>
                        </div>

                        <div className="mac-form-grid">
                            <label className="mac-field">
                                <span className="mac-label">Contraseña inicial *</span>
                                <input
                                    type="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    required
                                    autoComplete="new-password"
                                    placeholder="Mínimo 8 caracteres"
                                    className="mac-input"
                                />
                                {errors.password && <span className="mac-field-error">{errors.password}</span>}
                            </label>

                            <label className="mac-field">
                                <span className="mac-label">Teléfono principal</span>
                                <input
                                    type="text"
                                    value={data.telefono}
                                    onChange={(e) => setData('telefono', e.target.value)}
                                    className="mac-input"
                                />
                                {errors.telefono && <span className="mac-field-error">{errors.telefono}</span>}
                            </label>
                        </div>

                        <div className="mac-form-grid">
                            <label className="mac-field">
                                <span className="mac-label">Teléfono secundario (opcional)</span>
                                <input
                                    type="text"
                                    value={data.telefono_secundario}
                                    onChange={(e) => setData('telefono_secundario', e.target.value)}
                                    className="mac-input"
                                />
                                {errors.telefono_secundario && (
                                    <span className="mac-field-error">{errors.telefono_secundario}</span>
                                )}
                            </label>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 12, borderTop: '1px solid var(--mac-divider)' }}>
                            <Link href="/admin/clientes" className="mac-btn">
                                Cancelar
                            </Link>
                            <button type="submit" disabled={processing} className="mac-btn mac-btn--primary">
                                <UserPlus size={15} />
                                <span>{processing ? 'Guardando…' : 'Crear cliente'}</span>
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </AdminLayout>
    );
}
