import { useId, useState } from "react";
import { Maximize2 } from "lucide-react";

const annotations = {};

export default function ScreenGuide({ screen, onExpand }) {
  const id = screen.src.split("/").pop().replace(/\.png$/, "");
  const roleScreenBase = { "pos-cajero": "pos", "inventario-almacen": "inventario", "kardex-almacen": "kardex", "inbox-atencion": "inbox", "pedidos-atencion": "pedidos" };
  const points = annotations[id] || annotations[roleScreenBase[id]] || [];
  const [active, setActive] = useState(0);
  const arrowId = `manual-arrow-${useId().replace(/:/g, "")}`;
  const selected = points[active];
  const imagePath = encodeURIComponent(screen.src.split("/").pop());
  const imageUrl = `/admin/manuales/imagen/${imagePath}?v=${encodeURIComponent(screen.version || "")}`;
  // Keep every badge inside the image, including points near its edges.
  const markerX = (point) => Math.max(4, Math.min(96, point.x + (point.x > 85 ? -4.5 : 4.5)));
  const markerY = (point) => Math.max(5, Math.min(95, point.y + (point.y < 10 ? 7.5 : -7)));

  return <figure className="manual-visual">
    <div className="manual-visual-top"><div><span className="manual-eyebrow">GUÍA VISUAL</span><h3>{screen.title}</h3><p>{screen.description}</p></div>{onExpand && <button type="button" className="manual-expand" onClick={() => onExpand(screen)}><Maximize2 size={16} /> Ampliar</button>}</div>
    <div className="manual-visual-layout">
      <div className="manual-image-stage">
        <img src={imageUrl} alt={screen.title} loading="lazy" />
        {selected && <svg className="manual-annotation-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#004797" /></marker></defs><line x1={markerX(selected)} y1={markerY(selected)} x2={selected.x} y2={selected.y} markerEnd={`url(#${arrowId})`} /><circle cx={selected.x} cy={selected.y} r="0.8" fill="#004797" stroke="white" strokeWidth="0.3" /></svg>}
        {points.map((point, index) => <button type="button" key={point.title} className={`manual-hotspot ${active === index ? "active" : ""}`} style={{left:`clamp(14px, ${markerX(point)}%, calc(100% - 14px))`,top:`clamp(14px, ${markerY(point)}%, calc(100% - 14px))`}} onClick={() => setActive(index)} aria-label={`${index + 1}. ${point.title}`} aria-pressed={active === index}>{index + 1}</button>)}
      </div>
      <figcaption className="manual-visual-notes"><span className="manual-eyebrow">{points.length ? "SELECCIONA UN PUNTO" : "QUÉ OBSERVAR"}</span>
        <ol>{(points.length ? points : screen.callouts).map((point, index) => <li key={point.title}>{points.length ? <button type="button" className={active === index ? "active" : ""} onClick={() => setActive(index)} aria-pressed={active === index}><span className="manual-note-number">{index + 1}</span><span><strong>{point.title}</strong><small>{point.text}</small></span></button> : <div className="manual-note-static"><span className="manual-note-number">{index + 1}</span><span><strong>{point.title}</strong><small>{point.text}</small></span></div>}</li>)}</ol>
      </figcaption>
    </div><div className="manual-visual-caption">{screen.caption}</div>
  </figure>;
}
