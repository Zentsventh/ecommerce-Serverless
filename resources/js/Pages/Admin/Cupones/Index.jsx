import React, { useMemo, useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertCircle,
    Calendar,
    Check,
    Copy,
    DollarSign,
    Edit2,
    Hash,
    Percent,
    Plus,
    Search,
    ShoppingCart,
    Ticket,
    Trash2,
    X,
} from 'lucide-react';

const EMPTY_FORM = {
    codigo: '',
    tipo: 'porcentaje',
    valor: '',
    monto_minimo: '',
    fecha_inicio: '',
    fecha_fin: '',
    limite_usos: '',
    activo: true,
    unico_por_cliente: true,
};

export default function Index({ cupones = [] }) {
    const { errors = {} } = usePage().props;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentCupon, setCurrentCupon] = useState(null);
    const [copiedCode, setCopiedCode] = useState(null);
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [processing, setProcessing] = useState(false);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('todos'); // todos | activos | inactivos | expirados
    const [form, setForm] = useState(EMPTY_FORM);

    const openCreateModal = () => {
        setForm(EMPTY_FORM);
        setCurrentCupon(null);
        setIsEditing(false);
        setIsModalOpen(true);
    };

    const openEditModal = (cupon) => {
        setForm({
            codigo: cupon.codigo || '',
            tipo: cupon.tipo || 'porcentaje',
            valor: cupon.valor ?? '',
            monto_minimo: cupon.monto_minimo || '',
            fecha_inicio: cupon.fecha_inicio ? cupon.fecha_inicio.substring(0, 16) : '',
            fecha_fin: cupon.fecha_fin ? cupon.fecha_fin.substring(0, 16) : '',
            limite_usos: cupon.limite_usos || '',
            activo: cupon.activo == 1,
            unico_por_cliente: cupon.unico_por_cliente == 1,
        });
        setCurrentCupon(cupon);
        setIsEditing(true);
        setIsModalOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setProcessing(true);

        const options = {
            onSuccess: () => setIsModalOpen(false),
            onFinish: () => setProcessing(false),
        };

        if (isEditing && currentCupon) {
            router.put(`/admin/cupones/${currentCupon.id}`, form, options);
        } else {
            router.post('/admin/cupones', form, options);
        }
    };

    const executeDelete = () => {
        if (!deleteConfirm) return;
        router.delete(`/admin/cupones/${deleteConfirm}`, {
            onSuccess: () => setDeleteConfirm(null),
        });
    };

    const handleCopy = (code) => {
        navigator.clipboard.writeText(code);
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 2000);
    };

    const enrichedCupones = useMemo(() => {
        const now = new Date();
        return cupones.map((c) => {
            const isExpired = Boolean(c.fecha_fin && new Date(c.fecha_fin) < now);
            const state = isExpired ? 'expirados' : c.activo ? 'activos' : 'inactivos';
            return { ...c, isExpired, state };
        });
    }, [cupones]);

    const filteredCupones = useMemo(() => {
        const q = search.trim().toLowerCase();
        return enrichedCupones.filter((c) => {
            if (statusFilter !== 'todos' && c.state !== statusFilter) return false;
            if (!q) return true;
            return (c.codigo || '').toLowerCase().includes(q);
        });
    }, [enrichedCupones, search, statusFilter]);

    const counts = useMemo(() => {
        return {
            todos: enrichedCupones.length,
            activos: enrichedCupones.filter((c) => c.state === 'activos').length,
            inactivos: enrichedCupones.filter((c) => c.state === 'inactivos').length,
            expirados: enrichedCupones.filter((c) => c.state === 'expirados').length,
        };
    }, [enrichedCupones]);

    const formatDate = (value) => {
        if (!value) return null;
        return new Date(value).toLocaleDateString('es-PE', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    return (
        <AdminLayout logoUrl={null}>
            <Head title="Gestión de Cupones" />

            <div className="mx-auto max-w-7xl space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                            <Ticket className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Cupones de Descuento
                            </h1>
                            <p className="text-sm text-slate-500">
                                Crea y administra códigos promocionales para tus clientes.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center gap-2 self-start rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800"
                    >
                        <Plus className="h-4 w-4" />
                        Nuevo Cupón
                    </button>
                </div>

                {/* Filters Bar */}
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por código..."
                            className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                        />
                    </div>

                    <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                        {[
                            { key: 'todos', label: `Todos (${counts.todos})` },
                            { key: 'activos', label: `Activos (${counts.activos})` },
                            { key: 'inactivos', label: `Inactivos (${counts.inactivos})` },
                            { key: 'expirados', label: `Expirados (${counts.expirados})` },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={`rounded-md px-3 py-1.5 transition ${
                                    statusFilter === tab.key
                                        ? 'bg-white text-slate-900 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                            <thead>
                                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                    <th className="px-5 py-3.5">Código</th>
                                    <th className="px-5 py-3.5">Descuento</th>
                                    <th className="px-5 py-3.5">Uso</th>
                                    <th className="px-5 py-3.5">Vigencia</th>
                                    <th className="px-5 py-3.5">Estado</th>
                                    <th className="px-5 py-3.5 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {filteredCupones.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-6 py-16 text-center">
                                            <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                                                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400">
                                                    <Ticket className="h-6 w-6" />
                                                </div>
                                                <h3 className="text-base font-semibold text-slate-900">
                                                    {cupones.length === 0
                                                        ? 'Aún no hay cupones'
                                                        : 'Sin resultados para este filtro'}
                                                </h3>
                                                <p className="text-sm text-slate-500">
                                                    {cupones.length === 0
                                                        ? 'Crea tu primer cupón para empezar a ofrecer descuentos a tus clientes.'
                                                        : 'Prueba con otro código o cambia el filtro de estado.'}
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCupones.map((cupon) => (
                                        <tr
                                            key={cupon.id}
                                            className={`transition hover:bg-slate-50/80 ${
                                                cupon.isExpired ? 'opacity-65' : ''
                                            }`}
                                        >
                                            {/* Código */}
                                            <td className="px-5 py-3.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(cupon.codigo)}
                                                    title="Copiar cupón"
                                                    className={`inline-flex items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 font-mono text-xs font-bold tracking-wide transition ${
                                                        copiedCode === cupon.codigo
                                                            ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                                                            : 'border-slate-300 bg-slate-100/80 text-slate-800 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700'
                                                    }`}
                                                >
                                                    {copiedCode === cupon.codigo ? (
                                                        <Check className="h-3.5 w-3.5" />
                                                    ) : (
                                                        <Copy className="h-3.5 w-3.5" />
                                                    )}
                                                    {cupon.codigo}
                                                </button>
                                            </td>

                                            {/* Descuento */}
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div
                                                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                                                            cupon.tipo === 'porcentaje'
                                                                ? 'bg-amber-50 text-amber-600'
                                                                : 'bg-emerald-50 text-emerald-600'
                                                        }`}
                                                    >
                                                        {cupon.tipo === 'porcentaje' ? (
                                                            <Percent className="h-4 w-4" />
                                                        ) : (
                                                            <DollarSign className="h-4 w-4" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900">
                                                            {cupon.tipo === 'porcentaje'
                                                                ? `${parseFloat(cupon.valor)}%`
                                                                : `S/ ${parseFloat(cupon.valor).toFixed(2)}`}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {cupon.tipo === 'porcentaje'
                                                                ? 'Porcentual'
                                                                : 'Monto fijo'}
                                                            {cupon.monto_minimo
                                                                ? ` • Mín. S/ ${parseFloat(cupon.monto_minimo).toFixed(2)}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Uso */}
                                            <td className="px-5 py-3.5">
                                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                                                    <Hash className="h-3.5 w-3.5 text-slate-400" />
                                                    <strong className="text-slate-900">{cupon.usos_actuales}</strong>
                                                    <span className="text-slate-400">
                                                        / {cupon.limite_usos || '∞'}
                                                    </span>
                                                </span>
                                            </td>

                                            {/* Vigencia */}
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-start gap-2 text-xs text-slate-600">
                                                    <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                    <div>
                                                        <p className="font-medium text-slate-700">
                                                            {formatDate(cupon.fecha_inicio) || 'Inicio inmediato'}
                                                        </p>
                                                        <p className="text-slate-400">
                                                            {cupon.fecha_fin
                                                                ? `Hasta ${formatDate(cupon.fecha_fin)}`
                                                                : 'Sin expiración'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Estado */}
                                            <td className="px-5 py-3.5">
                                                {cupon.isExpired ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                                        <AlertCircle className="h-3.5 w-3.5" />
                                                        Expirado
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                                                            cupon.activo
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-rose-50 text-rose-700'
                                                        }`}
                                                    >
                                                        {cupon.activo ? (
                                                            <Activity className="h-3.5 w-3.5" />
                                                        ) : (
                                                            <X className="h-3.5 w-3.5" />
                                                        )}
                                                        {cupon.activo ? 'Activo' : 'Inactivo'}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Acciones */}
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(cupon)}
                                                        title="Editar"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                                                    >
                                                        <Edit2 className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteConfirm(cupon.id)}
                                                        title="Eliminar"
                                                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition hover:bg-rose-600 hover:text-white"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Crear/Editar Cupón */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                                    <Ticket className="h-4 w-4" />
                                </div>
                                <div>
                                    <h5 className="text-base font-semibold text-slate-900">
                                        {isEditing ? 'Editar Cupón' : 'Nuevo Cupón Promocional'}
                                    </h5>
                                    <p className="text-xs text-slate-500">
                                        Configura el código, beneficio y vigencia de uso
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
                            <div className="space-y-5 overflow-y-auto px-6 py-5">
                                {/* Código */}
                                <div>
                                    <label htmlFor="cupon_codigo" className="mb-1.5 block text-sm font-medium text-slate-700">
                                        Código del cupón <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        id="cupon_codigo"
                                        type="text"
                                        value={form.codigo}
                                        onChange={(e) => setForm({ ...form, codigo: e.target.value.toUpperCase() })}
                                        placeholder="EJ: VERANO15"
                                        required
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm font-semibold tracking-wider text-slate-900 uppercase placeholder-slate-400 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                    />
                                    <p className="mt-1 text-xs text-slate-400">
                                        El código que los clientes ingresarán en el checkout.
                                    </p>
                                    {errors.codigo && <p className="mt-1 text-xs font-medium text-rose-600">{errors.codigo}</p>}
                                </div>

                                {/* Tipo y Valor */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="cupon_tipo" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Tipo de descuento <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">
                                                {form.tipo === 'porcentaje' ? (
                                                    <Percent className="h-4 w-4" />
                                                ) : (
                                                    <DollarSign className="h-4 w-4" />
                                                )}
                                            </span>
                                            <select
                                                id="cupon_tipo"
                                                value={form.tipo}
                                                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                                                required
                                                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                            >
                                                <option value="porcentaje">Porcentaje (%)</option>
                                                <option value="fijo">Monto Fijo (S/)</option>
                                            </select>
                                        </div>
                                        {errors.tipo && <p className="mt-1 text-xs font-medium text-rose-600">{errors.tipo}</p>}
                                    </div>

                                    <div>
                                        <label htmlFor="cupon_valor" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Valor del descuento <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            id="cupon_valor"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={form.valor}
                                            onChange={(e) => setForm({ ...form, valor: e.target.value })}
                                            placeholder={form.tipo === 'porcentaje' ? 'Ej: 15.00' : 'Ej: 50.00'}
                                            required
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        />
                                        {errors.valor && <p className="mt-1 text-xs font-medium text-rose-600">{errors.valor}</p>}
                                    </div>
                                </div>

                                {/* Condiciones y Límites */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="cupon_minimo" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Monto mínimo <span className="font-normal text-slate-400">(opcional)</span>
                                        </label>
                                        <div className="relative">
                                            <ShoppingCart className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <input
                                                id="cupon_minimo"
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                value={form.monto_minimo}
                                                onChange={(e) => setForm({ ...form, monto_minimo: e.target.value })}
                                                placeholder="0.00"
                                                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                            />
                                        </div>
                                        {errors.monto_minimo && (
                                            <p className="mt-1 text-xs font-medium text-rose-600">{errors.monto_minimo}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="cupon_limite" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Límite de usos <span className="font-normal text-slate-400">(opcional)</span>
                                        </label>
                                        <div className="relative">
                                            <Hash className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <input
                                                id="cupon_limite"
                                                type="number"
                                                min="1"
                                                value={form.limite_usos}
                                                onChange={(e) => setForm({ ...form, limite_usos: e.target.value })}
                                                placeholder="Ilimitado"
                                                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                            />
                                        </div>
                                        {errors.limite_usos && (
                                            <p className="mt-1 text-xs font-medium text-rose-600">{errors.limite_usos}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Fechas */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="cupon_inicio" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Fecha de inicio <span className="font-normal text-slate-400">(opcional)</span>
                                        </label>
                                        <input
                                            id="cupon_inicio"
                                            type="datetime-local"
                                            value={form.fecha_inicio}
                                            onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        />
                                        {errors.fecha_inicio && (
                                            <p className="mt-1 text-xs font-medium text-rose-600">{errors.fecha_inicio}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="cupon_fin" className="mb-1.5 block text-sm font-medium text-slate-700">
                                            Fecha de fin <span className="font-normal text-slate-400">(opcional)</span>
                                        </label>
                                        <input
                                            id="cupon_fin"
                                            type="datetime-local"
                                            value={form.fecha_fin}
                                            onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        />
                                        {errors.fecha_fin && (
                                            <p className="mt-1 text-xs font-medium text-rose-600">{errors.fecha_fin}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Switches */}
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition hover:border-slate-300 hover:bg-white">
                                        <input
                                            type="checkbox"
                                            checked={form.unico_por_cliente}
                                            onChange={(e) => setForm({ ...form, unico_por_cliente: e.target.checked })}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                                        />
                                        <span className="text-sm font-medium text-slate-800">1 solo uso por cliente</span>
                                    </label>

                                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition hover:border-slate-300 hover:bg-white">
                                        <input
                                            type="checkbox"
                                            checked={form.activo}
                                            onChange={(e) => setForm({ ...form, activo: e.target.checked })}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
                                        />
                                        <span className="text-sm font-medium text-slate-800">Cupón activo</span>
                                    </label>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-800 disabled:opacity-60"
                                >
                                    {processing ? 'Guardando...' : isEditing ? 'Actualizar Cupón' : 'Guardar Cupón'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirm Modal */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
                        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                            <Trash2 className="h-6 w-6" />
                        </div>
                        <h5 className="text-base font-semibold text-slate-900">¿Eliminar este cupón?</h5>
                        <p className="mt-1.5 text-sm text-slate-500">
                            Esta acción no se puede deshacer. El cupón ya no será válido para futuras compras.
                        </p>
                        <div className="mt-6 flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => setDeleteConfirm(null)}
                                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={executeDelete}
                                className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700"
                            >
                                Sí, eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
