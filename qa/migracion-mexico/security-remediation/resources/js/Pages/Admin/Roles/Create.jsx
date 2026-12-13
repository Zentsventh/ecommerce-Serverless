import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Check, Save } from 'lucide-react';

export default function Create({ permisos = [] }) {
    const { data, setData, post, processing, errors } = useForm({
        nombre: '',
        descripcion: '',
        permisos: [],
    });

    const togglePermiso = (permisoId) => {
        const currentPermisos = data.permisos || [];
        if (currentPermisos.includes(permisoId)) {
            setData('permisos', currentPermisos.filter((id) => id !== permisoId));
        } else {
            setData('permisos', [...currentPermisos, permisoId]);
        }
    };

    const submit = (e) => {
        e.preventDefault();
        post('/admin/roles');
    };

    return (
        <AdminLayout title="Nuevo rol" section="Administración">
            <Head title="Nuevo rol" />

            <div className="mac-products" style={{ maxWidth: 960 }}>
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Crear rol</h1>
                        <p>Define el identificador del rol y los permisos habilitados.</p>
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
                                <label className="mac-label" htmlFor="rol-nombre">
                                    Identificador (slug) <span>*</span>
                                </label>
                                <input
                                    id="rol-nombre"
                                    type="text"
                                    className="mac-input"
                                    value={data.nombre}
                                    onChange={(e) => setData('nombre', e.target.value)}
                                    placeholder="ej. supervisor_almacen"
                                    required
                                />
                                <span className="mac-field-hint">Usa minúsculas y guiones bajos sin espacios.</span>
                                {errors.nombre && <span className="mac-field-error">{errors.nombre}</span>}
                            </div>

                            <div className="mac-field">
                                <label className="mac-label" htmlFor="rol-desc">
                                    Descripción <span>*</span>
                                </label>
                                <input
                                    id="rol-desc"
                                    type="text"
                                    className="mac-input"
                                    value={data.descripcion}
                                    onChange={(e) => setData('descripcion', e.target.value)}
                                    placeholder="Responsabilidades operativas del rol"
                                    required
                                />
                                {errors.descripcion && <span className="mac-field-error">{errors.descripcion}</span>}
                            </div>
                        </div>
                    </section>

                    <section className="mac-card" style={{ padding: 22 }}>
                        <div className="mac-card-header" style={{ marginBottom: 14 }}>
                            <div>
                                <h2 className="mac-card-title">Permisos del sistema *</h2>
                                <p className="mac-card-subtitle">Selecciona las acciones autorizadas para este rol.</p>
                            </div>
                        </div>

                        <div className="mac-perm-grid">
                            {permisos.map((p) => {
                                const isSelected = data.permisos.includes(p.id);
                                return (
                                    <button
                                        type="button"
                                        key={p.id}
                                        onClick={() => togglePermiso(p.id)}
                                        className={`mac-perm-card ${isSelected ? 'is-checked' : ''}`}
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
                            {processing ? 'Guardando…' : 'Crear rol'}
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
