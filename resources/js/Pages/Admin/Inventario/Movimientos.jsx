import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import '../../../../css/admin/products-catalog.css';
import '../../../../css/admin/inventory-dashboard.css';
import {
    ArrowDownRight,
    ArrowLeft,
    ArrowRight,
    ArrowUpRight,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Home,
    Package,
    Plus,
    RefreshCcw,
    Search,
    X,
} from 'lucide-react';

const TYPE_TABS = [
    { key: 'todos', label: 'Todos' },
    { key: 'entrada', label: 'Entradas' },
    { key: 'salida', label: 'Salidas' },
    { key: 'ajuste', label: 'Ajustes' },
];

export default function Movimientos({ movimientos, filters, selectedVariant }) {
    const [selectedTipo, setSelectedTipo] = useState(filters?.tipo || 'todos');
    const [showModal, setShowModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        variante_id: '',
        tipo: 'entrada',
        operacion_ajuste: 'suma',
        cantidad: 1,
        motivo: '',
        operation_key: crypto.randomUUID(),
    });

    const [searchResults, setSearchResults] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');

    const rows = movimientos?.data || [];

    useEffect(() => {
        if (searchQuery.length < 2 || formData.variante_id) {
            setSearchResults([]);
            return;
        }
        const timer = setTimeout(() => {
            fetch(`/admin/selectores/variantes?q=${encodeURIComponent(searchQuery)}`)
                .then((res) => res.json())
                .then((data) => {
                    setSearchResults(data.data || []);
                })
                .catch(() => {});
        }, 280);
        return () => clearTimeout(timer);
    }, [searchQuery, formData.variante_id]);

    const handleTipoChange = (value) => {
        setSelectedTipo(value);
        router.get(
            '/admin/inventario/movimientos',
            { ...(value && value !== 'todos' ? { tipo: value } : {}), ...(filters?.variante_id ? { variante_id: filters.variante_id } : {}) },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const submitMovimiento = (e) => {
        e.preventDefault();
        if (!formData.variante_id || submitting) return;
        setSubmitting(true);
        router.post('/admin/inventario/movimientos', formData, {
            preserveScroll: true,
            onSuccess: () => {
                setShowModal(false);
                setFormData({
                    variante_id: '',
                    tipo: 'entrada',
                    operacion_ajuste: 'suma',
                    cantidad: 1,
                    motivo: '',
                    operation_key: crypto.randomUUID(),
                });
                setSearchQuery('');
                setSearchResults([]);
            },
            onFinish: () => setSubmitting(false),
        });
    };

    const renderTypeBadge = (tipo) => {
        switch (tipo) {
            case 'entrada':
                return (
                    <span className="mac-status mac-status--ok">
                        <ArrowDownRight size={12.5} />
                        Entrada
                    </span>
                );
            case 'salida':
                return (
                    <span className="mac-status mac-status--danger">
                        <ArrowUpRight size={12.5} />
                        Salida
                    </span>
                );
            case 'ajuste':
                return (
                    <span className="mac-status mac-status--neutral" style={{ color: 'var(--mac-accent)', background: 'var(--mac-accent-soft)' }}>
                        <RefreshCcw size={12} />
                        Ajuste
                    </span>
                );
            default:
                return <span className="mac-status mac-status--neutral">{tipo}</span>;
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '—';
        return new Date(dateString).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const parsePageLabel = (raw) => {
        const str = String(raw || '');
        if (/previous|anterior|&laquo;/i.test(str)) return { type: 'prev' };
        if (/next|siguiente|&raquo;/i.test(str)) return { type: 'next' };
        return { type: 'text', text: str.replace(/&laquo;|&raquo;/g, '').trim() };
    };

    return (
        <AdminLayout title="Kardex">
            <Head title="Kardex" />

            <div className="mac-products inventory-dashboard">
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin/inventario">
                        <Home size={13} />
                        <span>Inventario</span>
                    </Link>
                    <ChevronRight size={12} />
                    <span>Kardex</span>
                </nav>

                {/* Header */}
                <header className="catalog-header">
                    <div className="catalog-heading">
                        <div className="catalog-heading-icon" aria-hidden="true">
                            <ClipboardList size={22} />
                        </div>
                        <div>
                            <h1>Kardex</h1>
                            <p>{movimientos?.total ?? rows.length} movimientos registrados.</p>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/inventario" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Inventario</span>
                        </Link>
                        <button
                            type="button"
                            className="mac-btn mac-btn--primary"
                            onClick={() => setShowModal(true)}
                        >
                            <Plus size={15} />
                            <span>Movimiento</span>
                        </button>
                    </div>
                </header>

                {filters?.variante_id && <div className="inventory-kardex-filter">
                    <div><strong>Historial del producto</strong><span>{selectedVariant?.producto?.nombre || 'Variante seleccionada'} · SKU {selectedVariant?.sku || filters.variante_id}</span></div>
                    <Link href={selectedTipo === 'todos' ? '/admin/inventario/movimientos' : `/admin/inventario/movimientos?tipo=${encodeURIComponent(selectedTipo)}`} className="mac-btn">Ver todos los movimientos</Link>
                </div>}

                {/* Segmented Type Filter */}
                <div>
                    <div className="mac-seg-bar" role="tablist" aria-label="Tipo de movimiento">
                        {TYPE_TABS.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={selectedTipo === tab.key}
                                className={`mac-seg-item ${selectedTipo === tab.key ? 'is-active' : ''}`}
                                onClick={() => handleTipoChange(tab.key)}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Movements Table */}
                <section className="mac-table-surface">
                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>Fecha y hora</th>
                                    <th>Producto y SKU</th>
                                    <th>Operación</th>
                                    <th style={{ textAlign: 'right' }}>Variación</th>
                                    <th>Transición de stock</th>
                                    <th>Motivo y responsable</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={6}>
                                            <div className="mac-empty-state">
                                                <div className="mac-empty-icon">
                                                    <Package size={20} />
                                                </div>
                                                <h3 className="mac-empty-title">Sin movimientos registrados</h3>
                                                <p className="mac-empty-desc">
                                                    No existen asientos de Kardex para el tipo de operación filtrado.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((mov) => {
                                        const positive = Number(mov.cantidad) > 0;
                                        return (
                                            <tr key={mov.id}>
                                                <td style={{ color: 'var(--mac-text-secondary)', whiteSpace: 'nowrap' }}>
                                                    {formatDate(mov.created_at)}
                                                </td>
                                                <td>
                                                    <div className="mac-product-meta">
                                                        <span style={{ fontWeight: 560, fontSize: 13 }}>
                                                            {mov.variante?.producto?.nombre || 'Producto'}
                                                        </span>
                                                        <span className="mac-product-sub" style={{ fontFamily: 'var(--mac-mono)' }}>
                                                            {mov.variante?.sku || '—'}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td>{renderTypeBadge(mov.tipo)}</td>
                                                <td
                                                    className="mac-col-num"
                                                    style={{
                                                        fontWeight: 650,
                                                        color: positive ? 'var(--mac-success)' : 'var(--mac-danger)',
                                                    }}
                                                >
                                                    {positive ? `+${mov.cantidad}` : mov.cantidad}
                                                </td>
                                                <td>
                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                                                        <span style={{ color: 'var(--mac-text-tertiary)' }}>
                                                            {mov.stock_anterior ?? '—'}
                                                        </span>
                                                        <ArrowRight size={12.5} style={{ color: 'var(--mac-text-quaternary)' }} />
                                                        <strong style={{ color: 'var(--mac-text-primary)' }}>
                                                            {mov.stock_nuevo ?? '—'}
                                                        </strong>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="mac-product-meta">
                                                        <span style={{ fontSize: 12.5 }}>{mov.motivo}</span>
                                                        {mov.usuario && (
                                                            <span className="mac-product-sub">
                                                                Registrado por {mov.usuario.nombres}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {(rows.length > 0 || (movimientos?.links && movimientos.links.length > 3)) && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-summary">
                                {movimientos?.from && movimientos?.to
                                    ? `Mostrando ${movimientos.from}–${movimientos.to} de ${movimientos.total} asientos`
                                    : `${rows.length} asiento${rows.length === 1 ? '' : 's'}`}
                            </span>

                            {movimientos?.links && movimientos.links.length > 3 && (
                                <nav className="mac-pagination" aria-label="Paginación de Kardex">
                                    {movimientos.links.map((link, idx) => {
                                        const parsed = parsePageLabel(link.label);
                                        return (
                                            <Link
                                                key={idx}
                                                href={link.url || '#'}
                                                preserveScroll
                                                className={`mac-page-link ${link.active ? 'is-active' : ''} ${
                                                    !link.url ? 'is-disabled' : ''
                                                }`}
                                            >
                                                {parsed.type === 'prev' ? (
                                                    <ChevronLeft size={14} />
                                                ) : parsed.type === 'next' ? (
                                                    <ChevronRight size={14} />
                                                ) : (
                                                    parsed.text
                                                )}
                                            </Link>
                                        );
                                    })}
                                </nav>
                            )}
                        </footer>
                    )}
                </section>
            </div>

            {/* Registrar Movimiento Liquid Glass Modal */}
            {showModal &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setShowModal(false);
                        }}
                    >
                        <div
                            className="mac-quicklook"
                            style={{ maxWidth: 480, overflow: 'visible' }}
                            role="dialog"
                            aria-modal="true"
                            aria-label="Registrar movimiento en Kardex"
                        >
                            <header className="mac-quicklook-bar">
                                <span className="mac-quicklook-title">Registrar asiento de Kardex</span>
                                <button
                                    type="button"
                                    className="mac-icon-action"
                                    onClick={() => setShowModal(false)}
                                    aria-label="Cerrar"
                                >
                                    <X size={15} />
                                </button>
                            </header>

                            <form onSubmit={submitMovimiento} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                                <div className="mac-field" style={{ position: 'relative' }}>
                                    <span className="mac-label">Producto o variante *</span>
                                    <div className="mac-search-field" style={{ minWidth: 0 }}>
                                        <span className="mac-search-icon">
                                            <Search size={14.5} />
                                        </span>
                                        <input
                                            type="text"
                                            placeholder="Buscar por nombre o código SKU…"
                                            value={searchQuery}
                                            onChange={(e) => {
                                                setSearchQuery(e.target.value);
                                                if (formData.variante_id) {
                                                    setFormData((prev) => ({ ...prev, variante_id: '' }));
                                                }
                                            }}
                                            className="mac-search-input"
                                            required
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                className="mac-search-clear"
                                                onClick={() => {
                                                    setSearchQuery('');
                                                    setFormData((prev) => ({ ...prev, variante_id: '' }));
                                                    setSearchResults([]);
                                                }}
                                            >
                                                <X size={13} />
                                            </button>
                                        )}
                                    </div>

                                    {searchResults.length > 0 && (
                                        <div
                                            style={{
                                                position: 'absolute',
                                                top: '100%',
                                                left: 0,
                                                right: 0,
                                                marginTop: 4,
                                                zIndex: 50,
                                                background: 'var(--mac-surface-elevated)',
                                                border: '1px solid var(--mac-border-strong)',
                                                borderRadius: 10,
                                                boxShadow: 'var(--mac-shadow-popover)',
                                                maxHeight: 200,
                                                overflowY: 'auto',
                                                padding: 4,
                                            }}
                                        >
                                            {searchResults.map((res) => (
                                                <button
                                                    key={res.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setFormData({ ...formData, variante_id: res.id });
                                                        setSearchQuery(`${res.nombre} (${res.sku})`);
                                                        setSearchResults([]);
                                                    }}
                                                    style={{
                                                        width: '100%',
                                                        padding: '8px 10px',
                                                        border: 0,
                                                        borderRadius: 7,
                                                        background: 'transparent',
                                                        textAlign: 'left',
                                                        cursor: 'pointer',
                                                        display: 'flex',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        gap: 8,
                                                        color: 'var(--mac-text-primary)',
                                                    }}
                                                >
                                                    <span style={{ fontSize: 12.5, fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                        {res.nombre}
                                                    </span>
                                                    <span className="mac-tag" style={{ fontFamily: 'var(--mac-mono)', flexShrink: 0 }}>
                                                        {res.sku} · {res.stock ?? 0} u.
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="mac-form-grid">
                                    <div className="mac-field">
                                        <span className="mac-label">Tipo de operación *</span>
                                        <div className="mac-select-wrap" style={{ width: '100%' }}>
                                            <select
                                                value={formData.tipo}
                                                onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                                                className="mac-select"
                                            >
                                                <option value="entrada">Entrada de mercadería</option>
                                                <option value="salida">Salida operativa</option>
                                                <option value="ajuste">Ajuste de inventario</option>
                                            </select>
                                            <span className="mac-select-chevron">
                                                <ChevronDown size={13.5} />
                                            </span>
                                        </div>
                                    </div>

                                    <label className="mac-field">
                                        <span className="mac-label">Cantidad (unidades) *</span>
                                        <input
                                            type="number"
                                            min="1"
                                            required
                                            value={formData.cantidad}
                                            onChange={(e) =>
                                                setFormData({
                                                    ...formData,
                                                    cantidad: Math.max(1, parseInt(e.target.value, 10) || 1),
                                                })
                                            }
                                            className="mac-input"
                                        />
                                    </label>
                                </div>

                                {formData.tipo === 'ajuste' && (
                                    <div className="mac-field">
                                        <span className="mac-label">Sentido del ajuste</span>
                                        <div className="mac-seg-bar">
                                            <button
                                                type="button"
                                                className={`mac-seg-item ${formData.operacion_ajuste === 'suma' ? 'is-active' : ''}`}
                                                onClick={() => setFormData({ ...formData, operacion_ajuste: 'suma' })}
                                            >
                                                Incrementar stock (+)
                                            </button>
                                            <button
                                                type="button"
                                                className={`mac-seg-item ${formData.operacion_ajuste === 'resta' ? 'is-active' : ''}`}
                                                onClick={() => setFormData({ ...formData, operacion_ajuste: 'resta' })}
                                            >
                                                Descontar stock (−)
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <label className="mac-field">
                                    <span className="mac-label">Motivo o sustento documentario *</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength={255}
                                        placeholder="Ej. Guía de remisión #001-452, conteo cíclico…"
                                        value={formData.motivo}
                                        onChange={(e) => setFormData({ ...formData, motivo: e.target.value })}
                                        className="mac-input"
                                    />
                                </label>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                                    <button type="button" className="mac-btn" onClick={() => setShowModal(false)}>
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!formData.variante_id || submitting}
                                        className="mac-btn mac-btn--primary"
                                    >
                                        {submitting ? 'Registrando…' : 'Confirmar movimiento'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
        </AdminLayout>
    );
}
