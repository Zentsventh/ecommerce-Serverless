import React, { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
    XAxis,
    YAxis,
} from 'recharts';
import {
    CheckCircle2,
    ChevronDown,
    DollarSign,
    FileSpreadsheet,
    FileText,
    Package,
    Receipt,
    Repeat,
} from 'lucide-react';

const CHART_COLORS = ['#004797', '#1d63b8', '#3b82f6', '#60a5fa', '#93c5fd', '#002d62'];

const tooltipStyle = {
    background: 'var(--mac-surface-elevated)',
    border: '1px solid var(--mac-border-strong)',
    borderRadius: '10px',
    color: 'var(--mac-text-primary)',
    boxShadow: 'var(--mac-shadow-popover)',
    padding: '10px 13px',
    fontSize: '12.5px',
};

const truncateLabel = (value, max = 22) => {
    const str = String(value || '');
    return str.length > max ? `${str.slice(0, max - 1)}…` : str;
};

function KpiCard({ label, value, subValue, icon: Icon }) {
    return (
        <div className="mac-kpi-card">
            <div className="mac-kpi-top">
                <span className="mac-kpi-label">{label}</span>
                <span className="mac-kpi-icon">
                    <Icon size={17} strokeWidth={1.9} />
                </span>
            </div>
            <div>
                <div className="mac-kpi-value">{value}</div>
                {subValue && <div className="mac-kpi-sub" style={{ marginTop: 4 }}>{subValue}</div>}
            </div>
        </div>
    );
}

function CardHead({ title, subtitle, right }) {
    return (
        <div className="mac-card-head">
            <div>
                <h2 className="mac-card-title">{title}</h2>
                {subtitle && <p className="mac-card-subtitle">{subtitle}</p>}
            </div>
            {right}
        </div>
    );
}

function StatRow({ label, value, color, percentage }) {
    return (
        <div className="mac-stat-row">
            <div className="mac-stat-row-label">
                <span
                    style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: color,
                        flexShrink: 0,
                    }}
                />
                <span title={label}>{label}</span>
            </div>
            <div className="mac-stat-row-val">
                <span>{value}</span>
                {percentage !== undefined && <span className="mac-pct-pill">{percentage}%</span>}
            </div>
        </div>
    );
}

