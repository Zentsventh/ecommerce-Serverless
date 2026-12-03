import { useId, useState } from "react";
import { Maximize2 } from "lucide-react";

// Coordinates refer to the demonstration screenshots, in percentages of the image.
const annotations = {
  comparador: [
    { x: 41, y: 42, title: "Productos comparados", text: "Abre la ficha de cada producto desde su nombre o imagen." },
    { x: 32, y: 54, title: "Precio y características", text: "Compara los valores de cada producto en la misma fila." },
    { x: 26, y: 47, title: "Quitar un producto", text: "Retira un artículo de la comparación cuando ya no lo necesites." },
  ],
  "inicio-tienda": [
    { x: 35, y: 4, title: "Búsqueda", text: "Busca productos desde la cabecera de la tienda." },
    { x: 51, y: 37, title: "Banner principal", text: "Presenta una campaña y puede abrir el destino configurado." },
    { x: 13, y: 75, title: "Categorías favoritas", text: "Selecciona una categoría para explorar sus productos." },
  ],
  "login-cliente": [
    { x: 45, y: 41, title: "Credenciales de acceso", text: "Ingresa el correo electrónico y la contraseña de tu cuenta de cliente." },
    { x: 58, y: 51, title: "Recuperar contraseña", text: "Inicia el restablecimiento seguro en caso de olvido de clave." },
    { x: 56, y: 84, title: "Crear cuenta", text: "Abre el formulario de registro para nuevos compradores." },
  ],
  "cuenta-cliente": [
    { x: 16, y: 44, title: "Menú lateral de cuenta", text: "Accede a compras, datos personales, direcciones y listas guardadas." },
    { x: 36, y: 51, title: "Información y direcciones", text: "Actualiza datos de contacto y domicilio principal de entrega." },
    { x: 48, y: 68, title: "Historial de compras", text: "Consulta los pedidos registrados y su estado actual." },
  ],
  dashboard: [
    { x: 50, y: 42, title: "Áreas de trabajo", text: "Abre los módulos disponibles para tu cuenta." },
    { x: 41, y: 91, title: "Filtros", text: "Selecciona fechas o estado para consultar el resumen." },
    { x: 81, y: 15, title: "Exportación", text: "Descarga el reporte disponible en Excel o PDF." },
  ],
  analiticas: [
    { x: 51, y: 29, title: "Indicadores", text: "Consulta ingresos, pedidos, ticket y recurrencia." },
    { x: 47, y: 48, title: "Ventas por mes", text: "Revisa la evolución de ingresos completados." },
    { x: 81, y: 48, title: "Estado de pedidos", text: "Observa la distribución de estados disponible." },
  ],
  categorias: [
    { x: 91, y: 14, title: "Nueva categoría", text: "Abre el formulario de creación." },
    { x: 35, y: 30, title: "Jerarquía", text: "Consulta las categorías y sus subcategorías." },
    { x: 92, y: 30, title: "Acciones", text: "Edita o solicita la eliminación según corresponda." },
  ],
  marcas: [
    { x: 91, y: 14, title: "Nueva marca", text: "Abre el formulario de creación de marca." },
    { x: 34, y: 30, title: "Listado", text: "Revisa los nombres y productos vinculados." },
    { x: 92, y: 30, title: "Acciones", text: "Edita o solicita la eliminación de la marca." },
  ],
  resenas: [
    { x: 38, y: 25, title: "Buscar", text: "Localiza reseñas por producto, cliente o comentario." },
    { x: 62, y: 31, title: "Contenido", text: "Consulta calificación, comentario y estado." },
    { x: 91, y: 31, title: "Acciones", text: "Modera según los permisos y criterios aplicables." },
  ],
  operacion: [
    { x: 37, y: 24, title: "Salud del sistema", text: "Revisa disponibilidad y procesos de fondo." },
    { x: 77, y: 32, title: "Calidad de datos", text: "Identifica incidencias y datos de embalaje faltantes." },
    { x: 55, y: 66, title: "Pagos pendientes", text: "Localiza las operaciones que requieren conciliación." },
  ],
  cupones: [
    { x: 91, y: 13, title: "Nuevo cupón", text: "Abre el formulario para registrar un código." },
    { x: 38, y: 23, title: "Búsqueda y estado", text: "Filtra por código o estado del cupón." },
    { x: 52, y: 32, title: "Listado", text: "Consulta el descuento, vigencia y uso." },
  ],
  paginas: [
    { x: 90, y: 17, title: "Nueva página", text: "Inicia una página informativa si el CMS está habilitado." },
    { x: 49, y: 26, title: "Listado", text: "Revisa título, dirección y estado de las páginas." },
  ],
  informacion: [
    { x: 43, y: 40, title: "Identidad empresarial", text: "Revisa datos comerciales y fiscales." },
    { x: 82, y: 41, title: "Reglas de negocio", text: "Consulta los límites del carrito y las condiciones de entrega." },
    { x: 90, y: 12, title: "Guardar cambios", text: "Valida y guarda la información autorizada." },
  ],
  funcionalidades: [
    { x: 39, y: 31, title: "Funcionalidad", text: "Identifica el módulo y sus dependencias." },
    { x: 86, y: 33, title: "Estado", text: "Selecciona un estado disponible para la función." },
    { x: 92, y: 33, title: "Guardar", text: "Aplica el cambio de estado autorizado." },
  ],
  catalogo: [
    { x: 30, y: 4, title: "Buscar productos", text: "Escribe el nombre de lo que necesitas en la barra de búsqueda." },
    { x: 13, y: 38, title: "Filtrar resultados", text: "Acota la búsqueda por categoría, marca o precio." },
    { x: 33, y: 58, title: "Elegir un producto", text: "Abre la ficha o agrega el artículo al carrito." },
  ],
  producto: [
    { x: 29, y: 46, title: "Revisar la imagen", text: "Amplía la fotografía y compárala con la descripción." },
    { x: 65, y: 41, title: "Precio y disponibilidad", text: "Comprueba el importe y las unidades disponibles." },
    { x: 75, y: 68, title: "Añadir al carrito", text: "Ajusta la cantidad y agrega el producto a tu selección." },
  ],
  carrito: [
    { x: 57, y: 42, title: "Ajustar cantidad", text: "Usa los controles para cambiar unidades o retirar el artículo." },
    { x: 80, y: 54, title: "Revisar el resumen", text: "Comprueba los productos y el subtotal antes de continuar." },
    { x: 79, y: 67, title: "Continuar", text: "Pasa a los datos de entrega; todavía no se realiza ningún cobro." },
  ],
  entrega: [
    { x: 38, y: 47, title: "Forma de entrega", text: "Selecciona envío a domicilio o retiro cuando esté disponible." },
    { x: 35, y: 68, title: "Datos del receptor", text: "Completa los campos obligatorios de la persona que recibe." },
    { x: 79, y: 59, title: "Resumen", text: "Comprueba productos y costo estimado de entrega." },
  ],
  pago: [
    { x: 35, y: 70, title: "Correo de contacto", text: "Verifica el correo donde recibirás la información del pedido." },
    { x: 53, y: 85, title: "Confirmar correo", text: "Confirma los datos para continuar con las opciones de pago." },
    { x: 80, y: 66, title: "Total estimado", text: "Revisa productos, envío y total antes de pagar." },
  ],
  confirmacion: [
    { x: 64, y: 50, title: "Código del pedido", text: "Guarda esta referencia para consultar o solicitar ayuda." },
    { x: 64, y: 56, title: "Estado y total", text: "Comprueba el resultado mostrado y el importe de la compra." },
    { x: 38, y: 68, title: "Seguimiento", text: "Abre el seguimiento para consultar el avance del pedido." },
  ],
  seguimiento: [
    { x: 43, y: 41, title: "Código de pedido", text: "Introduce la referencia recibida al finalizar la compra." },
    { x: 65, y: 41, title: "Buscar", text: "Consulta el estado asociado a ese código." },
  ],
  acceso: [
    { x: 48, y: 46, title: "Correo de acceso", text: "Ingresa el correo de tu cuenta de trabajador." },
    { x: 48, y: 54, title: "Contraseña", text: "Escribe tu contraseña sin compartirla con otras personas." },
    { x: 49, y: 67, title: "Iniciar sesión", text: "Accede al panel con las credenciales de tu cuenta." },
  ],
  productos: [
    { x: 90, y: 13, title: "Nuevo producto", text: "Abre el formulario para registrar un artículo." },
    { x: 68, y: 26, title: "Buscar y filtrar", text: "Localiza productos por categoría, marca, nombre o SKU." },
    { x: 92, y: 44, title: "Acciones del producto", text: "Consulta, edita o elimina usando las acciones disponibles." },
  ],
  inventario: [
    { x: 55, y: 23, title: "Resumen del inventario", text: "Consulta entradas, salidas, ajustes y existencias del período." },
    { x: 40, y: 53, title: "Buscar y filtrar", text: "Busca por producto o SKU y aplica los filtros disponibles." },
    { x: 27, y: 32, title: "Ajuste y Kardex", text: "Abre el registro de movimientos para ajustar o consultar el historial." },
  ],
  kardex: [
    { x: 86, y: 16, title: "Registrar movimiento", text: "Abre el formulario de entrada, salida o ajuste de inventario. " },
    { x: 36, y: 34, title: "Tipo de movimiento", text: "Filtra el historial por el tipo de operación." },
    { x: 59, y: 44, title: "Historial", text: "Revisa producto, cantidad, stock final y motivo de cada movimiento." },
  ],
  pedidos: [
    { x: 45, y: 27, title: "Buscar pedidos", text: "Filtra por código, documento, correo o fechas." },
    { x: 78, y: 45, title: "Estado", text: "Revisa el estado del pedido antes de continuar." },
    { x: 91, y: 45, title: "Ver detalle", text: "Abre la compra para verificar pago, artículos y entrega." },
  ],
  pos: [
    { x: 43, y: 23, title: "Buscar productos", text: "Busca por nombre o código de barras para añadir artículos." },
    { x: 82, y: 28, title: "Ticket de venta", text: "Revisa la selección, descuentos y total de la venta." },
    { x: 89, y: 89, title: "Cobrar", text: "Elige el medio de pago y confirma la venta una sola vez." },
  ],
  clientes: [
    { x: 35, y: 48, title: "Buscar clientes", text: "Busca por contacto y filtra por estado o segmento." },
    { x: 90, y: 20, title: "Nuevo cliente", text: "Abre el formulario de registro del cliente." },
    { x: 90, y: 73, title: "Acciones del cliente", text: "Consulta o modifica la ficha con las acciones disponibles." },
  ],
  inbox: [
    { x: 28, y: 28, title: "Bandeja de atención", text: "Selecciona el grupo de conversaciones que quieres consultar." },
    { x: 29, y: 49, title: "Búsqueda y filtros", text: "Busca un cliente y filtra por estado o canal." },
    { x: 61, y: 56, title: "Conversación", text: "Selecciona una conversación de la lista para leerla y responder." },
  ],
  roles: [
    { x: 90, y: 17, title: "Nuevo rol", text: "Inicia la creación de un perfil de acceso." },
    { x: 47, y: 29, title: "Buscar rol", text: "Localiza un perfil por nombre o descripción." },
    { x: 89, y: 48, title: "Editar permisos", text: "Abre la edición del rol para revisar sus accesos." },
  ],
  permisos: [
    { x: 48, y: 39, title: "Identificación", text: "Revisa el nombre y la descripción del perfil." },
    { x: 48, y: 70, title: "Permisos", text: "Activa solo los accesos necesarios para las tareas del rol." },
  ],
  trabajadores: [
    { x: 90, y: 17, title: "Nuevo trabajador", text: "Abre el registro de un integrante del equipo." },
    { x: 43, y: 29, title: "Buscar trabajador", text: "Busca por nombre, correo o documento." },
    { x: 67, y: 53, title: "Rol y estado", text: "Revisa el rol asignado y si la cuenta está activa." },
  ],
  ajustes: [
    { x: 31, y: 28, title: "Secciones de ajustes", text: "Selecciona la sección de configuración que necesitas revisar." },
    { x: 58, y: 42, title: "Datos de la empresa", text: "Revisa la información utilizada por la tienda y sus reportes." },
    { x: 85, y: 95, title: "Guardar cambios", text: "Guarda y verifica los cambios autorizados." },
  ],
  zonas: [
    { x: 90, y: 14, title: "Nueva zona", text: "Abre el formulario para configurar una zona de envío." },
    { x: 61, y: 24, title: "Cobertura y costo", text: "Consulta las zonas, costos y estado en el listado." },
  ],
  metodos: [
    { x: 91, y: 14, title: "Nuevo método", text: "Inicia la configuración de un medio de pago." },
    { x: 67, y: 29, title: "Estado y acciones", text: "Revisa si el método está activo y utiliza sus acciones de gestión." },
  ],
  campanas: [
    { x: 91, y: 14, title: "Nueva promoción", text: "Abre el formulario para crear una promoción." },
    { x: 59, y: 31, title: "Listado", text: "Consulta fechas, descuentos, productos y estado de las promociones." },
  ],
  banners: [
    { x: 87, y: 18, title: "Nuevo banner", text: "Abre el formulario de un banner para la tienda." },
    { x: 58, y: 50, title: "Crear el primero", text: "Cuando no hay banners, esta acción también inicia el registro." },
  ],
  conocimiento: [
    { x: 92, y: 18, title: "Nueva fuente", text: "Inicia el registro de una fuente de conocimiento." },
    { x: 41, y: 53, title: "Configurar el asistente", text: "Revisa las instrucciones y opciones disponibles del asistente." },
    { x: 80, y: 53, title: "Probar respuestas", text: "Escribe una pregunta de prueba para revisar el comportamiento." },
  ],
  auditoria: [
    { x: 47, y: 27, title: "Evento y responsable", text: "Consulta quién realizó una acción y qué evento se registró." },
    { x: 76, y: 27, title: "Contexto del registro", text: "Revisa el módulo, dispositivo y fecha cuando existan registros." },
  ],
  "panel-rol-admin": [
    { x: 9, y: 43, title: "Menú lateral", text: "Accede a las áreas y a la administración de roles." },
    { x: 52, y: 38, title: "Áreas de trabajo", text: "Abre los módulos disponibles para la cuenta." },
    { x: 7, y: 96, title: "Sesión activa", text: "Identifica la cuenta del responsable empresarial." },
  ],
  "panel-rol-administracion": [
    { x: 9, y: 43, title: "Menú lateral", text: "Consulta las secciones habilitadas para la cuenta." },
    { x: 51, y: 40, title: "Áreas de trabajo", text: "Abre las funciones comerciales y administrativas disponibles." },
    { x: 40, y: 74, title: "Filtros e indicadores", text: "Consulta el resumen si la cuenta tiene acceso a analíticas." },
  ],
  "panel-rol-cajero": [
    { x: 9, y: 45, title: "Menú lateral", text: "Navega por las secciones habilitadas para la cuenta." },
    { x: 52, y: 50, title: "Funciones principales", text: "Abre el punto de venta y otras herramientas autorizadas." },
    { x: 31, y: 27, title: "Espacio de trabajo", text: "Comprueba el rol y los accesos disponibles." },
  ],
  "panel-rol-almacen": [
    { x: 9, y: 45, title: "Menú lateral", text: "Navega por las secciones habilitadas para la cuenta." },
    { x: 52, y: 50, title: "Funciones principales", text: "Abre inventario, Kardex o productos cuando estén habilitados." },
    { x: 31, y: 27, title: "Espacio de trabajo", text: "Comprueba el rol y los accesos disponibles." },
  ],
  "panel-rol-atencion": [
    { x: 9, y: 45, title: "Menú lateral", text: "Navega por las secciones habilitadas para la cuenta." },
    { x: 52, y: 50, title: "Funciones principales", text: "Abre la bandeja y las consultas autorizadas." },
    { x: 31, y: 27, title: "Espacio de trabajo", text: "Comprueba el rol y los accesos disponibles." },
  ],
};

