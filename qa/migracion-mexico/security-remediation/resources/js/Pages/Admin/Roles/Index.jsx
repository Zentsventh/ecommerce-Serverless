import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { Search, X, Shield, Edit2, Trash2, Users, Lock, KeyRound } from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function RolesIndex() {
    const confirmDialog = useConfirm();
    const { roles, filtros } = usePage().props;
    const data = roles?.data || [];
    const [search, setSearch] = useState(filtros?.buscar || '');
    const didMount = useRef(false);

    useEffect(() => {
        if (!didMount.current) {
            didMount.current = true;
            return;
        }
        const timer = setTimeout(() => {
            router.get(
                '/admin/roles',
                { buscar: search.trim() || undefined },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 280);
        return () => clearTimeout(timer);
    }, [search]);

    const handleDelete = async (id) => {
        if (await confirmDialog('¿Estás seguro de eliminar este rol? Esta acción no se puede deshacer.')) {
            router.delete(`/admin/roles/${id}`, { preserveScroll: true });
        }
    };

    return (
        <AdminLayout title="Roles y permisos" section="Administración">
            <Head title="Roles y permisos" />

            <div className="mac-products">
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Roles y permisos</h1>
                        <p>Niveles de acceso y privilegios operativos del equipo.</p>
                    </div>

                    <div className="mac-header-actions">
                        <Link href="/admin/roles/create" className="mac-btn mac-btn--primary">
                            <Shield size={15} />
                            Nuevo rol
                        </Link>
                    </div>
                </header>

                <section className="mac-table-surface mac-catalog">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            router.get('/admin/roles', { buscar: search.trim() || undefined }, { preserveState: true });
                        }}
                        className="mac-catalog-toolbar"
                    >
                        <div className="mac-search-field">
                            <span className="mac-search-icon">
                                <Search size={14.5} />
                            </span>
                            <input
                                type="text"
                                className="mac-search-input"
                                aria-label="Buscar roles"
                                placeholder="Buscar rol por nombre o descripción…"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search && (
                                <button
                                    type="button"
                                    className="mac-search-clear"
                                    onClick={() => {
                                        setSearch('');
                                        router.get('/admin/roles', {}, { preserveState: true });
                                    }}
                                    aria-label="Limpiar búsqueda"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>
                    </form>

                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>Rol</th>
                                    <th>Descripción</th>
                                    <th>Usuarios</th>
                                    <th style={{ textAlign: 'right' }}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.length > 0 ? (
                                    data.map((rol) => {
                                        const isSystemRole = [
                                            'admin',
                                            'administracion',
                                            'cajero',
                                            'almacen',
                                            'atencion_digital',
                                        ].includes(rol.nombre);

                                        return (
                                            <tr key={rol.id}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                        <div
                                                            style={{
                                                                width: 32,
                                                                height: 32,
                                                                borderRadius: 8,
                                                                background: 'var(--mac-accent-soft)',
                                                                color: 'var(--mac-accent)',
                                                                display: 'grid',
                                                                placeItems: 'center',
                                                                flexShrink: 0,
                                                            }}
                                                        >
                                                            <KeyRound size={15} />
                                                        </div>
                                                        <div>
                                                            <span style={{ fontWeight: 620, fontSize: 13.5 }}>
                                                                {ROLE_LABELS[rol.nombre] || rol.nombre}
                                                            </span>
                                                            {isSystemRole && (
                                                                <span
                                                                    className="mac-badge"
                                                                    style={{ marginLeft: 8 }}
                                                                >
                                                                    <Lock size={10} /> Sistema
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                <td style={{ color: 'var(--mac-text-secondary)' }}>
                                                    {rol.descripcion || 'Sin descripción'}
                                                </td>

                                                <td>
                                                    <span className="mac-badge mac-badge--accent">
                                                        <Users size={12} />
                                                        {rol.usuarios_count}{' '}
                                                        {rol.usuarios_count === 1 ? 'usuario' : 'usuarios'}
                                                    </span>
                                                </td>

                                                <td style={{ textAlign: 'right' }}>
                                                    <div className="mac-row-actions" style={{ opacity: 1 }}>
                                                        <Link
                                                            href={`/admin/roles/${rol.id}/edit`}
                                                            className="mac-icon-btn"
                                                            title="Editar permisos"
                                                        >
                                                            <Edit2 size={14.5} />
                                                        </Link>
                                                        {!isSystemRole ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(rol.id)}
                                                                className="mac-icon-btn mac-icon-btn--danger"
                                                                title="Eliminar rol"
                                                            >
                                                                <Trash2 size={14.5} />
                                                            </button>
                                                        ) : (
                                                            <span
                                                                className="mac-icon-btn"
                                                                style={{ opacity: 0.35, cursor: 'not-allowed' }}
                                                                title="Rol protegido del sistema"
                                                            >
                                                                <Lock size={14} />
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="4">
                                            <div className="mac-empty">
                                                <div className="mac-empty-icon">
                                                    <Shield size={20} />
                                                </div>
                                                <h3>Sin roles</h3>
                                                <p>No se encontraron roles con el criterio actual.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </AdminLayout>
    );
}
