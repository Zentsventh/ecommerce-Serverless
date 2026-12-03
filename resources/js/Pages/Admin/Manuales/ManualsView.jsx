import { Head } from "@inertiajs/react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, FileText, Search, ShieldCheck, Users, Volume2, VolumeX, X } from "lucide-react";
import AdminLayout from "../../../Layouts/AdminLayout";
import ScreenGuide from "./ScreenGuide";

export default function ManualsView({ library, book, chapter, chapterIndex, selected, query, setQuery, sound, setSound, saved, setSaved, save, progressKey, downloading, downloadingId, error, direction, reader, turn, openBook, openJourney, download, screen, setScreen, dialog }) {
  const matches = book.chapters.map((item, index) => ({ ...item, index })).filter((item) => JSON.stringify(item).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(query.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
  const roleBooks = library.books.filter((item) => item.category === "funciones");
  const generalBooks = library.books.filter((item) => item.category !== "funciones");

  return <AdminLayout title="Manuales" section="Administración">
    <Head title="Manuales · Biblioteca de administración" />
    <div className="manuals">
      <header className="manual-header">
        <div className="manual-brand">
          <img src={library.logo} alt="Kimora Ferretería" />
          <div>
            <span className="manual-eyebrow">CENTRO DE CONOCIMIENTO</span>
            <h1>Manuales</h1>
            <p>Aprende a gestionar cada parte de tu negocio con guías interactivas y edición PDF vectorial (LaTeX 11 pt).</p>
          </div>
        </div>
        <div className="manual-header-actions">
          <div className="manual-version"><BookOpen size={16} /> Edición {library.version}</div>
          {library.fullLibrary ? (
            <>
              <button
                type="button"
                className="manual-header-btn manual-header-btn--secondary"
                onClick={() => download(book.id)}
                disabled={downloading}
                title={`Descargar en PDF: ${book.title}`}
              >
                <FileText size={15} />
                {downloadingId === book.id ? "Generando PDF..." : "Descargar guía actual"}
              </button>
              <button
                type="button"
                className="manual-header-btn manual-header-btn--primary"
                onClick={() => download("completo")}
                disabled={downloading}
                title="Descargar el Compendio Documental Completo con todos los volúmenes, recorrido de compra, roles e imágenes anotadas"
              >
                <ArrowDownToLine size={16} />
                {downloadingId === "completo" ? "Compilando manual completo..." : "Descargar manual completo (PDF)"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="manual-header-btn manual-header-btn--primary"
              onClick={() => download(book.id)}
              disabled={downloading}
            >
              <ArrowDownToLine size={16} />
              {downloadingId === book.id ? "Generando PDF..." : `Descargar ${book.title} (PDF)`}
            </button>
          )}
        </div>
      </header>

      {error && <p className="manual-error manual-error--top" role="alert">{error}</p>}

      {library.journey.length > 0 && <section className="manual-journey" aria-label="Recorrido de una compra">
        <div className="manual-journey-title"><div><span className="manual-eyebrow">DE LA TIENDA AL PANEL</span><h2>El recorrido de una compra</h2></div><span className="manual-journey-help">Elige una etapa <ArrowRight size={15} /></span></div>
        <div className="manual-journey-steps">{library.journey.map((item, index) => <button type="button" key={`${item.book}-${item.chapter}`} onClick={() => openJourney(item)}><span>{String(index + 1).padStart(2, "0")}</span>{item.label}<ArrowRight size={14} /></button>)}</div>
      </section>}

      {roleBooks.length > 0 && <section className="manual-role-section" aria-label="Manuales por función">
        <div className="manual-section-title"><div><span className="manual-eyebrow">GUÍAS DEL EQUIPO</span><h2>Encuentra tu función</h2><p>Responsabilidades, tareas y pasos para cada puesto.</p></div><span>Los permisos se verifican en cada cuenta</span></div>
        <div className="manual-role-grid">{roleBooks.map((item) => <article key={item.id} className={`manual-role-card ${selected === item.id ? "selected" : ""}`}>
          <button type="button" className="manual-role-card-open" onClick={() => openBook(item)} aria-pressed={selected === item.id}>
            <span className="manual-role-icon"><Users size={19} /></span>
            <span className="manual-role-body">
              <span className="manual-role-meta">{item.assigned ? "TU FUNCIÓN" : "GUÍA POR FUNCIÓN"} · {item.chapters.length} temas</span>
              <strong>{item.title}</strong>
              <span>{item.description}</span>
              <span className="manual-role-link">{selected === item.id ? "En lectura" : "Ver mi guía"} <ArrowRight size={14} /></span>
            </span>
          </button>
          <button
            type="button"
            className="manual-card-pdf"
            onClick={() => download(item.id)}
            disabled={downloading}
            aria-label={`Descargar PDF de ${item.title}`}
            title={`Descargar ${item.title} en PDF (LaTeX 11 pt)`}
          >
            <ArrowDownToLine size={13} />
            <span>{downloadingId === item.id ? "PDF..." : "PDF"}</span>
          </button>
        </article>)}</div>
        <div className="manual-role-notice"><ShieldCheck size={17} /><span>Las guías orientan el trabajo. El menú y las acciones dependen de los permisos actuales; si necesitas acceso, consulta al responsable.</span></div>
      </section>}

      {generalBooks.length > 0 && <><div className="manual-section-title"><div><span className="manual-eyebrow">BIBLIOTECA</span><h2>Manuales generales</h2></div><span>Consulta o descarga los volúmenes documentados</span></div>
      <div className="manual-categories" aria-label="Manuales por subcategoría">
        {library.categories.map((category) => generalBooks.filter((item) => item.category === category.id).map((item) => <article key={item.id} className={`manual-category ${selected === item.id ? "selected" : ""}`}>
          <button type="button" className="manual-category-open" onClick={() => openBook(item)} aria-pressed={selected === item.id}>
            <span className="manual-category-image">{item.chapters[0]?.screens?.[0] && <img src={`/admin/manuales/imagen/${encodeURIComponent(item.chapters[0].screens[0].src.split('/').pop())}`} alt="" loading="lazy" />}<span className="manual-category-icon"><BookOpen size={17} /></span></span>
            <span className="manual-category-content">
              <span className="manual-category-meta">{category.title} <span>{item.chapters.length} capítulos</span></span>
              <strong>{item.title}</strong>
              <span className="manual-category-link">{selected === item.id ? "En lectura" : "Explorar manual"} {selected === item.id ? <Check size={15} /> : <ArrowRight size={15} />}</span>
            </span>
          </button>
          <div className="manual-category-footer">
            <button
              type="button"
              className="manual-card-pdf manual-card-pdf--wide"
              onClick={() => download(item.id)}
              disabled={downloading}
              aria-label={`Descargar PDF de ${item.title}`}
            >
              <ArrowDownToLine size={14} />
              <span>{downloadingId === item.id ? "Generando PDF..." : "Descargar volumen PDF"}</span>
            </button>
          </div>
        </article>))}
      </div></>}

      <section id="manual-reader" className="manual-workspace" aria-label={book.title}>
        <aside className="manual-index"><div className="manual-index-title"><div><span className="manual-eyebrow">CONTENIDO</span><h2>{book.title}</h2></div><BookOpen size={18} /></div>
          <label className="manual-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar un tema..." aria-label="Buscar en este manual" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={14} /></button>}</label>
          <nav aria-label="Capítulos">{matches.map((item, position) => <div key={item.index}>
            {book.category === "funciones" && (position === 0 || (!matches[position - 1].id.startsWith("referencia-") && item.id.startsWith("referencia-"))) && <div className="manual-index-group">{item.id.startsWith("referencia-") ? "PROCESOS RELACIONADOS" : "TAREAS DE LA FUNCIÓN"}</div>}
            <button type="button" onClick={() => turn(item.index)} aria-current={item.index === chapterIndex ? "page" : undefined}><span>{String(item.index + 1).padStart(2, "0")}</span><span>{item.title}</span></button>
          </div>)}</nav>
          {!matches.length && <p className="manual-empty" role="status">No encontramos resultados.</p>}
        </aside>
        <div className="manual-reading">
          <div className="manual-toolbar"><span><span className="manual-live-dot" /> GUÍA INTERACTIVA · EDICIÓN VECTORIAL LATEX 11 PT</span><div>
            <button type="button" onClick={() => { save(progressKey(book.id), chapterIndex); setSaved(true); }} aria-label="Guardar marcador de lectura" title="Guardar marcador" aria-pressed={saved}><Bookmark size={17} fill={saved ? "currentColor" : "none"} /></button>
            <button type="button" onClick={() => { setSound(!sound); save("manuals.sound", !sound); }} aria-label={sound ? "Silenciar sonido de páginas" : "Activar sonido de páginas"} title={sound ? "Silenciar páginas" : "Activar sonido"} aria-pressed={sound}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
            {library.fullLibrary && (
              <button type="button" onClick={() => download("completo")} disabled={downloading} title="Descargar Manuales - Ferretería Kimora (PDF completo para imprimir)">
                <FileText size={16} />
                {downloadingId === "completo" ? "Generando..." : "Manual completo"}
              </button>
            )}
            <button type="button" className="manual-download" onClick={() => download(book.id)} disabled={downloading}>
              <ArrowDownToLine size={16} />
              {downloadingId === book.id ? "Preparando PDF..." : "Descargar este PDF"}
            </button>
          </div></div>
          {error && <p className="manual-error" role="alert">{error}</p>}
          <div ref={reader} className="manual-reader" tabIndex={0} aria-label="Lector de manual. Usa las flechas izquierda y derecha para cambiar de capítulo." onKeyDown={(event) => {
            if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === "ArrowRight") { event.preventDefault(); turn(chapterIndex + 1); }
            if (event.key === "ArrowLeft") { event.preventDefault(); turn(chapterIndex - 1); }
          }}>
            <div className={`manual-chapter ${direction}`} key={`${book.id}-${chapterIndex}`}>
              <div className="manual-chapter-heading"><div><span className="manual-eyebrow">CAPÍTULO {String(chapterIndex + 1).padStart(2, "0")} · {chapter.tag}</span><h2>{chapter.title}</h2><p>{chapter.intro}</p></div><span className="manual-chapter-location">{chapter.location}</span></div>
              {(chapter.permission || chapter.adminOnly) && <div className={`manual-permission ${chapter.permissionGranted ? "granted" : "required"}`}><ShieldCheck size={16} /><span>{chapter.permissionGranted ? "Tu cuenta cumple los requisitos de entrada a este módulo." : "Tu cuenta no cumple actualmente los requisitos de entrada a este módulo."} {chapter.permission && <strong>{chapter.permission}</strong>}{chapter.adminOnly ? (chapter.permission ? " y rol admin" : "Rol admin") : ""}. Algunas acciones requieren permisos adicionales.</span></div>}
              {chapter.screens.length > 0 && <section className="manual-visuals" aria-label="Guía visual del capítulo">{chapter.screens.map((item) => <ScreenGuide key={`${chapter.id}-${item.src}`} screen={item} onExpand={setScreen} />)}</section>}
              <details className="manual-details" open={book.category === "funciones" ? true : undefined}><summary><span><BookOpen size={17} /> Proceso paso a paso</span><ChevronDown size={18} /></summary><div className="manual-details-content"><div className="manual-prerequisites"><strong>Antes de empezar</strong><ul>{chapter.before.map((item) => <li key={item}>{item}</li>)}</ul></div><div className="manual-process">{chapter.sections.map((section) => <section key={section.title}><h3>{section.title}</h3><ol>{section.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>)}</div><div className="manual-result"><strong>Resultado esperado</strong><p>{chapter.outcome}</p></div><div className="manual-control"><strong>Punto de control</strong><p>{chapter.note}</p></div></div></details>
            </div>
          </div>
          <div className="manual-pagination"><button type="button" onClick={() => turn(chapterIndex - 1)} disabled={chapterIndex === 0}><ArrowLeft size={16} /> Anterior</button><div aria-live="polite" aria-atomic="true"><span>{chapterIndex + 1} <span>/ {book.chapters.length}</span></span><div className="manual-progress"><span style={{ width: `${((chapterIndex + 1) / book.chapters.length) * 100}%` }} /></div></div><button type="button" onClick={() => turn(chapterIndex + 1)} disabled={chapterIndex === book.chapters.length - 1}>Siguiente <ArrowRight size={16} /></button></div>
          <p className="manual-hint">{saved ? "Marcador guardado en este capítulo." : "Usa las flechas del teclado para cambiar de capítulo."} · Sonido {sound ? "activado" : "desactivado"}</p>
        </div>
      </section>
      {screen && <dialog ref={dialog} className="manual-dialog" onClose={() => setScreen(null)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }} aria-label={`Imagen ampliada: ${screen.title}`}><div className="manual-dialog-header"><strong>Vista ampliada</strong><button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar imagen"><X size={20} /></button></div><ScreenGuide screen={screen} /></dialog>}
      <footer className="manual-disclaimer"><BookOpen size={17} /><p>{library.scope}</p></footer>
    </div>
  </AdminLayout>;
}
