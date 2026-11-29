import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import AdminLayout from '../../../Layouts/AdminLayout';

const labels = {
    ACTIVE: 'Activa',
    HIDDEN: 'Oculta',
    INTERNAL: 'Interna',
    PENDING: 'Pendiente',
    INTEGRATION_PENDING: 'Integración pendiente',
};

export default function FeatureFlags({ features = {}, states = [] }) {
    const { errors, flash } = usePage().props;
    const [selection, setSelection] = useState(() => Object.fromEntries(Object.entries(features).map(([id, feature]) => [id, feature.state])));
    const [saving, setSaving] = useState(null);

    useEffect(() => {
        setSelection(Object.fromEntries(Object.entries(features).map(([id, feature]) => [id, feature.state])));
    }, [features]);

    const save = (id) => {
        setSaving(id);
        router.put(`/admin/feature-flags/${id}`, { state: selection[id] }, {
            preserveScroll: true,
            onFinish: () => setSaving(null),
        });
    };

    return (
        <AdminLayout>
            <Head title="Funcionalidades" />
            <main style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px' }}>
                <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8 }}>Funcionalidades del sistema</h1>
                <p style={{ color: '#64748b', marginBottom: 24 }}>Los módulos ocultos conservan su código y datos. El cambio de estado afecta su navegación y sus rutas.</p>
                {errors?.state && <p role="alert" style={{ color: '#b91c1c' }}>{errors.state}</p>}
                {flash?.success && <p role="status" style={{ color: '#15803d' }}>{flash.success}</p>}
                <div style={{ display: 'grid', gap: 12 }}>
                    {Object.entries(features).map(([id, feature]) => (
                        <section key={id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 18, display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ flex: '1 1 360px' }}>
                                <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>{feature.name}</h2>
                                <p style={{ margin: '6px 0', color: '#475569' }}>{feature.description}</p>
                                <small style={{ color: '#64748b' }}>ID: {id}{feature.dependencies?.length ? ` · Depende de: ${feature.dependencies.join(', ')}` : ''}</small>
                                {feature.updated_at && <small style={{ display: 'block', color: '#64748b' }}>Último cambio: {feature.updated_at}{feature.modified_by ? ` · Usuario ${feature.modified_by}` : ''}</small>}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'end', gap: 8, flexWrap: 'wrap' }}>
                                <label style={{ display: 'grid', gap: 4, fontSize: 13, fontWeight: 600 }}>
                                    Estado
                                    <select value={selection[id] || feature.state} onChange={(event) => setSelection((current) => ({ ...current, [id]: event.target.value }))} style={{ minHeight: 40, borderRadius: 8, padding: '0 9px' }}>
                                        {states.map((state) => <option key={state} value={state}>{labels[state] || state}</option>)}
                                    </select>
                                </label>
                                <button type="button" disabled={saving === id || selection[id] === feature.state} onClick={() => save(id)} style={{ minHeight: 40, border: 0, borderRadius: 8, padding: '0 16px', background: '#07539d', color: '#fff', cursor: 'pointer', opacity: saving === id || selection[id] === feature.state ? 0.5 : 1 }}>Guardar</button>
                            </div>
                        </section>
                    ))}
                </div>
            </main>
        </AdminLayout>
    );
}
