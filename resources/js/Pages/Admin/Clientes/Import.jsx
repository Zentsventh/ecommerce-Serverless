import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import axios from 'axios';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    ChevronDown,
    FileSpreadsheet,
    Upload,
} from 'lucide-react';

export default function Import() {
    const [file, setFile] = useState(null);
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const showError = (error) =>
        setErrorMessage(
            Object.values(error.response?.data?.errors || {})
                .flat()
                .join(' ') ||
                error.response?.data?.message ||
                error.response?.data?.error ||
                'No se pudo completar la importación. Verifica el formato del archivo e intenta nuevamente.'
        );

    const [headers, setHeaders] = useState([]);
    const [preview, setPreview] = useState([]);
    const [totalRows, setTotalRows] = useState(0);
    const [mapping, setMapping] = useState({});
    const [result, setResult] = useState(null);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            setErrorMessage('');
        }
    };

    const handleUpload = async () => {
        if (!file || loading) return;
        setLoading(true);
        setErrorMessage('');

        const formData = new FormData();
        formData.append('file', file);

        try {
            const { data } = await axios.post('/admin/clientes/importar/preview', formData);
            setHeaders(data.headers || []);
            setPreview(data.preview || []);
            setTotalRows(data.totalRows || 0);
            setMapping(data.suggestedMapping || {});
            setStep(2);
        } catch (error) {
            showError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleProcess = async () => {
        if (loading) return;
        if (!mapping.nombres) {
            setErrorMessage('Debes asignar la columna correspondiente a los nombres del cliente.');
            return;
        }

        setLoading(true);
        setErrorMessage('');

        const formData = new FormData();
        formData.append('file', file);
        Object.entries(mapping).forEach(([key, val]) => {
            if (val) formData.append(`mapping[${key}]`, val);
        });

        try {
            const { data } = await axios.post('/admin/clientes/importar/process', formData);
            setResult(data);
            setStep(3);
        } catch (error) {
            showError(error);
        } finally {
            setLoading(false);
        }
    };

    const targetFields = [
        { key: 'nombres', label: 'Nombres / Razón social *', required: true },
        { key: 'apellidos', label: 'Apellidos', required: false },
        { key: 'email', label: 'Correo electrónico', required: false },
        { key: 'telefono', label: 'Teléfono', required: false },
        { key: 'dni', label: 'DNI / RUC', required: false },
    ];

    return (
        <AdminLayout title="Importar clientes">
            <Head title="Importar Clientes CSV" />

            <div className="mac-products" style={{ maxWidth: 1080 }}>
                {errorMessage && (
                    <div className="panel-flash is-error" role="alert" style={{ marginBottom: 0 }}>
                        <span>{errorMessage}</span>
                    </div>
                )}

                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Importación Masiva de Clientes</h1>
                        </div>
                        <p className="mac-page-subtitle">
                            Carga archivos CSV, asocia las columnas con el directorio y valida registros duplicados
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/clientes" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver a clientes</span>
                        </Link>
                    </div>
                </header>

                {/* Stepper */}
                <div className="mac-seg-bar" style={{ width: 'fit-content' }}>
                    {[
                        { n: 1, label: '1. Seleccionar archivo' },
                        { n: 2, label: '2. Mapear columnas' },
                        { n: 3, label: '3. Resumen final' },
                    ].map((s) => (
                        <span
                            key={s.n}
                            className={`mac-seg-item ${step === s.n ? 'is-active' : ''}`}
                            style={{ display: 'inline-flex', alignItems: 'center', cursor: 'default' }}
                        >
                            {s.label}
                        </span>
                    ))}
                </div>

                {/* Step 1 */}
                {step === 1 && (
                    <section className="mac-card" style={{ padding: '44px 28px', textAlign: 'center' }}>
                        <div className="mac-empty-icon" style={{ width: 52, height: 52, margin: '0 auto 14px' }}>
                            <FileSpreadsheet size={24} />
                        </div>
                        <h2 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 650 }}>
                            Selecciona tu archivo CSV
                        </h2>
                        <p style={{ margin: '0 auto 22px', maxWidth: 420, fontSize: 13, color: 'var(--mac-text-tertiary)' }}>
                            Asegúrate de que la primera fila contenga los encabezados de cada columna (Nombres, Correo, DNI, Teléfono).
                        </p>

                        <input
                            type="file"
                            accept=".csv,.txt"
                            onChange={handleFileChange}
                            style={{ display: 'none' }}
                            id="csv-upload"
                        />

                        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <label htmlFor="csv-upload" className="mac-btn" style={{ height: 37 }}>
                                <Upload size={15} />
                                <span>{file ? file.name : 'Elegir archivo CSV…'}</span>
                            </label>

                            {file && (
                                <button
                                    type="button"
                                    onClick={handleUpload}
                                    disabled={loading}
                                    className="mac-btn mac-btn--primary"
                                    style={{ height: 37 }}
                                >
                                    <span>{loading ? 'Analizando archivo…' : 'Continuar al mapeo'}</span>
                                    <ArrowRight size={15} />
                                </button>
                            )}
                        </div>
                    </section>
                )}

                {/* Step 2 */}
                {step === 2 && (
                    <section className="mac-table-surface">
                        <div
                            style={{
                                padding: '16px 20px',
                                borderBottom: '1px solid var(--mac-divider)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 12,
                                flexWrap: 'wrap',
                            }}
                        >
                            <div>
                                <h2 className="mac-card-title">Asociación de columnas</h2>
                                <p className="mac-card-subtitle">
                                    Se detectaron {totalRows} filas en el archivo. Vincula cada campo antes de importar.
                                </p>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button type="button" className="mac-btn" onClick={() => setStep(1)}>
                                    Cambiar archivo
                                </button>
                                <button
                                    type="button"
                                    onClick={handleProcess}
                                    disabled={loading}
                                    className="mac-btn mac-btn--primary"
                                >
                                    <span>{loading ? 'Importando registros…' : 'Ejecutar importación'}</span>
                                </button>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0, 1fr)', gap: 20, padding: 20 }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {targetFields.map((field) => (
                                    <div key={field.key} className="mac-field">
                                        <span className="mac-label">{field.label}</span>
                                        <div className="mac-select-wrap" style={{ width: '100%' }}>
                                            <select
                                                value={mapping[field.key] || ''}
                                                onChange={(e) =>
                                                    setMapping({ ...mapping, [field.key]: e.target.value })
                                                }
                                                className="mac-select"
                                            >
                                                <option value="">— No importar —</option>
                                                {headers.map((h) => (
                                                    <option key={h} value={h}>
                                                        {h}
                                                    </option>
                                                ))}
                                            </select>
                                            <span className="mac-select-chevron">
                                                <ChevronDown size={13.5} />
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mac-table-scroll" style={{ border: '1px solid var(--mac-border)', borderRadius: 10 }}>
                                <table className="mac-table">
                                    <thead>
                                        <tr>
                                            {headers.map((h) => (
                                                <th key={h}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {preview.map((row, idx) => (
                                            <tr key={idx}>
                                                {headers.map((h) => (
                                                    <td key={h}>{row[h]}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </section>
                )}

                {/* Step 3 */}
                {step === 3 && result && (
                    <section className="mac-card" style={{ padding: '40px 28px', textAlign: 'center' }}>
                        <div
                            className="mac-empty-icon"
                            style={{
                                width: 52,
                                height: 52,
                                margin: '0 auto 14px',
                                background: 'var(--mac-success-soft)',
                                color: 'var(--mac-success)',
                            }}
                        >
                            <CheckCircle2 size={26} />
                        </div>
                        <h2 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 650 }}>
                            Importación finalizada
                        </h2>
                        <p style={{ margin: '0 auto 22px', fontSize: 13.5, color: 'var(--mac-text-secondary)' }}>
                            Se registraron <strong>{result.imported}</strong> clientes nuevos y se omitieron{' '}
                            <strong>{result.skipped}</strong> filas duplicadas o incompletas.
                        </p>

                        {result.errors && result.errors.length > 0 && (
                            <div
                                style={{
                                    maxWidth: 640,
                                    margin: '0 auto 24px',
                                    padding: '14px 16px',
                                    borderRadius: 10,
                                    background: 'var(--mac-danger-soft)',
                                    border: '1px solid rgba(220, 38, 38, 0.25)',
                                    textAlign: 'left',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 600, color: 'var(--mac-danger)', marginBottom: 8 }}>
                                    <AlertTriangle size={15} />
                                    Detalle de filas omitidas
                                </div>
                                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: 'var(--mac-text-secondary)' }}>
                                    {result.errors.map((err, i) => (
                                        <li key={i} style={{ marginBottom: 3 }}>
                                            {err}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <Link href="/admin/clientes" className="mac-btn mac-btn--primary">
                            <span>Ir al directorio de clientes</span>
                            <ArrowRight size={14.5} />
                        </Link>
                    </section>
                )}
            </div>
        </AdminLayout>
    );
}