export default function ScreenGuide({ screen, onExpand }) {
  const id = screen.src.split("/").pop().replace(/\.png$/, "");
  const roleScreenBase = { "pos-cajero": "pos", "inventario-almacen": "inventario", "kardex-almacen": "kardex", "inbox-atencion": "inbox", "pedidos-atencion": "pedidos" };
  const points = annotations[id] || annotations[roleScreenBase[id]] || [];
  const [active, setActive] = useState(0);
  const arrowId = `manual-arrow-${useId().replace(/:/g, "")}`;
  const selected = points[active];
  // Keep every badge inside the image, including points near its edges.
  const markerX = (point) => Math.max(4, Math.min(96, point.x + (point.x > 85 ? -4.5 : 4.5)));
  const markerY = (point) => Math.max(5, Math.min(95, point.y + (point.y < 10 ? 7.5 : -7)));

  return <figure className="manual-visual">
    <div className="manual-visual-top"><div><span className="manual-eyebrow">GUÍA VISUAL</span><h3>{screen.title}</h3><p>{screen.description}</p></div>{onExpand && <button type="button" className="manual-expand" onClick={() => onExpand(screen)}><Maximize2 size={16} /> Ampliar</button>}</div>
    <div className="manual-visual-layout">
      <div className="manual-image-stage">
        <img src={`/admin/manuales/imagen/${encodeURIComponent(screen.src.split('/').pop())}`} alt={screen.title} loading="lazy" />
        {selected && <svg className="manual-annotation-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#004797" /></marker></defs><line x1={markerX(selected)} y1={markerY(selected)} x2={selected.x} y2={selected.y} markerEnd={`url(#${arrowId})`} /><circle cx={selected.x} cy={selected.y} r="0.8" fill="#004797" stroke="white" strokeWidth="0.3" /></svg>}
        {points.map((point, index) => <button type="button" key={point.title} className={`manual-hotspot ${active === index ? "active" : ""}`} style={{left:`clamp(14px, ${markerX(point)}%, calc(100% - 14px))`,top:`clamp(14px, ${markerY(point)}%, calc(100% - 14px))`}} onClick={() => setActive(index)} aria-label={`${index + 1}. ${point.title}`} aria-pressed={active === index}>{index + 1}</button>)}
      </div>
      <figcaption className="manual-visual-notes"><span className="manual-eyebrow">{points.length ? "SELECCIONA UN PUNTO" : "QUÉ OBSERVAR"}</span>
        <ol>{(points.length ? points : screen.callouts).map((point, index) => <li key={point.title}>{points.length ? <button type="button" className={active === index ? "active" : ""} onClick={() => setActive(index)} aria-pressed={active === index}><span className="manual-note-number">{index + 1}</span><span><strong>{point.title}</strong><small>{point.text}</small></span></button> : <div className="manual-note-static"><span className="manual-note-number">{index + 1}</span><span><strong>{point.title}</strong><small>{point.text}</small></span></div>}</li>)}</ol>
      </figcaption>
    </div><div className="manual-visual-caption">{screen.caption}</div>
  </figure>;
}
