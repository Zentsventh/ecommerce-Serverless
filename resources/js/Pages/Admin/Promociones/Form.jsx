import React, { useMemo, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    Check,
    Info,
    Package,
    Percent,
    Save,
    Search,
    Tag,
    Ticket,
} from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';

export default function Form({ promocion, productos = [] }) {
    const isEdit = !!promocion;

    const initialProductIds = useMemo(
        () => (isEdit && promocion?.productos ? promocion.productos.map((p) => p.id) : []),
        [isEdit, promocion]
    );

    const [productSearch, setProductSearch] = useState('');
    const [productFilter, setProductFilter] = useState('todos'); // todos | seleccionados | disponibles

    const { data, setData, post, put, processing, errors } = useForm({
        nombre: promocion?.nombre || '',
        tipo_descuento: promocion?.tipo_descuento || 'porcentaje',
        valor_descuento: promocion?.valor_descuento ?? '',
        fecha_inicio: promocion?.fecha_inicio ? promocion.fecha_inicio.split('T')[0] : '',
        fecha_fin: promocion?.fecha_fin ? promocion.fecha_fin.split('T')[0] : '',
        activa: promocion ? Boolean(promocion.activa) : true,
        combinable_coupon: Boolean(promocion?.combinable_coupon ?? false),
        productos: initialProductIds,
    });

    const selectedSet = useMemo(() => new Set(data.productos), [data.productos]);

    const filteredProducts = useMemo(() => {
        const q = productSearch.trim().toLowerCase();
        return productos.filter((prod) => {
            const isSelected = selectedSet.has(prod.id);
            if (productFilter === 'seleccionados' && !isSelected) return false;
            if (productFilter === 'disponibles' && isSelected) return false;

            if (!q) return true;
            const nombre = (prod.nombre || '').toLowerCase();
            const sku = (prod.sku_base || '').toLowerCase();
            const marca = (prod.marca?.nombre || '').toLowerCase();
            return nombre.includes(q) || sku.includes(q) || marca.includes(q);
        });
    }, [productos, productSearch, productFilter, selectedSet]);

    const toggleProduct = (productId) => {
        const next = selectedSet.has(productId)
            ? data.productos.filter((id) => id !== productId)
            : [...data.productos, productId];
        setData('productos', next);
    };

    const selectVisible = () => {
        const merged = new Set(data.productos);
        filteredProducts.forEach((p) => merged.add(p.id));
        setData('productos', Array.from(merged));
    };

    const clearSelection = () => {
        setData('productos', []);
    };

    const submit = (e) => {
        e.preventDefault();
        if (isEdit) {
            put(`/admin/promociones/${promocion.id}`);
        } else {
            post('/admin/promociones');
        }
    };

    const formattedDiscount = useMemo(() => {
        const val = parseFloat(data.valor_descuento);
        if (Number.isNaN(val)) return data.tipo_descuento === 'porcentaje' ? '0%' : 'S/ 0.00';
        return data.tipo_descuento === 'porcentaje'
            ? `${val % 1 === 0 ? val : val.toFixed(2)}%`
            : `S/ ${val.toFixed(2)}`;
    }, [data.tipo_descuento, data.valor_descuento]);

    const formatDateLabel = (isoDate) => {
        if (!isoDate) return null;
        const [y, m, d] = isoDate.split('-');
        return y && m && d ? `${d}/${m}/${y}` : isoDate;
    };

    return (
        <AdminLayout logoUrl={null}>
            <Head title={isEdit ? 'Editar Promoción' : 'Nueva Promoción'} />

            <div className="mx-auto max-w-6xl space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                {isEdit ? 'Editar Promoción' : 'Nueva Promoción'}
                            </h1>
                            {isEdit && (
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                                    #{promocion.id}
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-slate-500">
                            Configura el descuento, vigencia y catálogo de productos incluidos en la campaña.
                        </p>
                    </div>

                    <Link
                        href="/admin/promociones"
                        className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4 text-slate-500" />
                        Volver a Promociones
                    </Link>
                </div>

                {/* Rule Callout */}
                <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm text-blue-900">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>
                        Se aplica automáticamente el <strong>mejor precio vigente por producto</strong>; las promociones no se acumulan entre sí.
                    </span>
                </div>

                <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left Column */}
                    <div className="space-y-6 lg:col-span-7">
                        {/* Card 1: General Info & Discount */}
                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                            <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                    <Tag className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-semibold text-slate-900">Detalles del Descuento</h2>
                                    <p className="text-xs text-slate-500">Nombre comercial, tipo de rebaja y rango de fechas</p>
                                </div>
                            </div>

                            <div className="space-y-5">
                                <div>
                                    <label htmlFor="nombre" className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Nombre de la Promoción <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        id="nombre"
                                        type="text"
                                        value={data.nombre}
                                        onChange={(e) => setData('nombre', e.target.value)}
                                        placeholder="Ej. Equipamiento Profesional de Taller"
                                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        required
                                    />
                                    {errors.nombre && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.nombre}</p>}
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="tipo_descuento" className="mb-1.5 block text-sm font-semibold text-slate-700">
                                            Tipo de Descuento <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            id="tipo_descuento"
                                            value={data.tipo_descuento}
                                            onChange={(e) => setData('tipo_descuento', e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        >
                                            <option value="porcentaje">Porcentaje (%)</option>
                                            <option value="fijo">Monto Fijo (S/)</option>
                                        </select>
                                        {errors.tipo_descuento && (
                                            <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.tipo_descuento}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="valor_descuento" className="mb-1.5 block text-sm font-semibold text-slate-700">
                                            Valor del Descuento <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-slate-400">
                                                {data.tipo_descuento === 'porcentaje' ? '%' : 'S/'}
                                            </span>
                                            <input
                                                id="valor_descuento"
                                                type="number"
                                                min="0"
                                                max={data.tipo_descuento === 'porcentaje' ? 100 : 100000}
                                                step="0.01"
                                                value={data.valor_descuento}
                                                onChange={(e) => setData('valor_descuento', e.target.value)}
                                                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm font-medium text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                                required
                                            />
                                        </div>
                                        {errors.valor_descuento && (
                                            <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.valor_descuento}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor="fecha_inicio" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                            Fecha de Inicio
                                        </label>
                                        <input
                                            id="fecha_inicio"
                                            type="date"
                                            value={data.fecha_inicio}
                                            onChange={(e) => setData('fecha_inicio', e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        />
                                        {errors.fecha_inicio && (
                                            <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.fecha_inicio}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label htmlFor="fecha_fin" className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                            Fecha de Fin
                                        </label>
                                        <input
                                            id="fecha_fin"
                                            type="date"
                                            value={data.fecha_fin}
                                            onChange={(e) => setData('fecha_fin', e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                        />
                                        {errors.fecha_fin && (
                                            <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.fecha_fin}</p>
                                        )}
                                    </div>
                                </div>
                                <p className="text-xs text-slate-400">
                                    Si dejas las fechas vacías, la promoción permanecerá vigente mientras esté activa.
                                </p>
                            </div>
                        </div>

                        {/* Card 2: Product Selector */}
                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                            <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                                        <Package className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-semibold text-slate-900">Productos en la Promoción</h2>
                                        <p className="text-xs text-slate-500">
                                            {data.productos.length} de {productos.length} seleccionados
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={selectVisible}
                                        disabled={filteredProducts.length === 0}
                                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                                    >
                                        Seleccionar visibles
                                    </button>
                                    <button
                                        type="button"
                                        onClick={clearSelection}
                                        disabled={data.productos.length === 0}
                                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-40"
                                    >
                                        Limpiar
                                    </button>
                                </div>
                            </div>

                            {/* Search & Filter */}
                            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                                <div className="relative flex-1">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={productSearch}
                                        onChange={(e) => setProductSearch(e.target.value)}
                                        placeholder="Buscar por nombre, SKU o marca..."
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                                    />
                                </div>

                                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                                    {[
                                        { key: 'todos', label: 'Todos' },
                                        { key: 'seleccionados', label: `Marcados (${data.productos.length})` },
                                        { key: 'disponibles', label: 'Sin marcar' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setProductFilter(tab.key)}
                                            className={`rounded-md px-2.5 py-1.5 transition ${
                                                productFilter === tab.key
                                                    ? 'bg-white text-slate-900 shadow-xs'
                                                    : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Scrollable Product List */}
                            <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                                {filteredProducts.length > 0 ? (
                                    filteredProducts.map((prod) => {
                                        const isSelected = selectedSet.has(prod.id);
                                        return (
                                            <label
                                                key={prod.id}
                                                htmlFor={`prod_${prod.id}`}
                                                className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition ${
                                                    isSelected ? 'bg-blue-50/60 hover:bg-blue-50' : 'hover:bg-slate-50'
                                                }`}
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <input
                                                        type="checkbox"
                                                        id={`prod_${prod.id}`}
                                                        checked={isSelected}
                                                        onChange={() => toggleProduct(prod.id)}
                                                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-slate-800">
                                                            {prod.nombre}
                                                        </p>
                                                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                                            {prod.sku_base && <span className="font-mono">{prod.sku_base}</span>}
                                                            {prod.marca?.nombre && <span>• {prod.marca.nombre}</span>}
                                                        </div>
                                                    </div>
                                                </div>

                                                {isSelected && (
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                                                        <Check className="h-3 w-3" />
                                                        Incluido
                                                    </span>
                                                )}
                                            </label>
                                        );
                                    })
                                ) : (
                                    <div className="px-4 py-10 text-center text-sm text-slate-400">
                                        No se encontraron productos con ese filtro.
                                    </div>
                                )}
                            </div>
                            {errors.productos && <p className="mt-2 text-xs font-medium text-rose-600">{errors.productos}</p>}
                        </div>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-6 lg:col-span-5">
                        {/* Card 3: Rules & Status */}
                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                            <h2 className="mb-4 text-base font-semibold text-slate-900">Estado y Reglas</h2>

                            <div className="space-y-3">
                                <label
                                    htmlFor="activa"
                                    className={`flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 transition ${
                                        data.activa
                                            ? 'border-emerald-200 bg-emerald-50/50'
                                            : 'border-slate-200 bg-slate-50/60'
                                    }`}
                                >
                                    <div>
                                        <span className="block text-sm font-semibold text-slate-900">Promoción Activa</span>
                                        <span className="mt-0.5 block text-xs text-slate-500">
                                            Aplica el descuento en tienda web y punto de venta según vigencia.
                                        </span>
                                    </div>
                                    <input
                                        type="checkbox"
                                        id="activa"
                                        checked={data.activa}
                                        onChange={(e) => setData('activa', e.target.checked)}
                                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                    />
                                </label>
                                {errors.activa && <p className="text-xs font-medium text-rose-600">{errors.activa}</p>}

                                <label
                                    htmlFor="combinable_coupon"
                                    className={`flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 transition ${
                                        data.combinable_coupon
                                            ? 'border-blue-200 bg-blue-50/50'
                                            : 'border-slate-200 bg-slate-50/60'
                                    }`}
                                >
                                    <div>
                                        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                                            <Ticket className="h-3.5 w-3.5 text-blue-600" />
                                            Combinable con cupones
                                        </span>
                                        <span className="mt-0.5 block text-xs text-slate-500">
                                            Permitir aplicar cupones adicionales sobre esta promoción.
                                        </span>
                                    </div>
                                    <input
                                        type="checkbox"
                                        id="combinable_coupon"
                                        checked={data.combinable_coupon}
                                        onChange={(e) => setData('combinable_coupon', e.target.checked)}
                                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                </label>
                            </div>
                        </div>

                        {/* Card 4: Live Summary & Submit */}
                        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:sticky lg:top-6">
                            <div className="mb-4 flex items-center justify-between">
                                <h2 className="text-base font-semibold text-slate-900">Resumen de Campaña</h2>
                                <span
                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                        data.activa
                                            ? 'bg-emerald-100 text-emerald-700'
                                            : 'bg-slate-100 text-slate-600'
                                    }`}
                                >
                                    {data.activa ? 'Activa' : 'Inactiva'}
                                </span>
                            </div>

                            <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <span className="text-slate-500">Nombre</span>
                                    <span className="text-right font-semibold text-slate-900">
                                        {data.nombre || 'Sin nombre'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-slate-500">Descuento</span>
                                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-xs font-bold text-white">
                                        <Percent className="h-3 w-3" />
                                        -{formattedDiscount}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-slate-500">Vigencia</span>
                                    <span className="font-medium text-slate-800">
                                        {data.fecha_inicio || data.fecha_fin
                                            ? `${formatDateLabel(data.fecha_inicio) || 'Hoy'} → ${formatDateLabel(data.fecha_fin) || 'Sin fin'}`
                                            : 'Indefinida'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-slate-500">Cupones extra</span>
                                    <span className="font-medium text-slate-800">
                                        {data.combinable_coupon ? 'Permitidos' : 'No permitidos'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-2.5">
                                    <span className="text-slate-500">Productos incluidos</span>
                                    <span className="font-bold text-slate-900">
                                        {data.productos.length} producto{data.productos.length === 1 ? '' : 's'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                                <Link
                                    href="/admin/promociones"
                                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                    Cancelar
                                </Link>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <Save className="h-4 w-4" />
                                    {processing
                                        ? 'Guardando...'
                                        : isEdit
                                          ? 'Actualizar Promoción'
                                          : 'Guardar Promoción'}
                                </button>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
