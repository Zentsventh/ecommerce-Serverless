import { useEffect, useRef, useState } from 'react';

const LENGTHS = { DNI: 8, RUC: 11 };

/**
 * Consulta automática de DNI (8 dígitos) o RUC (11 dígitos) contra /api/documento/consultar.
 * Se dispara sola al completar el número, sin Enter ni botón "Buscar".
 * No consulta el valor que ya venía cargado al abrir el formulario.
 *
 * @param {Object}   options
 * @param {string}   options.tipo     'DNI' | 'RUC' (otros tipos no se consultan)
 * @param {string}   options.numero   número escrito por el usuario
 * @param {Function} options.onFound  recibe { tipo, data } cuando hay resultado
 * @param {boolean}  [options.enabled=true]
 * @returns {{ loading: boolean, status: ({type: string, text: string}|null) }}
 */
export default function useDocumentLookup({ tipo, numero, onFound, enabled = true }) {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState(null);
    const initialRef = useRef(numero);
    const lastKeyRef = useRef('');
    const onFoundRef = useRef(onFound);
    onFoundRef.current = onFound;

    useEffect(() => {
        const value = String(numero ?? '').trim();
        const expected = LENGTHS[tipo];
        const valid = enabled && expected && new RegExp(`^\\d{${expected}}$`).test(value);

        if (!valid) {
            lastKeyRef.current = '';
            setStatus(null);
            setLoading(false);
            return undefined;
        }

        const key = `${tipo}:${value}`;
        if (key === lastKeyRef.current || value === initialRef.current) {
            return undefined;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            lastKeyRef.current = key;
            setLoading(true);
            setStatus(null);
            try {
                const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
                const res = await fetch('/api/documento/consultar', {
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
                const json = await res.json().catch(() => ({}));
                if (res.ok && json.success) {
                    onFoundRef.current?.({ tipo, data: json.data });
                    setStatus({ type: 'success', text: 'Datos encontrados. Verifícalos.' });
                } else {
                    lastKeyRef.current = '';
                    setStatus({ type: 'info', text: 'Sin datos. Complétalos manualmente.' });
                }
            } catch (error) {
                if (error?.name === 'AbortError') return;
                lastKeyRef.current = '';
                setStatus({ type: 'info', text: 'Sin conexión. Complétalos manualmente.' });
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [tipo, numero, enabled]);

    return { loading, status };
}

/** Une apellido paterno y materno devueltos por la API. */
export const fullLastName = (data) =>
    `${data?.apellido_paterno || ''} ${data?.apellido_materno || ''}`.trim();

