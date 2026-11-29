import React, { useState, useEffect, useRef } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import WorkspaceLayout from '../../../Layouts/WorkspaceLayout';
import DataTable from '../../../Components/Admin/DataTable';
import RecordDrawer from '../../../Components/Admin/RecordDrawer';
import { useConfirm } from '@/Contexts/ConfirmContext';
import '../../../../css/admin/customers.css';
import {
    Search,
    Plus,
    Trash2,
    ArrowRight,
    Upload,
    Download,
    Users,
    UserCheck,
    ShoppingBag,
    Award,
    Eye,
    Pencil,
    Lock,
    Unlock,
    RefreshCcw,
    Phone,
    Mail,
    CreditCard,
} from 'lucide-react';

export default function Index() {
    const confirmDialog = useConfirm();
    const { clientes, stats = {}, filtros = {}, flash } = usePage().props;
    const data = clientes?.data || [];

    const [search, setSearch] = useState(filtros?.buscar || '');
    const [estado, setEstado] = useState(filtros?.estado || '');
    const [segmento, setSegmento] = useState(filtros?.segmento || '');
    const isFirstRender = useRef(true);
    const [selectedRows, setSelectedRows] = useState([]);

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    const money = (value) =>
        Number(value || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });
    const number = (value) => Number(value || 0).toLocaleString('es-PE');

    const applyFilters = (nextSearch, nextEstado, nextSegmento) => {
        const params = Object.fromEntries(
            Object.entries({
                buscar: nextSearch,
                estado: nextEstado,
                segmento: nextSegmento,
            }).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get('/admin/clientes', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        const timeoutId = setTimeout(() => {
            applyFilters(search, estado, segmento);
        }, 350);
        return () => clearTimeout(timeoutId);
    }, [search]);

    const handleEstadoChange = (val) => {
        setEstado(val);
        applyFilters(search, val, segmento);
    };

    const handleSegmentoChange = (val) => {
        setSegmento(val);
        applyFilters(search, estado, val);
    };

    const clearFilters = () => {
        setSearch('');
        setEstado('');
        setSegmento('');
        router.get('/admin/clientes', {}, { preserveState: true, preserveScroll: true });
    };

    const handleBulkDelete = async () => {
        if (!selectedRows.length) return;
        const isConfirmed = await confirmDialog(
            `¿Estás seguro que deseas mover ${selectedRows.length} cliente(s) a la papelera?`,
            { title: '¿Eliminar clientes?', confirmText: 'Eliminar' }
        );
        if (isConfirmed) {
            router.post(
                '/admin/clientes/bulk-delete',
                { ids: selectedRows },
                { preserveScroll: true, onSuccess: () => setSelectedRows([]) }
            );
        }
    };

    const handleToggleBlock = (e, row) => {
        e.stopPropagation();
        router.post(`/admin/clientes/${row.id}/bloquear`, {}, { preserveScroll: true });
    };

    const handleRowClick = (customer) => {
        setSelectedCustomer(customer);
        setDrawerOpen(true);
    };

    const getSegmentBadge = (seg) => {
        const nombre = seg?.nombre || 'Prospecto';
        if (nombre === 'VIP') {
            return 'bg-amber-50 text-amber-700 border-amber-200';
        }
        if (nombre === 'Activo') {
            return 'bg-blue-50 text-blue-700 border-blue-200';
        }
        return 'bg-slate-100 text-slate-600 border-slate-200';
    };

    const columns = [
        {
            header: 'Cliente',
            accessor: 'nombres',
            primary: true,
            sortable: true,
            render: (row) => {
                const initials = `${row.nombres?.charAt(0) || ''}${row.apellidos?.charAt(0) || ''}`.toUpperCase();
                return (
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-xs font-bold text-[#004797] shrink-0">
                            {initials || 'C'}
                        </div>
                        <div className="min-w-0">
                            <div className="font-semibold text-slate-800 truncate">
                                {row.nombres} {row.apellidos}
                            </div>
                            <div className="text-xs text-slate-500 truncate">{row.email}</div>
                        </div>
                    </div>
                );
            },
        },
        {
            header: 'Documento y Contacto',
            accessor: 'dni',
            render: (row) => (
                <div className="text-xs space-y-0.5">
                    <div className="font-semibold text-slate-700">
                        {row.tipo_documento || 'DNI'}: {row.dni || 'Sin registrar'}
                    </div>
                    <div className="text-slate-500">{row.telefono || 'Sin teléfono'}</div>
                </div>
            ),
        },
        {
            header: 'Segmento',
            accessor: 'segmento',
            render: (row) => (
                <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getSegmentBadge(row.segmento)}`}
                >
                    {row.segmento?.nombre || 'Prospecto'}
                </span>
            ),
        },
        {
            header: 'Pedidos y Consumo',
            accessor: 'pedidos_count',
            sortable: true,
            render: (row) => (
                <div className="text-xs space-y-0.5">
                    <div className="font-bold text-slate-800">
                        {number(row.pedidos_count)} {Number(row.pedidos_count) === 1 ? 'pedido' : 'pedidos'} ·{' '}
                        <span className="text-[#004797]">{money(row.total_gastado)}</span>
                    </div>
                    <div className="text-slate-500">{number(row.loyalty_points || 0)} pts fidelización</div>
                </div>
            ),
        },
        {
            header: 'Estado',
            accessor: 'estado',
            render: (row) => {
                const active = row.estado === 'activo';
                return (
                    <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                    >
                        <span
                            className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-emerald-600' : 'bg-rose-600'}`}
                        />
                        {active ? 'Activo' : 'Bloqueado'}
                    </span>
                );
            },
        },
        {
            header: 'Acciones',
            accessor: 'actions',
            render: (row) => (
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Link
                        href={`/admin/clientes/${row.id}`}
                        title="Ver ficha completa"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#004797] hover:bg-blue-50 transition-colors"
                    >
                        <Eye size={16} />
                    </Link>
                    <Link
                        href={`/admin/clientes/${row.id}/edit`}
                        title="Editar cliente"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                    >
                        <Pencil size={16} />
                    </Link>
                    <button
                        type="button"
                        onClick={(e) => handleToggleBlock(e, row)}
                        title={row.estado === 'activo' ? 'Bloquear cuenta' : 'Desbloquear cuenta'}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            row.estado === 'activo'
                                ? 'text-slate-500 hover:text-rose-700 hover:bg-rose-50'
                                : 'text-rose-600 hover:text-emerald-700 hover:bg-emerald-50'
                        }`}
                    >
                        {row.estado === 'activo' ? <Lock size={16} /> : <Unlock size={16} />}
                    </button>
                </div>
            ),
        },
    ];

    const kpiCards = [
        {
            label: 'Total Clientes',
            value: stats.total ?? clientes?.total ?? data.length,
            icon: Users,
            tone: 'bg-blue-50 text-[#004797]',
            onClick: clearFilters,
            active: !estado && !segmento,
        },
        {
            label: 'Cuentas Activas',
            value: stats.activos ?? 0,
            icon: UserCheck,
            tone: 'bg-emerald-50 text-emerald-700',
            onClick: () => handleEstadoChange(estado === 'activo' ? '' : 'activo'),
            active: estado === 'activo',
        },
        {
            label: 'Con Compras',
            value: stats.con_compras ?? 0,
            icon: ShoppingBag,
            tone: 'bg-indigo-50 text-indigo-700',
            onClick: () => handleSegmentoChange(segmento === 'activo' ? '' : 'activo'),
            active: segmento === 'activo',
        },
        {
            label: 'Clientes VIP (5+)',
            value: stats.vip ?? 0,
            icon: Award,
            tone: 'bg-amber-50 text-amber-700',
            onClick: () => handleSegmentoChange(segmento === 'vip' ? '' : 'vip'),
            active: segmento === 'vip',
        },
    ];

    const hasFilters = Boolean(search || estado || segmento);

    return (
        <WorkspaceLayout title="Clientes">
            <Head title="Directorio de Clientes" />

            <div className="customers-directory">
                {flash?.success && (
                    <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
                        {flash.error}
                    </div>
                )}

                {/* Encabezado y KPIs */}
                <div className="customers-heading">
                    <div>
                        <span className="customers-eyebrow"><Users size={15} /> RELACIONES CON CLIENTES</span>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Directorio de clientes</h1>
                        <p className="text-sm text-slate-500 mt-0.5">
                            Consulta compras, puntos de fidelización, segmentación y notas internas por cliente.
                        </p>
                    </div>
                    <div className="customers-toolbar-actions">
                        <Link href="/admin/clientes/importar" className="customers-action-secondary"><Upload size={16} />Importar</Link>
                        <a href="/admin/clientes/exportar" className="customers-action-secondary"><Download size={16} />Exportar CSV</a>
                        <Link href="/admin/clientes/create" className="customers-action-primary"><Plus size={17} />Nuevo cliente</Link>
                    </div>
                </div>

                <div className="customers-stats">
                    {kpiCards.map((card) => (
                        <button
                            key={card.label}
                            type="button"
                            onClick={card.onClick}
                            className={`customers-stat-card ${card.active ? 'is-active' : ''}`}
                        >
                            <div className={`customers-stat-icon ${card.tone}`}>
                                <card.icon size={20} />
                            </div>
                            <div className="customers-stat-copy">
                                <div className="customers-stat-label">{card.label}</div>
                                <div className="customers-stat-value">{number(card.value)}</div>
                            </div>
                        </button>
                    ))}
                </div>

                {/* Barra de Búsqueda y Filtros */}
                <div className="customers-filter-panel">
                    <div className="customers-filter-topline"><div><h2>Buscar clientes</h2><p>Filtra por contacto, estado o actividad de compra.</p></div>{hasFilters && <button type="button" onClick={clearFilters} className="customers-clear-filter"><RefreshCcw size={14} />Limpiar filtros</button>}</div>
                    <div className="flex flex-wrap items-center gap-3 flex-1">
                        <div className="customers-search relative w-full sm:w-80">
                            <Search size={16} className="absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
                            <input
                                type="text"
                                className="customers-search-input w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:border-[#004797] focus:ring-2 focus:ring-[#004797]/15 outline-none transition-all"
                                placeholder="Buscar por nombre, correo, DNI o teléfono..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            aria-label="Filtrar por estado"
                            value={estado}
                            onChange={(e) => handleEstadoChange(e.target.value)}
                            className="customers-select px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white text-slate-700 font-medium focus:border-[#004797] outline-none"
                        >
                            <option value="">Todos los estados</option>
                            <option value="activo">Activos</option>
                            <option value="bloqueado">Bloqueados</option>
                        </select>

                        <select
                            aria-label="Filtrar por segmento"
                            value={segmento}
                            onChange={(e) => handleSegmentoChange(e.target.value)}
                            className="customers-select px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white text-slate-700 font-medium focus:border-[#004797] outline-none"
                        >
                            <option value="">Todos los segmentos</option>
                            <option value="vip">VIP (5+ pedidos)</option>
                            <option value="activo">Activos (1–4 pedidos)</option>
                            <option value="prospecto">Prospectos (0 pedidos)</option>
                        </select>

                    </div>

                    {selectedRows.length > 0 && (
                        <div className="customers-bulk-bar">
                            <span className="text-xs font-semibold text-rose-900">
                                {selectedRows.length} seleccionado(s)
                            </span>
                            <button
                                type="button"
                                onClick={handleBulkDelete}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
                            >
                                <Trash2 size={13} /> Eliminar
                            </button>
                        </div>
                    )}
                </div>

                {/* Tabla Principal */}
                <div className="customers-table-panel">
                    <div className="customers-table-heading"><div><h2>Todos los clientes</h2><p>Perfiles, segmentos y actividad acumulada.</p></div><span>{number(clientes?.total ?? data.length)} registros</span></div>
                    <DataTable
                        columns={columns}
                        data={data}
                        selectedRows={selectedRows}
                        onSelectionChange={setSelectedRows}
                        onRowClick={handleRowClick}
                    />
                </div>

                {/* Paginación */}
                {clientes?.links && clientes.data.length > 0 && (
                    <div className="customers-pagination flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-slate-500">
                            Mostrando {clientes.from}–{clientes.to} de {number(clientes.total)} clientes
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {clientes.links.map((link, k) => {
                                let label = link.label;
                                if (label.includes('pagination.previous') || label.includes('Previous')) label = '« Anterior';
                                if (label.includes('pagination.next') || label.includes('Next')) label = 'Siguiente »';
                                return (
                                    <Link
                                        key={k}
                                        href={link.url || '#'}
                                        preserveScroll
                                        dangerouslySetInnerHTML={{ __html: label }}
                                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                                            link.active
                                                ? 'bg-[#004797] border-[#004797] text-white'
                                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                        }`}
                                        style={{
                                            pointerEvents: link.url ? 'auto' : 'none',
                                            opacity: link.url ? 1 : 0.45,
                                        }}
                                    />
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Drawer de Vista Rápida */}
            <RecordDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title="Resumen del Cliente"
            >
                {selectedCustomer && (
                    <div className="space-y-5 py-2">
                        <div className="flex items-center gap-4 pb-5 border-b border-slate-200">
                            <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-lg font-bold text-[#004797]">
                                {selectedCustomer.nombres?.charAt(0)}
                                {selectedCustomer.apellidos?.charAt(0)}
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-lg font-bold text-slate-900 truncate">
                                    {selectedCustomer.nombres} {selectedCustomer.apellidos}
                                </h3>
                                <p className="text-sm text-slate-500 flex items-center gap-1.5 truncate mt-0.5">
                                    <Mail size={13} /> {selectedCustomer.email}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <div className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                                    <CreditCard size={12} /> Documento
                                </div>
                                <div className="text-sm font-bold text-slate-800 mt-1">
                                    {selectedCustomer.dni || 'No registrado'}
                                </div>
                            </div>
                            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <div className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1">
                                    <Phone size={12} /> Teléfono
                                </div>
                                <div className="text-sm font-bold text-slate-800 mt-1">
                                    {selectedCustomer.telefono || 'No registrado'}
                                </div>
                            </div>
                            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <div className="text-[11px] font-semibold uppercase text-slate-500">Total Pedidos</div>
                                <div className="text-lg font-extrabold text-[#004797] mt-1">
                                    {number(selectedCustomer.pedidos_count)}
                                </div>
                            </div>
                            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                                <div className="text-[11px] font-semibold uppercase text-slate-500">Total Comprado</div>
                                <div className="text-lg font-extrabold text-emerald-700 mt-1">
                                    {money(selectedCustomer.total_gastado)}
                                </div>
                            </div>
                            <div className="col-span-2 bg-amber-50/70 p-3.5 rounded-xl border border-amber-200 flex items-center justify-between">
                                <span className="text-xs font-semibold text-amber-900">Puntos de Fidelización</span>
                                <span className="text-base font-extrabold text-amber-800">
                                    {number(selectedCustomer.loyalty_points || 0)} pts
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2">
                            <Link
                                href={`/admin/clientes/${selectedCustomer.id}/edit`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                            >
                                <Pencil size={14} /> Editar
                            </Link>
                            <Link
                                href={`/admin/clientes/${selectedCustomer.id}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#004797] hover:bg-[#003670] text-white"
                            >
                                Ver ficha completa <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                )}
            </RecordDrawer>
        </WorkspaceLayout>
    );
}