export default function Index({
    metricErrors = [],
    failedMetrics = [],
    chartVentas = [],
    chartEstados = [],
    topProductos = [],
    kpis = {},
    retention = {},
    productProfit = [],
    returnRates = [],
    categoryAnalysis = [],
    cartAbandonment = {},
    channelComparison = {},
    geographicHeatmap = [],
    peakHoursHeatmap = {},
    storefrontActivity = null,
}) {
    const [showDetails, setShowDetails] = useState(false);
    const kpisAvailable = !failedMetrics.includes('kpis') && Boolean(kpis);
    const retentionAvailable = !failedMetrics.includes('retention') && Boolean(retention);
    const cartAvailable = !failedMetrics.includes('cartAbandonment') && Boolean(cartAbandonment);
    const channelsAvailable = !failedMetrics.includes('channelComparison') && Boolean(channelComparison);
    const safeKpis = {
        ingresosBrutos: kpis?.ingresosBrutos,
        reembolsosConfirmados: kpis?.reembolsosConfirmados,
        ventasNetas: kpis?.ventasNetas,
        pedidosMes: kpis?.pedidosMes,
        ticketPromedio: kpis?.ticketPromedio,
    };
    const safeRetention = {
        repeatRate: retention?.repeatRate,
        clv: retention?.clv,
    };
    const safeCart = {
        totalCarts: cartAbandonment?.totalCarts,
        abandoned: cartAbandonment?.abandoned,
        rate: cartAbandonment?.rate,
    };
    const safeChannel = {
        web: { total: channelComparison?.web?.total, pct: channelComparison?.web?.pct },
        pos: { total: channelComparison?.pos?.total, pct: channelComparison?.pos?.pct },
    };
    const formatMoney = (value) => value == null ? 'No disponible' : `S/ ${fmt(value)}`;

    const fmt = (n) =>
        Number(n || 0).toLocaleString('es-PE', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const channelData = [
        { name: 'Tienda Web', value: safeChannel.web.total, pct: safeChannel.web.pct },
        { name: 'Punto de Venta', value: safeChannel.pos.total, pct: safeChannel.pos.pct },
    ];

    const allHourCounts = Object.values(peakHoursHeatmap || {}).flat();
    const maxHour = Math.max(1, ...allHourCounts);
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

    const thematicEstados = useMemo(
        () =>
            chartEstados.map((st, i) => ({
                ...st,
                color: CHART_COLORS[i % CHART_COLORS.length],
            })),
        [chartEstados]
    );

    const totalOrdersCount = useMemo(
        () => thematicEstados.reduce((acc, item) => acc + Number(item.value || 0), 0),
        [thematicEstados]
    );

    return (
        <AdminLayout title="Reportes y analíticas">
            <Head title="Analíticas" />

            <div className="mac-analytics">
                {metricErrors.length > 0 && (
                    <div className="panel-flash" role="status" style={{ marginBottom: 0 }}>
                        <span>
                            Algunas métricas no pudieron cargarse. Intenta actualizar la página.
                        </span>
                    </div>
                )}

                {/* Executive Page Header */}
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Reportes y Analíticas</h1>
                            {totalOrdersCount > 0 && (
                                <span className="mac-count-badge">{totalOrdersCount} operaciones</span>
                            )}
                        </div>
                        <p className="mac-page-subtitle">
                            Ventas y actividad del negocio.
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <a
                            href="/admin/pedidos/exportar-excel"
                            className="mac-btn"
                            title="Descargar reporte consolidado en Excel"
                        >
                            <FileSpreadsheet size={15} strokeWidth={1.85} />
                            <span>Exportar Excel</span>
                        </a>
                        <a
                            href="/admin/pedidos/exportar-pdf"
                            className="mac-btn mac-btn--primary"
                            title="Descargar reporte ejecutivo en PDF"
                        >
                            <FileText size={15} strokeWidth={1.85} />
                            <span>Reporte PDF</span>
                        </a>
                    </div>
                </header>

                {/* KPI Strip */}
                <section className="mac-kpi-grid" aria-label="Indicadores principales">
                    <KpiCard
                        label="Ingresos registrados"
                        value={kpisAvailable ? formatMoney(safeKpis.ingresosBrutos) : 'No disponible'}
                        subValue="Web + POS · antes de reembolsos"
                        icon={DollarSign}
                    />
                    <KpiCard
                        label="Reembolsos confirmados"
                        value={kpisAvailable ? formatMoney(safeKpis.reembolsosConfirmados) : 'No disponible'}
                        subValue="Devoluciones confirmadas de pedidos web"
                        icon={Repeat}
                    />
                    <KpiCard
                        label="Ventas netas registradas"
                        value={kpisAvailable ? formatMoney(safeKpis.ventasNetas) : 'No disponible'}
                        subValue="Ingresos registrados menos reembolsos; no es utilidad"
                        icon={DollarSign}
                    />
                    <KpiCard
                        label="Pedidos del mes"
                        value={kpisAvailable ? safeKpis.pedidosMes : 'No disponible'}
                        subValue="Pedidos web · todos los estados"
                        icon={Package}
                    />
                    <KpiCard
                        label="Ticket promedio"
                        value={kpisAvailable ? formatMoney(safeKpis.ticketPromedio) : 'No disponible'}
                        subValue="Pedidos web pagados · este mes"
                        icon={Receipt}
                    />
                    <KpiCard
                        label="Tasa de repetición"
                        value={retentionAvailable ? `${safeRetention.repeatRate}%` : 'No disponible'}
                        subValue={retentionAvailable ? `Clientes web · histórico | CLV: ${formatMoney(safeRetention.clv)}` : 'No se pudo calcular la métrica'}
                        icon={Repeat}
                    />
                </section>

                <section className="mac-card" aria-label="Actividad de la tienda durante los últimos 30 días">
                    <CardHead title="Actividad de la tienda · Últimos 30 días" subtitle="Conteos agregados de acciones, sin términos de búsqueda ni datos de clientes. Las visitas repetidas pueden contarse más de una vez; no representan una tasa de abandono. Los pagos aplicados se cuentan por la última actualización del pago." />
                    {storefrontActivity === null ? <p>No disponible. Aplica las migraciones para activar estos conteos.</p> : <div className="mac-kpi-grid">
                        {[['search', 'Búsquedas'], ['search_empty', 'Búsquedas sin resultados'], ['filters', 'Consultas con filtros'], ['cart_add', 'Adiciones al carrito'], ['checkout_start', 'Ingresos al checkout'], ['checkout_review', 'Revisión de entrega'], ['checkout_payment', 'Paso de pago'], ['paid_orders', 'Pedidos con pago aplicado']].map(([key, label]) => <KpiCard key={key} label={label} value={key === 'paid_orders' && storefrontActivity[key] == null ? 'No disponible' : Number(storefrontActivity[key] || 0)} icon={key === 'cart_add' ? Package : Receipt} />)}
                    </div>}
                </section>

                {/* Row 1: Revenue Trend + Order Status Distribution */}
                <div className="mac-bento-main">
                    <section className="mac-card">
                        <CardHead
                            title="Evolución de Ventas · Últimos 6 Meses"
                            subtitle="Ingresos registrados de web + POS, antes de reembolsos; no representan utilidad"
                        />
                        <div style={{ height: 276 }}>
                            {failedMetrics.includes('chartVentas') ? (
                                <div className="mac-empty-state"><p className="mac-empty-desc">No disponible</p></div>
                            ) : (
                            <ResponsiveContainer>
                                <AreaChart
                                    data={chartVentas}
                                    margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
                                >
                                    <defs>
                                        <linearGradient id="kimoraSalesGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#004797" stopOpacity={0.22} />
                                            <stop offset="100%" stopColor="#004797" stopOpacity={0.01} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid stroke="var(--mac-chart-grid)" vertical={false} />
                                    <XAxis
                                        dataKey="mes"
                                        stroke="var(--mac-text-tertiary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        dy={8}
                                    />
                                    <YAxis
                                        stroke="var(--mac-text-tertiary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        dx={-6}
                                        tickFormatter={(v) =>
                                            v >= 1000 ? `S/${(v / 1000).toFixed(0)}k` : `S/${v}`
                                        }
                                    />
                                    <RechartsTooltip
                                        contentStyle={tooltipStyle}
                                        formatter={(v) => [`S/ ${fmt(v)}`, 'Ingresos registrados']}
                                        cursor={{ stroke: 'rgba(0, 71, 151, 0.18)', strokeWidth: 1.5 }}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="total"
                                        stroke="#004797"
                                        strokeWidth={2.5}
                                        fill="url(#kimoraSalesGrad)"
                                        dot={{ r: 3.5, fill: 'var(--mac-surface-solid)', stroke: '#004797', strokeWidth: 2 }}
                                        activeDot={{ r: 5.5, fill: '#004797', stroke: '#ffffff', strokeWidth: 2 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                            )}
                        </div>
                    </section>

                    <section className="mac-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <CardHead
                            title="Estado de Pedidos"
                            subtitle="Pedidos web de todo el historial"
                        />
                        <div style={{ height: 185 }}>
                            {failedMetrics.includes('chartEstados') ? (
                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                    No disponible
                                </div>
                            ) : thematicEstados.length > 0 ? (
                                <ResponsiveContainer>
                                    <PieChart>
                                        <Pie
                                            data={thematicEstados}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={56}
                                            outerRadius={80}
                                            paddingAngle={2.5}
                                            dataKey="value"
                                            stroke="var(--mac-surface-solid)"
                                            strokeWidth={2}
                                        >
                                            {thematicEstados.map((entry, i) => (
                                                <Cell key={i} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip contentStyle={tooltipStyle} />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                    Sin pedidos registrados
                                </div>
                            )}
                        </div>

                        <div className="mac-stat-list" style={{ marginTop: 10 }}>
                            {thematicEstados.map((e, i) => (
                                <StatRow
                                    key={i}
                                    label={e.name}
                                    value={e.value}
                                    color={e.color}
                                    percentage={
                                        totalOrdersCount > 0
                                            ? Math.round((Number(e.value || 0) / totalOrdersCount) * 100)
                                            : undefined
                                    }
                                />
                            ))}
                        </div>
                    </section>
                </div>

                <button type="button" className="panel-details-toggle" onClick={() => setShowDetails((value) => !value)} aria-expanded={showDetails}>
                    <span>{showDetails ? 'Ocultar análisis detallado' : 'Ver análisis detallado'}</span>
                    <ChevronDown size={16} className={showDetails ? 'is-open' : ''} />
                </button>
                {showDetails && <div className="panel-analysis-details">
                {/* Row 2: Product Revenue + Category Revenue */}
                <div className="mac-bento-two">
                    <section className="mac-card">
                        <CardHead
                            title="Ingresos por Producto"
                            subtitle="Top 5 de ingresos brutos registrados; antes de reembolsos, no utilidad"
                        />
                        <div style={{ height: 236 }}>
                            {failedMetrics.includes('productProfit') ? (
                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                    No disponible
                                </div>
                            ) : <ResponsiveContainer>
                                <BarChart
                                    data={productProfit}
                                    layout="vertical"
                                    margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
                                >
                                    <CartesianGrid stroke="var(--mac-chart-grid)" horizontal={false} />
                                    <XAxis
                                        type="number"
                                        stroke="var(--mac-text-tertiary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        tickFormatter={(v) =>
                                            v >= 1000 ? `S/${(v / 1000).toFixed(0)}k` : `S/${v}`
                                        }
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="nombre"
                                        stroke="var(--mac-text-secondary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        width={145}
                                        tickFormatter={(v) => truncateLabel(v, 22)}
                                    />
                                    <RechartsTooltip
                                        contentStyle={tooltipStyle}
                                        formatter={(v) => [`S/ ${fmt(v)}`, 'Ingresos']}
                                        cursor={{ fill: 'var(--mac-surface-hover)' }}
                                    />
                                    <Bar dataKey="profit" radius={[0, 5, 5, 0]} barSize={18}>
                                        {productProfit.map((_, i) => (
                                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>}
                        </div>
                    </section>

                    <section className="mac-card">
                        <CardHead
                            title="Categorías por Ingresos"
                            subtitle="Líneas con mayor volumen de ventas completadas"
                        />
                        <div style={{ height: 236 }}>
                            {failedMetrics.includes('categoryAnalysis') ? (
                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                    No disponible
                                </div>
                            ) : <ResponsiveContainer>
                                <BarChart
                                    data={categoryAnalysis}
                                    margin={{ top: 4, right: 8, left: -12, bottom: 0 }}
                                >
                                    <defs>
                                        <linearGradient id="kimoraCatGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#004797" stopOpacity={1} />
                                            <stop offset="100%" stopColor="#1d63b8" stopOpacity={0.78} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid stroke="var(--mac-chart-grid)" vertical={false} />
                                    <XAxis
                                        dataKey="nombre"
                                        stroke="var(--mac-text-tertiary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        dy={8}
                                        tickFormatter={(v) => truncateLabel(v, 14)}
                                    />
                                    <YAxis
                                        stroke="var(--mac-text-tertiary)"
                                        fontSize={11.5}
                                        tickLine={false}
                                        axisLine={false}
                                        dx={-6}
                                        tickFormatter={(v) =>
                                            v >= 1000 ? `S/${(v / 1000).toFixed(0)}k` : `S/${v}`
                                        }
                                    />
                                    <RechartsTooltip
                                        contentStyle={tooltipStyle}
                                        formatter={(v) => [`S/ ${fmt(v)}`, 'Ingresos']}
                                        cursor={{ fill: 'var(--mac-surface-hover)' }}
                                    />
                                    <Bar dataKey="ingresos" fill="url(#kimoraCatGrad)" radius={[5, 5, 0, 0]} barSize={32} />
                                </BarChart>
                            </ResponsiveContainer>}
                        </div>
                    </section>
                </div>

                {/* Row 3: Channels + Abandonment + Returns */}
                <div className="mac-bento-three">
                    <section className="mac-card">
                        <CardHead title="Canales de Venta" subtitle="Participación Web vs. POS" />
                        <div style={{ height: 160 }}>
                            {channelsAvailable ? <ResponsiveContainer>
                                <PieChart>
                                    <Pie
                                        data={channelData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={48}
                                        outerRadius={68}
                                        paddingAngle={2.5}
                                        dataKey="value"
                                        stroke="var(--mac-surface-solid)"
                                        strokeWidth={2}
                                    >
                                        <Cell fill="#004797" />
                                        <Cell fill="#60a5fa" />
                                    </Pie>
                                    <RechartsTooltip contentStyle={tooltipStyle} formatter={(v) => [`S/ ${fmt(v)}`]} />
                                </PieChart>
                            </ResponsiveContainer> : (
                                <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                    No disponible
                                </div>
                            )}
                        </div>
                        <div className="mac-stat-list" style={{ marginTop: 10 }}>
                            <StatRow
                                label="Tienda Web"
                                value={channelsAvailable ? formatMoney(safeChannel.web.total) : 'No disponible'}
                                color="#004797"
                                percentage={channelsAvailable ? safeChannel.web.pct : undefined}
                            />
                            <StatRow
                                label="Punto de Venta"
                                value={channelsAvailable ? formatMoney(safeChannel.pos.total) : 'No disponible'}
                                color="#60a5fa"
                                percentage={channelsAvailable ? safeChannel.pos.pct : undefined}
                            />
                        </div>
                    </section>

                    <section className="mac-card">
                        <CardHead title="Carritos sin Convertir" subtitle="Tasa de abandono en checkout" />
                        {cartAvailable ? <div style={{ display: 'grid', placeItems: 'center', padding: '14px 0 18px' }}>
                            <div
                                style={{
                                    width: 104,
                                    height: 104,
                                    borderRadius: '50%',
                                    background: `conic-gradient(#004797 ${safeCart.rate}%, var(--mac-input-bg) 0)`,
                                    display: 'grid',
                                    placeItems: 'center',
                                }}
                            >
                                <div
                                    style={{
                                        width: 82,
                                        height: 82,
                                        borderRadius: '50%',
                                        background: 'var(--mac-surface-solid)',
                                        display: 'grid',
                                        placeItems: 'center',
                                    }}
                                >
                                    <span style={{ fontSize: 21, fontWeight: 700, color: 'var(--mac-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                                        {safeCart.rate}%
                                    </span>
                                </div>
                            </div>
                        </div> : <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--mac-text-tertiary)', fontSize: 13 }}>No disponible</div>}
                        {cartAvailable && <div className="mac-stat-list">
                            <StatRow label="Carritos iniciados" value={safeCart.totalCarts} color="var(--mac-text-quaternary)" />
                            <StatRow label="Sin completar" value={safeCart.abandoned} color="#004797" />
                        </div>}
                    </section>

                    <section className="mac-card">
                        <CardHead title="Reembolsos" subtitle="Pedidos reembolsados sobre pedidos cobrados o reembolsados" />
                        {failedMetrics.includes('returnRates') ? (
                            <div style={{ display: 'grid', placeItems: 'center', height: 190, color: 'var(--mac-text-tertiary)', fontSize: 13 }}>
                                No disponible
                            </div>
                        ) : returnRates.length > 0 ? (
                            <div className="mac-stat-list">
                                {returnRates.map((r, i) => (
                                    <StatRow
                                        key={i}
                                        label={r.nombre}
                                        value={`${r.devoluciones} pedidos`}
                                        color={CHART_COLORS[i % CHART_COLORS.length]}
                                        percentage={r.porcentaje}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 190, gap: 8, color: 'var(--mac-text-tertiary)' }}>
                                <span className="mac-kpi-icon" style={{ width: 40, height: 40, borderRadius: 11 }}>
                                    <CheckCircle2 size={20} />
                                </span>
                                <span style={{ fontSize: 13, fontWeight: 550, color: 'var(--mac-text-secondary)' }}>
                                    Sin reembolsos confirmados
                                </span>
                            </div>
                        )}
                    </section>
                </div>

                {/* Top Products Table */}
                <section className="mac-table-surface">
                    <div style={{ padding: '18px 20px 12px' }}>
                        <h2 className="mac-card-title">Ranking de Productos Más Vendidos</h2>
                        <p className="mac-card-subtitle">Volumen de unidades despachadas e ingresos generados</p>
                    </div>
                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th style={{ width: 64 }}>Pos.</th>
                                    <th>Producto</th>
                                    <th style={{ textAlign: 'right' }}>Unidades</th>
                                    <th style={{ textAlign: 'right' }}>Ingresos</th>
                                </tr>
                            </thead>
                            <tbody>
                                {failedMetrics.includes('topProductos') ? (
                                    <tr>
                                        <td colSpan={4} style={{ padding: '32px', textAlign: 'center', color: 'var(--mac-text-tertiary)' }}>
                                            No disponible
                                        </td>
                                    </tr>
                                ) : topProductos.length > 0 ? (
                                    topProductos.map((prod, i) => (
                                        <tr key={i}>
                                            <td className="mac-col-id">
                                                <span
                                                    style={{
                                                        display: 'inline-grid',
                                                        placeItems: 'center',
                                                        width: 24,
                                                        height: 24,
                                                        borderRadius: 6,
                                                        fontSize: 11.5,
                                                        fontWeight: 650,
                                                        background: i < 3 ? 'var(--mac-accent)' : 'var(--mac-input-bg)',
                                                        color: i < 3 ? '#ffffff' : 'var(--mac-text-secondary)',
                                                    }}
                                                >
                                                    {i + 1}
                                                </span>
                                            </td>
                                            <td style={{ fontWeight: 550 }}>{prod.nombre}</td>
                                            <td className="mac-col-num">
                                                <span className="mac-pct-pill">{prod.ventas} und.</span>
                                            </td>
                                            <td className="mac-col-num" style={{ fontWeight: 600 }}>
                                                S/ {fmt(prod.ingresos)}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} style={{ padding: '32px', textAlign: 'center', color: 'var(--mac-text-tertiary)' }}>
                                            No hay datos de productos vendidos en este periodo.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Peak Hours Heatmap */}
                <section className="mac-card">
                    <CardHead
                        title="Mapa de Calor · Horarios de Mayor Demanda"
                        subtitle="Frecuencia de pedidos completados por día de la semana y franja horaria"
                    />
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '3px', textAlign: 'center' }}>
                            <thead>
                                <tr>
                                    <th style={{ padding: '6px 10px', fontSize: 11, color: 'var(--mac-text-tertiary)', fontWeight: 600, textAlign: 'left' }}>
                                        Día
                                    </th>
                                    {Array.from({ length: 24 }, (_, i) => (
                                        <th key={i} style={{ padding: '6px 2px', fontSize: 10.5, color: 'var(--mac-text-tertiary)', fontWeight: 500 }}>
                                            {i.toString().padStart(2, '0')}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(peakHoursHeatmap || {}).map(([dayIdx, hours]) => (
                                    <tr key={dayIdx}>
                                        <td style={{ padding: '6px 10px', fontSize: 12, color: 'var(--mac-text-secondary)', fontWeight: 550, textAlign: 'left', whiteSpace: 'nowrap' }}>
                                            {dayNames[dayIdx - 1] || ''}
                                        </td>
                                        {(hours || []).map((cnt, h) => {
                                            const intensity = maxHour > 0 ? cnt / maxHour : 0;
                                            return (
                                                <td
                                                    key={h}
                                                    style={{
                                                        padding: '5px 2px',
                                                        fontSize: 10.5,
                                                        borderRadius: 5,
                                                        minWidth: 25,
                                                        fontVariantNumeric: 'tabular-nums',
                                                        background:
                                                            intensity > 0
                                                                ? `rgba(0, 71, 151, ${(0.14 + intensity * 0.86).toFixed(2)})`
                                                                : 'var(--mac-input-bg)',
                                                        color:
                                                            intensity > 0.45
                                                                ? '#ffffff'
                                                                : intensity > 0
                                                                  ? 'var(--mac-accent)'
                                                                  : 'var(--mac-text-quaternary)',
                                                        fontWeight: intensity > 0 ? 600 : 400,
                                                    }}
                                                >
                                                    {cnt > 0 ? cnt : '·'}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Geographic Breakdown */}
                {(geographicHeatmap || []).length > 0 && (
                    <section className="mac-card">
                        <CardHead title="Distribución Geográfica" subtitle="Zonas con mayor volumen de facturación" />
                        <div className="mac-stat-list">
                            {geographicHeatmap.map((g, i) => (
                                <StatRow
                                    key={i}
                                    label={g.ciudad || 'Sin especificar'}
                                    value={`S/ ${fmt(g.total)}`}
                                    color={CHART_COLORS[i % CHART_COLORS.length]}
                                />
                            ))}
                        </div>
                    </section>
                )}
                </div>}
            </div>
        </AdminLayout>
    );
}
