import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import {
    Users,
    UserPlus,
    Search,
    X,
    Shield,
    KeyRound,
    Lock,
    Unlock,
    Eye,
    Edit2,
    Trash2,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';

const ROLE_LABELS = {
    admin: 'Responsable empresarial',
    administracion: 'Administración',
    cajero: 'Ventas y caja',
    almacen: 'Almacén',
    atencion_digital: 'Atención digital',
};

export default function TrabajadoresIndex() {
    const confirmDialog = useConfirm();
    const { trabajadores, filtros, auth } = usePage().props;
    const canManage = auth?.user?.roles?.some((role) => role.nombre === 'admin');
    const data = trabajadores?.data || [];

    const [search, setSearch] = useState(filtros?.buscar || '');
    const didMount = useRef(false);

    useEffect(() => {
        if (!didMount.current) {
            didMount.current = true;
            return;
        }
        const timer = setTimeout(() => {
            router.get(
                '/admin/trabajadores',
                { buscar: search.trim() || undefined },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 280);
        return () => clearTimeout(timer);
    }, [search]);

    const handleSearch = (e) => {
        e.preventDefault();
        router.get(
            '/admin/trabajadores',
            { buscar: search.trim() || undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const clearSearch = () => {
        setSearch('');
        router.get('/admin/trabajadores', {}, { preserveState: true, preserveScroll: true });
    };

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

    const totalCount = trabajadores?.total ?? data.length;
    const activeInPage = data.filter((t) => t.estado !== 'bloqueado').length;
    const blockedInPage = data.filter((t) => t.estado === 'bloqueado').length;

    return (
        <AdminLayout title="Trabajadores" section="Administración">
            <Head title="Trabajadores · KIMORA" />

            <div className="mac-products">
                <header className="mac-page-header">
                    <div className="mac-page-title-block">
                        <h1>Trabajadores</h1>
                        <p>Personal y accesos al panel.</p>
                    </div>

                    <div className="mac-header-actions">
                        <div className="mac-header-stats" aria-label="Resumen de personal">
                            <span className="mac-stat-pill">
                                <strong>{totalCount}</strong> total
                            </span>
                            <span className="mac-stat-pill">
                                <span className="mac-dot mac-dot--green" />
                                <strong>{activeInPage}</strong> activos
                            </span>
                            {blockedInPage > 0 && (
                                <span className="mac-stat-pill">
                                    <span className="mac-dot mac-dot--red" />
                                    <strong>{blockedInPage}</strong> bloqueados
                                </span>
                            )}
                        </div>

                        {canManage && (
                            <Link href="/admin/trabajadores/create" className="mac-btn mac-btn--primary">
                                <UserPlus size={15} />
                                Nuevo trabajador
                            </Link>
                        )}
                    </div>
                </header>

                <form onSubmit={handleSearch} className="mac-filterbar">
                    <div className="mac-search" style={{ flex: '1 1 320px' }}>
                        <Search size={15} className="mac-search-icon" />
                        <input
                            type="text"
                            aria-label="Buscar trabajadores"
                            placeholder="Buscar por nombre, correo corporativo o DNI..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        {search && (
                            <button
                                type="button"
                                className="mac-search-clear"
                                onClick={clearSearch}
                                aria-label="Limpiar búsqueda"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    <div className="mac-filterbar-actions">
                        {search && (
                            <button type="button" onClick={clearSearch} className="mac-btn mac-btn--ghost mac-btn--sm">
                                <X size={13} /> Limpiar filtro
                            </button>
                        )}
                    </div>
                </form>

                <div className="mac-table-surface">
                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>Trabajador</th>
                                    <th>Código / Alta</th>
                                    <th>Identidad / Contacto</th>
                                    <th>Área / Rol asignado</th>
                                    <th>Estado</th>
                                    <th style={{ textAlign: 'right' }}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.length > 0 ? (
                                    data.map((trabajador) => {
                                        const isBloqueado = trabajador.estado === 'bloqueado';
                                        const initials = `${(trabajador.nombres || 'T').charAt(0)}${(trabajador.apellidos || '').charAt(0)}`.toUpperCase();

                                        return (
                                            <tr key={trabajador.id} className={isBloqueado ? 'is-muted' : ''}>
                                                <td>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                                                        <div
                                                            style={{
                                                                width: 34,
                                                                height: 34,
                                                                borderRadius: 9,
                                                                background: isBloqueado ? 'var(--mac-danger-soft)' : 'var(--mac-accent-soft)',
                                                                color: isBloqueado ? 'var(--mac-danger)' : 'var(--mac-accent)',
                                                                display: 'grid',
                                                                placeItems: 'center',
                                                                fontSize: 12,
                                                                fontWeight: 700,
                                                                flexShrink: 0,
                                                            }}
                                                        >
                                                            {initials}
                                                        </div>
                                                        <div style={{ minWidth: 0 }}>
                                                            <Link
                                                                href={`/admin/trabajadores/${trabajador.id}`}
                                                                style={{
                                                                    display: 'block',
                                                                    fontWeight: 600,
                                                                    fontSize: 13.5,
                                                                    color: isBloqueado ? 'var(--mac-text-tertiary)' : 'var(--mac-text-primary)',
                                                                    textDecoration: isBloqueado ? 'line-through' : 'none',
                                                                }}
                                                            >
                                                                {trabajador.nombres} {trabajador.apellidos}
                                                            </Link>
                                                            <span
                                                                style={{
                                                                    display: 'block',
                                                                    fontSize: 12,
                                                                    color: 'var(--mac-text-tertiary)',
                                                                }}
                                                            >
                                                                {trabajador.email}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span className="mac-sku-chip">
                                                        TRB-{String(trabajador.id).padStart(5, '0')}
                                                    </span>
                                                    <div style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginTop: 3 }}>
                                                        {trabajador.created_at
                                                            ? new Date(trabajador.created_at).toLocaleDateString('es-PE')
                                                            : '—'}
                                                    </div>
                                                </td>

                                                <td>
                                                    <div style={{ fontWeight: 560, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
                                                        {trabajador.dni || '—'}
                                                    </div>
                                                    <div style={{ fontSize: 12, color: 'var(--mac-text-tertiary)' }}>
                                                        {trabajador.telefono || 'Sin teléfono'}
                                                    </div>
                                                </td>

                                                <td>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                                                        {trabajador.roles && trabajador.roles.length > 0 ? (
                                                            trabajador.roles.map((r) => (
                                                                <span
                                                                    key={r.id}
                                                                    className={`mac-badge ${r.nombre === 'admin' ? 'mac-badge--accent' : 'mac-badge--neutral'}`}
                                                                >
                                                                    <Shield size={11} />
                                                                    {ROLE_LABELS[r.nombre] || r.nombre}
                                                                </span>
                                                            ))
                                                        ) : (
                                                            <span style={{ color: 'var(--mac-text-quaternary)', fontSize: 12 }}>
                                                                Sin rol
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td>
                                                    <span className={`mac-badge ${isBloqueado ? 'mac-badge--danger' : 'mac-badge--success'}`}>
                                                        <span className={`mac-dot ${isBloqueado ? 'mac-dot--red' : 'mac-dot--green'}`} />
                                                        {isBloqueado ? 'Bloqueado' : 'Activo'}
                                                    </span>
                                                </td>

                                                <td style={{ textAlign: 'right' }}>
                                                    <div className="mac-row-actions" style={{ opacity: 1 }}>
                                                        <Link
                                                            href={`/admin/trabajadores/${trabajador.id}`}
                                                            className="mac-icon-btn"
                                                            title="Ver ficha"
                                                        >
                                                            <Eye size={15} />
                                                        </Link>
                                                        {canManage && (
                                                            <>
                                                                <Link
                                                                    href={`/admin/trabajadores/${trabajador.id}/edit`}
                                                                    className="mac-icon-btn"
                                                                    title="Editar trabajador"
                                                                >
                                                                    <Edit2 size={15} />
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => resetPassword(trabajador.id)}
                                                                    className="mac-icon-btn"
                                                                    title="Restablecer contraseña"
                                                                >
                                                                    <KeyRound size={15} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => toggleBloqueo(trabajador.id)}
                                                                    className="mac-icon-btn"
                                                                    title={isBloqueado ? 'Desbloquear acceso' : 'Bloquear acceso'}
                                                                >
                                                                    {isBloqueado ? <Unlock size={15} /> : <Lock size={15} />}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(trabajador.id)}
                                                                    className="mac-icon-btn mac-icon-btn--danger"
                                                                    title="Eliminar trabajador"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={6}>
                                            <div className="mac-empty">
                                                <div className="mac-empty-icon">
                                                    <Users size={22} />
                                                </div>
                                                <h3>Sin trabajadores registrados</h3>
                                                <p>No se encontraron miembros del equipo que coincidan con el criterio actual.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {trabajadores?.links && trabajadores.links.length > 3 && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-info">
                                Mostrando <strong>{trabajadores.from || 0}</strong>–<strong>{trabajadores.to || 0}</strong> de{' '}
                                <strong>{trabajadores.total || 0}</strong> trabajadores
                            </span>
                            <nav className="mac-pagination" aria-label="Paginación">
                                {trabajadores.links.map((link, idx) => {
                                    let content = link.label;
                                    if (link.label.includes('Previous')) content = <ChevronLeft size={14} />;
                                    else if (link.label.includes('Next')) content = <ChevronRight size={14} />;
                                    else if (typeof content === 'string') content = content.replace(/&laquo;|&raquo;/g, '').trim();

                                    if (!link.url) {
                                        return (
                                            <span key={idx} className="mac-page-link is-disabled">
                                                {content}
                                            </span>
                                        );
                                    }
                                    return (
                                        <Link
                                            key={idx}
                                            href={link.url}
                                            preserveScroll
                                            className={`mac-page-link ${link.active ? 'is-active' : ''}`}
                                        >
                                            {content}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </footer>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
