import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import useStoreDialog from '../../Hooks/useStoreDialog';

export default function AddToListModal({ isOpen, onClose, producto, product }) {
    const targetProduct = producto || product;
    const panel = useStoreDialog(isOpen, onClose);
    const [listas, setListas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [newListName, setNewListName] = useState('');
    const [selectedListIds, setSelectedListIds] = useState([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen && targetProduct?.id) {
            setLoading(true);
            fetch('/wishlist/lists', { headers: { Accept: 'application/json' } })
                .then((res) => (res.ok ? res.json() : []))
                .then((data) => {
                    const safeData = Array.isArray(data) ? data : [];
                    setListas(safeData);
                    const initialSelected = [];
                    safeData.forEach((lista) => {
                        if (
                            Array.isArray(lista.items) &&
                            lista.items.some((item) => item.producto_id === targetProduct.id)
                        ) {
                            initialSelected.push(lista.id);
                        }
                    });
                    setSelectedListIds(initialSelected);
                    setLoading(false);
                })
                .catch(() => setLoading(false));
        }
    }, [isOpen, targetProduct?.id]);

    if (!isOpen) return null;

    const handleCreateList = (e) => {
        e.preventDefault();
        const trimmed = newListName.trim();
        if (!trimmed || creating) return;

        setCreating(true);
        router.post(
            '/perfil/listas',
            { nombre: trimmed, es_publica: false },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setCreating(false);
                    setNewListName('');
                    fetch('/wishlist/lists', { headers: { Accept: 'application/json' } })
                        .then((res) => (res.ok ? res.json() : []))
                        .then((data) => {
                            const safeData = Array.isArray(data) ? data : [];
                            setListas(safeData);
                            const newList = safeData.find((l) => l.nombre === trimmed);
                            if (newList) {
                                setSelectedListIds((prev) =>
                                    prev.includes(newList.id) ? prev : [...prev, newList.id]
                                );
                            }
                        });
                },
                onError: () => setCreating(false),
            }
        );
    };

    const handleToggleCheckbox = (listaId) => {
        setSelectedListIds((prev) =>
            prev.includes(listaId) ? prev.filter((id) => id !== listaId) : [...prev, listaId]
        );
    };

    const handleSave = () => {
        if (!targetProduct?.id || saving) return;
        setSaving(true);
        router.post(
            '/wishlist/sync',
            {
                producto_id: targetProduct.id,
                lista_ids: selectedListIds,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setSaving(false);
                    onClose();
                },
                onError: () => {
                    setSaving(false);
                },
            }
        );
    };

    const modalNode = (
        <div
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 10010,
                background: 'rgba(15, 23, 42, 0.52)',
                backdropFilter: 'blur(3px)',
                WebkitBackdropFilter: 'blur(3px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
            }}
        >
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-label="Agregar a una lista"
                tabIndex={-1}
                className="store-modal-panel store-list-modal"
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth: '420px',
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '1px solid #e2e8f0',
                    padding: '24px',
                    boxShadow: '0 24px 56px rgba(15, 23, 42, 0.22)',
                    position: 'relative',
                }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: '12px',
                        marginBottom: '16px',
                    }}
                >
                    <div>
                        <h3
                            style={{
                                margin: 0,
                                fontSize: '19px',
                                color: '#0f172a',
                                fontWeight: 800,
                                letterSpacing: '-0.2px',
                            }}
                        >
                            Guardar en mis listas
                        </h3>
                        <p
                            style={{
                                margin: '6px 0 0',
                                fontSize: '13.5px',
                                color: '#64748b',
                                lineHeight: 1.45,
                            }}
                        >
                            Selecciona la lista donde deseas guardar este equipo.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar ventana"
                        style={{
                            width: '34px',
                            height: '34px',
                            minHeight: '34px',
                            borderRadius: '9px',
                            border: '1px solid #e2e8f0',
                            background: '#ffffff',
                            color: '#64748b',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        <svg
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <hr
                    style={{
                        border: 'none',
                        borderTop: '1px solid #e2e8f0',
                        margin: '0 0 16px',
                    }}
                />

                <div
                    style={{
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#334155',
                        marginBottom: '10px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                    }}
                >
                    Mis listas
                </div>

                {loading ? (
                    <div
                        style={{
                            padding: '22px 12px',
                            textAlign: 'center',
                            color: '#64748b',
                            fontSize: '13.5px',
                        }}
                    >
                        Cargando tus listas…
                    </div>
                ) : (
                    <div
                        style={{
                            maxHeight: '210px',
                            overflowY: 'auto',
                            marginBottom: '16px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                        }}
                    >
                        {listas.map((lista) => {
                            const isChecked = selectedListIds.includes(lista.id);
                            return (
                                <label
                                    key={lista.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        width: '100%',
                                        padding: '11px 13px',
                                        border: isChecked
                                            ? '1px solid #004797'
                                            : '1px solid #cbd5e1',
                                        background: isChecked
                                            ? 'rgba(0, 71, 151, 0.05)'
                                            : '#ffffff',
                                        borderRadius: '10px',
                                        cursor: 'pointer',
                                        userSelect: 'none',
                                        transition: 'all 0.16s ease',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: '19px',
                                            height: '19px',
                                            borderRadius: '5px',
                                            border: isChecked ? 'none' : '1.5px solid #94a3b8',
                                            background: isChecked ? '#004797' : '#ffffff',
                                            marginRight: '12px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        {isChecked && (
                                            <svg
                                                width="12"
                                                height="12"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="#ffffff"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            >
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                        )}
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => handleToggleCheckbox(lista.id)}
                                        style={{ display: 'none' }}
                                    />
                                    <span
                                        style={{
                                            flex: 1,
                                            fontWeight: isChecked ? 700 : 500,
                                            fontSize: '14px',
                                            color: '#0f172a',
                                        }}
                                    >
                                        {lista.nombre}
                                    </span>
                                </label>
                            );
                        })}

                        {listas.length === 0 && (
                            <div
                                style={{
                                    textAlign: 'center',
                                    padding: '18px 14px',
                                    borderRadius: '10px',
                                    background: '#f8fafc',
                                    border: '1px dashed #cbd5e1',
                                    color: '#64748b',
                                    fontSize: '13.5px',
                                }}
                            >
                                Aún no tienes listas creadas. Crea una nueva abajo.
                            </div>
                        )}
                    </div>
                )}

                <form
                    onSubmit={handleCreateList}
                    style={{
                        display: 'flex',
                        gap: '8px',
                        marginBottom: '20px',
                    }}
                >
                    <input
                        type="text"
                        placeholder="Nombre de nueva lista (ej. Obra Ate)"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        disabled={creating}
                        style={{
                            flex: 1,
                            height: '40px',
                            padding: '0 12px',
                            borderRadius: '9px',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            outline: 'none',
                            fontSize: '13.5px',
                            color: '#0f172a',
                        }}
                    />
                    <button
                        type="submit"
                        disabled={creating || !newListName.trim()}
                        style={{
                            height: '40px',
                            minHeight: '40px',
                            padding: '0 14px',
                            background: newListName.trim() ? '#eff6ff' : '#f1f5f9',
                            color: newListName.trim() ? '#004797' : '#94a3b8',
                            border: newListName.trim()
                                ? '1px solid #bfdbfe'
                                : '1px solid #e2e8f0',
                            borderRadius: '9px',
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: newListName.trim() ? 'pointer' : 'not-allowed',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {creating ? 'Creando…' : '+ Crear'}
                    </button>
                </form>

                <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || listas.length === 0}
                    style={{
                        width: '100%',
                        height: '44px',
                        minHeight: '44px',
                        background: listas.length === 0 ? '#cbd5e1' : '#004797',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '10px',
                        fontSize: '14.5px',
                        fontWeight: 700,
                        cursor: saving || listas.length === 0 ? 'not-allowed' : 'pointer',
                        opacity: saving ? 0.75 : 1,
                    }}
                >
                    {saving ? 'Guardando…' : 'Guardar selección'}
                </button>
            </div>
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modalNode, document.body);
    }

    return modalNode;
}
