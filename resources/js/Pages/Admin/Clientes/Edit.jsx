import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Save } from 'lucide-react';
import useDocumentLookup, { fullLastName } from '../../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../../Components/DocumentSearchButton';

export default function Edit({ cliente }) {
    const { data, setData, put, processing, errors } = useForm({
        nombres: cliente.nombres || '',
        apellidos: cliente.apellidos || '',
        email: cliente.email || '',
        dni: cliente.dni || '',
        telefono: cliente.telefono || '',
    });
    const lookup = useDocumentLookup({
        tipo: cliente.tipo_documento || 'DNI',
        numero: data.dni,
        onFound: ({ tipo, data: found }) => setData((previous) => ({
            ...previous,
            nombres: tipo === 'RUC' ? found.nombre_o_razon_social || previous.nombres : found.nombres || previous.nombres,
            apellidos: tipo === 'RUC' ? previous.apellidos : fullLastName(found) || previous.apellidos,
        })),
    });

    const submit = (e) => {
        e.preventDefault();
        put(`/admin/clientes/${cliente.id}`);
    };

    return (
        <AdminLayout title="Editar cliente">
            <Head title={`Editar · ${cliente.nombres}`} />

            <div className="mac-products" style={{ maxWidth: 780 }}>
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Editar Perfil de Cliente</h1>
                            <span className="mac-count-badge" style={{ fontFamily: 'var(--mac-mono)' }}>
                                CLI-{String(cliente.id).padStart(5, '0')}
                            </span>
                        </div>
                        <p className="mac-page-subtitle">
                            Actualiza la información personal y de contacto registrada
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/clientes" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver</span>
                        </Link>
                    </div>
                </header>

                <section className="mac-card">
                    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className="mac-form-grid">
                            <label className="mac-field">
                                <span className="mac-label">Nombres *</span>
                                <input
                                    type="text"
                                    value={data.nombres}
                                    onChange={(e) => setData('nombres', e.target.value)}
                                    required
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
                                    className="mac-input"
                                />
                                {errors.apellidos && <span className="mac-field-error">{errors.apellidos}</span>}
                            </label>
                        </div>

                        <label className="mac-field">
                            <span className="mac-label">Correo electrónico *</span>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                required
                                className="mac-input"
                            />
                            {errors.email && <span className="mac-field-error">{errors.email}</span>}
                        </label>

                        <div className="mac-form-grid">
                            <label className="mac-field">
                                <span className="mac-label">DNI / Documento</span>
                                <input
                                    type="text"
                                    value={data.dni}
                                    onChange={(e) => setData('dni', e.target.value)}
                                    className="mac-input"
                                />
                                <DocumentSearchButton lookup={lookup} />
                                {lookup.status && <span className="mac-field-hint" role="status">{lookup.status.text}</span>}
                                {errors.dni && <span className="mac-field-error">{errors.dni}</span>}
                            </label>

                            <label className="mac-field">
                                <span className="mac-label">Teléfono</span>
                                <input
                                    type="text"
                                    value={data.telefono}
                                    onChange={(e) => setData('telefono', e.target.value)}
                                    className="mac-input"
                                />
                                {errors.telefono && <span className="mac-field-error">{errors.telefono}</span>}
                            </label>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 12, borderTop: '1px solid var(--mac-divider)' }}>
                            <Link href="/admin/clientes" className="mac-btn">
                                Cancelar
                            </Link>
                            <button type="submit" disabled={processing} className="mac-btn mac-btn--primary">
                                <Save size={15} />
                                <span>{processing ? 'Actualizando…' : 'Guardar cambios'}</span>
                            </button>
                        </div>
                    </form>
                </section>
            </div>
        </AdminLayout>
    );
}
