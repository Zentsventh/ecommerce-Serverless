import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    Printer,
    Receipt,
    RotateCcw,
    Search,
    User,
    X,
} from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function HistorialPos({ historial, filters }) {
    const [searchTerm, setSearchTerm] = useState(filters?.search || '');
    const skipFirst = useRef(true);

    const rows = historial?.data || [];

    useEffect(() => {
        if (skipFirst.current) {
            skipFirst.current = false;
            return;
        }
        if (searchTerm === (filters?.search || '')) return;
        const timer = setTimeout(() => {
            router.get(
                '/admin/pos/historial',
                searchTerm ? { search: searchTerm } : {},
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 320);
        return () => clearTimeout(timer);
    }, [searchTerm, filters?.search]);

    const handleSearch = (e) => {
        e.preventDefault();
        router.get('/admin/pos/historial', searchTerm ? { search: searchTerm } : {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const formatearFecha = (fecha) => {
        if (!fecha) return '—';
        return new Date(fecha).toLocaleString('es-PE', {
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
        <AdminLayout title="Historial POS">
            <Head title="Historial de Ventas POS" />

            <div className="mac-products">
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Historial de Ventas POS</h1>
                            <span className="mac-count-badge">
                                {historial?.total ?? rows.length} tickets
                            </span>
                        </div>
                        <p className="mac-page-subtitle">
                            Registro cronológico de comprobantes emitidos en mostrador y reimpresión de tickets
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/pos" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver al terminal POS</span>
                        </Link>
                    </div>
                </header>

                <form onSubmit={handleSearch} className="mac-filterbar" role="search">
                    <div className="mac-search-field">
                        <span className="mac-search-icon">
                            <Search size={14.5} />
                        </span>
                        <input
                            type="text"
                            className="mac-search-input"
                            placeholder="Buscar por número de ticket o nombre del cliente…"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                className="mac-search-clear"
                                onClick={() => {
                                    setSearchTerm('');
                                    router.get('/admin/pos/historial', {}, { preserveState: true });
                                }}
                                aria-label="Limpiar búsqueda"
                            >
                                <X size={13} />
                            </button>
                        )}
                    </div>

                    {searchTerm && (
                        <button
                            type="button"
                            className="mac-btn mac-btn--ghost"
                            onClick={() => {
                                setSearchTerm('');
                                router.get('/admin/pos/historial', {}, { preserveState: true });
                            }}
                        >
                            <RotateCcw size={13.5} />
                            <span>Restablecer</span>
                        </button>
                    )}
                </form>

                <section className="mac-table-surface">
                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>Ticket</th>
                                    <th>Fecha y hora</th>
                                    <th>Cajero</th>
                                    <th>Cliente</th>
                                    <th>Comprobante</th>
                                    <th>Método de pago</th>
                                    <th style={{ textAlign: 'right' }}>Total</th>
                                    <th style={{ textAlign: 'right', width: 88 }}>Imprimir</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length > 0 ? (
                                    rows.map((venta) => (
                                        <tr key={venta.id}>
                                            <td>
                                                <span
                                                    className="mac-sku-btn"
                                                    style={{ cursor: 'default', color: 'var(--mac-accent)', borderColor: 'rgba(0, 71, 151, 0.2)' }}
                                                >
                                                    {venta.codigo_ticket}
                                                </span>
                                            </td>
                                            <td style={{ color: 'var(--mac-text-secondary)', whiteSpace: 'nowrap' }}>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                    <Calendar size={13} style={{ color: 'var(--mac-text-tertiary)' }} />
                                                    {formatearFecha(venta.created_at)}
                                                </span>
                                            </td>
                                            <td>
                                                <span style={{ fontWeight: 550 }}>
                                                    {venta.cajero_nombre || 'Sistema'}
                                                </span>
                                            </td>
                                            <td>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--mac-text-secondary)' }}>
                                                    <User size={13} style={{ color: 'var(--mac-text-tertiary)' }} />
                                                    {venta.cliente_nombre || 'Público en general'}
                                                </span>
                                            </td>
                                            <td>
                                                <span className="mac-tag">
                                                    {(venta.tipo_comprobante || 'ticket').toUpperCase()}
                                                </span>
                                            </td>
                                            <td>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--mac-text-secondary)' }}>
                                                    <CreditCard size={13} style={{ color: 'var(--mac-text-tertiary)' }} />
                                                    {venta.metodo_pago || '—'}
                                                </span>
                                            </td>
                                            <td className="mac-col-num">
                                                <span className="mac-price-main">S/ {fmt(venta.total)}</span>
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <div className="mac-row-actions">
                                                    <a
                                                        href={`/admin/pos/ticket/${venta.id}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="mac-icon-action"
                                                        title="Imprimir ticket"
                                                        aria-label={`Imprimir ticket ${venta.codigo_ticket}`}
                                                    >
                                                        <Printer size={15} />
                                                    </a>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={8}>
                                            <div className="mac-empty-state">
                                                <div className="mac-empty-icon">
                                                    <Receipt size={20} />
                                                </div>
                                                <h3 className="mac-empty-title">Sin ventas registradas</h3>
                                                <p className="mac-empty-desc">
                                                    No se encontraron comprobantes que coincidan con la búsqueda.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {(rows.length > 0 || (historial?.links && historial.links.length > 3)) && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-summary">
                                {historial?.from && historial?.to
                                    ? `Mostrando ${historial.from}–${historial.to} de ${historial.total} tickets`
                                    : `${rows.length} ticket${rows.length === 1 ? '' : 's'}`}
                            </span>

                            {historial?.links && historial.links.length > 3 && (
                                <nav className="mac-pagination" aria-label="Paginación de historial POS">
                                    {historial.links.map((link, idx) => {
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
        </AdminLayout>
    );
}
