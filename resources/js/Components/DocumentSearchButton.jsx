export default function DocumentSearchButton({ lookup, style, className }) {
    if (!lookup.canSearch) return null;
    return (
        <button
            type="button"
            className={className || 'mac-btn'}
            style={style}
            onClick={lookup.search}
            disabled={lookup.loading}
            aria-label="Buscar datos del documento"
        >
            {lookup.loading ? 'Buscando…' : 'Buscar'}
        </button>
    );
}
