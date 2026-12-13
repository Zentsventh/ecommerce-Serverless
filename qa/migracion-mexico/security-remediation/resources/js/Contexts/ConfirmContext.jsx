import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import useDialog from '@/Components/Admin/useDialog';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
    const [confirmState, setConfirmState] = useState({
        isOpen: false,
        message: '',
        title: 'Confirmar acción',
        confirmText: 'Confirmar',
        tone: 'default',
    });

    const resolver = useRef(null);
    const confirmButtonRef = useRef(null);
    const dialogRef = useRef(null);

    const confirm = useCallback((message, options = {}) => {
        const confirmText = options.confirmText || 'Confirmar';
        const isDestructive =
            options.tone === 'danger' ||
            /eliminar|borrar|quitar|anular/i.test(`${confirmText} ${options.title || ''} ${message}`);

        setConfirmState({
            isOpen: true,
            message,
            title: options.title || (isDestructive ? 'Confirmar eliminación' : 'Confirmar acción'),
            confirmText,
            tone: isDestructive ? 'danger' : 'default',
        });

        return new Promise((resolve) => {
            resolver.current = resolve;
        });
    }, []);

    const handleConfirm = useCallback(() => {
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
        if (resolver.current) resolver.current(true);
    }, []);

    const handleCancel = useCallback(() => {
        setConfirmState((prev) => ({ ...prev, isOpen: false }));
        if (resolver.current) resolver.current(false);
    }, []);

    useDialog(confirmState.isOpen, dialogRef, handleCancel);

    const isDanger = confirmState.tone === 'danger';

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}

            {confirmState.isOpen && (
                <div
                    className="mac-alert-backdrop"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) handleCancel();
                    }}
                >
                    <div
                        className="mac-alert-dialog"
                        ref={dialogRef}
                        tabIndex={-1}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="mac-confirm-title"
                        aria-describedby="mac-confirm-desc"
                    >
                        <div className={`mac-alert-icon ${isDanger ? 'is-danger' : ''}`}>
                            {isDanger ? (
                                <AlertTriangle size={20} strokeWidth={1.85} />
                            ) : (
                                <ShieldCheck size={20} strokeWidth={1.85} />
                            )}
                        </div>

                        <h3 id="mac-confirm-title" className="mac-alert-title">
                            {confirmState.title}
                        </h3>

                        <p id="mac-confirm-desc" className="mac-alert-message">
                            {confirmState.message}
                        </p>

                        <div className="mac-alert-actions">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="mac-btn"
                            >
                                Cancelar
                            </button>
                            <button
                                ref={confirmButtonRef}
                                type="button"
                                onClick={handleConfirm}
                                className={`mac-btn ${isDanger ? 'mac-btn--danger' : 'mac-btn--primary'}`}
                            >
                                {confirmState.confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </ConfirmContext.Provider>
    );
}

export const useConfirm = () => {
    const context = useContext(ConfirmContext);
    if (!context) {
        console.error('useConfirm debe usarse dentro de un ConfirmProvider');
        return () => new Promise((res) => res(false));
    }
    return context;
};
