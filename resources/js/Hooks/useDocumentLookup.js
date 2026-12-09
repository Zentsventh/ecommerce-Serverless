import { useEffect, useRef, useState } from 'react';

const LENGTHS = { DNI: 8, RUC: 11 };

/** Consulta DNI o RUC únicamente cuando el usuario pulsa Buscar. */
export default function useDocumentLookup({ tipo, numero, onFound, enabled = true }) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState(null);
    const controllerRef = useRef(null);
    const onFoundRef = useRef(onFound);
    onFoundRef.current = onFound;

    const value = String(numero ?? '').trim();
    const canSearch = Boolean(enabled && LENGTHS[tipo] && new RegExp(`^\\d{${LENGTHS[tipo]}}$`).test(value));

    useEffect(() => {
        controllerRef.current?.abort();
        setLoading(false);
        setStatus(null);
    }, [tipo, numero, enabled]);

    useEffect(() => () => controllerRef.current?.abort(), []);

    const search = async () => {
        if (!canSearch || loading) return;
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;
        setLoading(true);
        setStatus(null);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
            const response = await fetch('/api/documento/consultar', {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ tipo, numero: value }),
            });
            const result = await response.json().catch(() => ({}));
            if (controller.signal.aborted) return;
            if (response.ok && result.success) {
                onFoundRef.current?.({ tipo, data: result.data });
                setStatus({ type: 'success', text: 'Datos encontrados. Verifícalos.' });
            } else {
                setStatus({ type: 'info', text: result.message || 'No se encontraron datos. Completa los campos manualmente.' });
            }
        } catch (error) {
            if (error?.name !== 'AbortError') {
                setStatus({ type: 'info', text: 'No se pudo consultar el documento. Completa los campos manualmente.' });
            }
        } finally {
            if (controllerRef.current === controller) {
                controllerRef.current = null;
                setLoading(false);
            }
        }
    };

    return { loading, status, canSearch, search };
}

export const fullLastName = (data) =>
    `${data?.apellido_paterno || ''} ${data?.apellido_materno || ''}`.trim();
