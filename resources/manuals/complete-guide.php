<?php

// Additional screen-specific chapters shared by the general and role manuals.
$screens = [
    'inicio-tienda' => ['Portada de la tienda', 'Cabecera, navegación, banner y primeras categorías.', ['Buscar' => 'Busca un producto por nombre desde la cabecera.', 'Banner principal' => 'Presenta una campaña y puede conducir al catálogo.', 'Categorías favoritas' => 'Abren una selección de productos de la categoría.']],
    'login-cliente' => ['Acceso del cliente', 'Inicio de sesión y enlaces de registro o recuperación.', ['Correo y contraseña' => 'Permiten ingresar con una cuenta existente.', 'Recuperación' => 'Inicia el proceso si olvidaste tu contraseña.', 'Registro' => 'Abre la creación de una cuenta de cliente.']],
    'cuenta-cliente' => ['Acceso a Mi cuenta', 'Sin una sesión iniciada, la ruta de cuenta conduce al acceso del cliente.', ['Iniciar sesión' => 'Usa tu propia cuenta para abrir el perfil y las compras.', 'Recuperación' => 'Solicita recuperar la contraseña si no puedes entrar.', 'Privacidad' => 'No compartas credenciales ni códigos de verificación.']],
    'dashboard' => ['Centro de operaciones', 'Resumen actual y accesos directos a los módulos habilitados.', ['Menú lateral' => 'Muestra las áreas autorizadas para tu cuenta.', 'Seguimiento' => 'Resume pedidos pendientes, pagados, en preparación y alertas de inventario.', 'Accesos rápidos' => 'Abre las tareas y módulos más usados.']],
    'analiticas' => ['Analíticas y reportes', 'Indicadores, gráficos y comparaciones comerciales.', ['Indicadores' => 'Resume ingresos, pedidos, ticket y recurrencia.', 'Ventas' => 'Muestra ingresos completados por mes.', 'Estado de pedidos' => 'Presenta la distribución de los estados disponibles.']],
    'categorias' => ['Categorías', 'Listado y jerarquía de categorías del catálogo.', ['Nueva categoría' => 'Abre el formulario para crear una categoría.', 'Jerarquía' => 'Agrupa categorías principales y subcategorías.', 'Acciones' => 'Permiten editar o solicitar la eliminación.']],
    'marcas' => ['Marcas', 'Listado de marcas disponibles para los productos.', ['Nueva marca' => 'Abre el formulario de una marca.', 'Listado' => 'Muestra el nombre y los productos vinculados.', 'Acciones' => 'Permiten editar o solicitar la eliminación.']],
    'resenas' => ['Moderación de reseñas', 'Consulta y moderación de comentarios de productos.', ['Buscar' => 'Localiza reseñas por producto, cliente o comentario.', 'Contenido' => 'Revisa calificación, comentario y estado.', 'Acciones' => 'Las acciones de moderación dependen de los permisos.']],
    'operacion' => ['Operación de tienda', 'Salud, pagos pendientes y tareas de la tienda.', ['Salud del sistema' => 'Resume disponibilidad y procesos de fondo.', 'Calidad de datos' => 'Señala incidencias o datos de embalaje faltantes.', 'Pagos pendientes' => 'Lista pagos que requieren conciliación.']],
    'cupones' => ['Cupones de descuento', 'Creación y consulta de códigos promocionales.', ['Nuevo cupón' => 'Abre el formulario de un código.', 'Búsqueda y estado' => 'Filtra cupones por código o estado.', 'Listado' => 'Consulta descuento, vigencia, uso y acciones.']],
    'paginas' => ['Páginas informativas', 'Listado de páginas del CMS cuando está habilitado.', ['Nueva página' => 'Inicia una página informativa.', 'Listado' => 'Muestra título, dirección y estado.', 'Acciones' => 'Abren la edición u otras acciones disponibles.']],
    'informacion' => ['Información comercial', 'Datos de la empresa y reglas de negocio.', ['Identidad corporativa' => 'Reúne razón social, nombre comercial y datos fiscales.', 'Reglas de negocio' => 'Contiene límites y condiciones del carrito y entrega.', 'Guardar cambios' => 'Valida y guarda la información del formulario.']],
    'funcionalidades' => ['Funcionalidades del sistema', 'Estados de disponibilidad de los módulos.', ['Funcionalidad' => 'Identifica el módulo y sus dependencias.', 'Estado' => 'Selecciona el estado disponible.', 'Guardar' => 'Aplica el estado elegido para esa funcionalidad.']],
    'inbox' => ['Centro de conversaciones', 'Bandeja, filtros y contexto de atención.', ['Bandeja' => 'Selecciona las conversaciones a consultar.', 'Filtros' => 'Busca por cliente, estado o canal.', 'Conversación' => 'Selecciona un caso para leer y responder.']],
    'banners' => ['Banners de la tienda', 'Administración de imágenes promocionales.', ['Nuevo banner' => 'Abre el formulario de un banner.', 'Listado' => 'Consulta los banners existentes.', 'Destino' => 'Comprueba a dónde conduce cada promoción.']],
    'zonas' => ['Zonas de envío', 'Cobertura y costos de entrega.', ['Nueva zona' => 'Abre el formulario de cobertura.', 'Costo' => 'Consulta el costo asociado a la zona.', 'Estado' => 'Revisa la disponibilidad de la zona.']],
    'metodos' => ['Métodos de pago', 'Listado de medios de pago configurados.', ['Nuevo método' => 'Abre el formulario de un medio de pago.', 'Estado' => 'Revisa qué medios se encuentran activos.', 'Acciones' => 'Edita o elimina conforme a la autorización.']],
    'kardex' => ['Kardex', 'Historial de movimientos de inventario.', ['Registrar movimiento' => 'Abre el formulario de entrada, salida o ajuste.', 'Filtro' => 'Limita el historial por tipo.', 'Historial' => 'Consulta cantidades y motivos.']],
    'trabajadores' => ['Trabajadores', 'Cuentas y roles del equipo.', ['Nuevo trabajador' => 'Inicia la creación de una cuenta.', 'Buscar' => 'Localiza una persona por sus datos.', 'Estado y rol' => 'Revisa el acceso y la función asignada.']],
    'permisos' => ['Roles y permisos', 'Configuración de accesos de un rol.', ['Identificación' => 'Revisa el nombre y descripción del rol.', 'Permisos' => 'Selecciona las acciones autorizadas.', 'Verificación' => 'Comprueba el efecto del cambio en las cuentas afectadas.']],
    'ajustes' => ['Ajustes de la tienda', 'Preferencias generales y conexiones.', ['Secciones' => 'Selecciona el grupo de ajustes.', 'Datos y preferencias' => 'Revisa los valores antes de cambiarlos.', 'Guardar cambios' => 'Guarda y comprueba el ajuste.']],
];

$screen = static function (string $id) use ($screens): array {
    // Reuse captures from current React pages; obsolete modules have no separate image anymore.
    $currentScreens = [
        'inicio-tienda' => 'inicio-tienda-v2',
        'categorias' => 'productos', 'marcas' => 'productos', 'resenas' => 'productos',
        'operacion' => 'dashboard', 'cupones' => 'productos', 'paginas' => 'dashboard',
        'informacion' => 'dashboard', 'funcionalidades' => 'dashboard', 'banners' => 'inicio-tienda-v2',
        'zonas' => 'pedidos', 'metodos' => 'pedidos', 'ajustes' => 'analiticas',
        'auditoria' => 'dashboard', 'conocimiento' => 'inbox', 'campanas' => 'clientes',
    ];
    $imageId = $currentScreens[$id] ?? $id;
    [$title, $description, $points] = $screens[$id];
    $callouts = [];
    foreach ($points as $name => $text) {
        $callouts[] = ['title' => $name, 'text' => $text];
    }

    return ['src' => '/images/manuals/'.$imageId.'.png', 'title' => $title, 'description' => $description,
        'callouts' => $callouts, 'caption' => 'Captura actual de la interfaz. Los datos visibles corresponden al momento de la captura.'];
};

$make = static function (string $id, string $title, string $tag, string $intro, string $location, ?string $permission, string $image, array $steps, array $checks, string $outcome, string $note) use ($screen): array {
    return ['id' => $id, 'title' => $title, 'tag' => $tag, 'intro' => $intro, 'location' => $location,
        'permission' => $permission, 'before' => ['Verifica que el módulo o la función estén habilitados y que tu cuenta tenga el acceso correspondiente.'],
        'sections' => [['title' => 'Paso a paso', 'steps' => $steps], ['title' => 'Comprobación y seguimiento', 'steps' => $checks]],
        'note' => $note, 'outcome' => $outcome, 'screens' => [$screen($image)]];
};

$home = [
    $make('portada', 'Conocer el inicio de la tienda', 'Portada', 'La portada presenta la navegación, campañas y accesos principales que ve el cliente.', 'Tienda → Inicio', null, 'inicio-tienda',
        ['Identifica el logo para volver al inicio, la búsqueda, el acceso a la cuenta, el carrito y el seguimiento del pedido.', 'En la barra de categorías abre el menú o selecciona una categoría disponible.', 'Observa el banner principal: sus flechas, indicadores y control de pausa permiten recorrer las promociones cuando hay varias.', 'Selecciona un banner con enlace para ir al destino configurado y revisa allí las condiciones vigentes.'],
        ['El administrador mantiene los banners desde Promociones → Banners de la tienda.', 'Si la portada cambia, comprueba imagen, destino y visualización móvil; la captura corresponde al estado actual de la portada.'],
        'El cliente identifica cómo encontrar productos y promociones desde el inicio.', 'Un precio incluido en una imagen promocional puede no ser el precio vigente; verifica la ficha.'),
    $make('vitrinas', 'Explorar categorías y ofertas de inicio', 'Descubrimiento', 'La portada agrupa accesos rápidos para descubrir artículos.', 'Tienda → Inicio → Categorías y ofertas', null, 'inicio-tienda',
        ['Desplázate a Categorías favoritas y selecciona una categoría para consultar su catálogo.', 'Cuando existan ofertas, usa el carrusel y el enlace para ver más resultados.', 'Explora los mosaicos comerciales y la vitrina por categorías; sus pestañas cambian la selección visible.', 'Abre una tarjeta o el enlace para ver todos los productos de la categoría.'],
        ['Estas secciones dependen de que existan categorías y productos disponibles.', 'El orden, imágenes y campañas pueden variar con el catálogo publicado.'],
        'El cliente pasa de la portada al catálogo o a la ficha que necesita.', 'Una sección vacía puede deberse a la información disponible o a la configuración de la tienda.'),
    $make('cuenta-tienda', 'Cuenta, carrito y seguimiento', 'Navegación', 'Los accesos de la cabecera acompañan al cliente antes y después de comprar.', 'Tienda → Cabecera', null, 'inicio-tienda',
        ['Usa el acceso de cuenta para iniciar sesión o registrarte cuando lo necesites.', 'Abre el carrito para comprobar los artículos seleccionados y continuar a entrega.', 'Usa Sigue tu pedido para consultar por código y conserva la referencia de compra.', 'Desde la cuenta, revisa las opciones disponibles para datos, direcciones y compras.'],
        ['La disponibilidad de funciones de cuenta depende de la sesión iniciada.', 'Para asistencia, comparte el código del pedido sin entregar la contraseña.'],
        'El cliente encuentra el acceso adecuado para su etapa de compra.', 'Una cuenta de cliente no concede acceso al panel del personal.'),
    $make('acceso-cliente', 'Registrarse e iniciar sesión', 'Cuenta del cliente', 'El acceso de la tienda es independiente del acceso administrativo.', 'Tienda → Iniciar sesión', null, 'login-cliente',
        ['Abre el acceso de cuenta desde la cabecera y elige iniciar sesión o registrarte.', 'Para ingresar, escribe el correo y contraseña de la cuenta o usa la opción de acceso disponible.', 'Si olvidaste la contraseña, abre el enlace de recuperación y sigue las indicaciones.', 'Comprueba que la cuenta abierta corresponde a la persona que realizará la gestión.'],
        ['Cierra la sesión al terminar en un equipo compartido.', 'El registro o acceso social depende de las opciones e integraciones habilitadas.'],
        'El cliente puede acceder a sus datos y compras asociadas.', 'Nunca compartas contraseñas ni códigos de verificación con el equipo de atención.'),
    $make('perfil-cliente', 'Gestionar la cuenta y las listas', 'Cuenta del cliente', 'La cuenta reúne compras, datos, direcciones y listas.', 'Tienda → Mi cuenta', null, 'cuenta-cliente',
        ['Inicia sesión y abre Mi cuenta desde la cabecera.', 'Usa Mis compras para consultar pedidos asociados a la cuenta.', 'En Datos personales o Direcciones abre la sección y utiliza las opciones disponibles para actualizar la información.', 'En Mis listas consulta o administra los artículos guardados; revisa también puntos, dispositivos y otras secciones disponibles.'],
        ['Comprueba cada cambio después de guardar y mantén una dirección útil para la entrega.', 'Los cambios de contacto o seguridad pueden solicitar verificaciones adicionales.'],
        'El cliente encuentra sus datos y recursos de cuenta en un solo lugar.', 'No solicites ni registres contraseñas o datos completos de pago en notas de atención.'),
];

$panel = [
    $make('centro-operaciones', 'Centro de operaciones y filtros', 'Resumen', 'El inicio del panel reúne accesos, filtros e indicadores de la operación.', 'Resumen → Centro de operaciones', 'ver_dashboard', 'dashboard',
        ['Selecciona una tarjeta del centro de operaciones para abrir el área disponible.', 'Si tu cuenta tiene ver_analiticas, utiliza los filtros de fecha o estado para consultar los indicadores.', 'Sin ese permiso, el centro muestra las funciones principales y el resto de accesos autorizados.', 'Las exportaciones de informes requieren ver_analiticas.'],
        ['Compara los datos con el período y los filtros elegidos.', 'Un módulo puede no aparecer si tu cuenta no tiene permiso o la función está deshabilitada.'],
        'El trabajador identifica prioridades y accede al módulo que necesita.', 'Los indicadores son resúmenes; abre el registro de origen antes de tomar una acción sobre un pedido.'),
    $make('reportes', 'Interpretar analíticas y reportes', 'Resumen', 'Los reportes reúnen métricas de ventas, productos y comportamiento del negocio.', 'Resumen → Reportes y analíticas', 'ver_analiticas', 'analiticas',
        ['Consulta los indicadores superiores y lee la descripción de cada uno.', 'Revisa las gráficas de ventas por mes y distribución de estados.', 'Desplázate para explorar productos, categorías, canales y demás análisis disponibles.', 'Si aparece un aviso de métricas no disponibles, comunica el problema al responsable.'],
        ['Distingue una cifra histórica, una cifra del mes y un promedio antes de compararlas.', 'Contrasta cifras relevantes con pedidos y ventas del sistema.'],
        'El responsable dispone de una lectura contextualizada de los resultados.', 'Las métricas pueden tener períodos y criterios diferentes; no las sumes sin revisar su definición.'),
    $make('categorias-detalle', 'Crear y organizar categorías', 'Catálogo', 'La jerarquía de categorías organiza el catálogo y los accesos de la tienda.', 'Catálogo → Categorías', 'gestionar_categorias', 'categorias',
        ['Revisa las categorías y subcategorías existentes para evitar duplicados.', 'Selecciona Nueva categoría o la acción de edición y completa los campos del formulario.', 'Cuando corresponda selecciona la categoría principal y guarda.', 'Vuelve al listado y revisa la jerarquía resultante.'],
        ['Comprueba que los productos estén asociados a la categoría correcta y revisa el catálogo público.', 'Antes de eliminar, revisa el impacto sobre subcategorías y productos vinculados.'],
        'La categoría queda identificada en la jerarquía prevista.', 'La eliminación puede afectar la navegación del catálogo; revisa las restricciones y relaciones.'),
    $make('marcas-detalle', 'Crear y mantener marcas', 'Catálogo', 'Las marcas ayudan a identificar y filtrar los productos.', 'Catálogo → Marcas', 'gestionar_marcas', 'marcas',
        ['Busca una marca equivalente en el listado antes de crearla.', 'Selecciona Nueva marca o editar, completa los campos disponibles y guarda.', 'Vuelve al listado y comprueba el nombre y los productos vinculados.'],
        ['Verifica que las fichas de producto utilicen la marca correcta.', 'Antes de eliminar una marca, revisa las vinculaciones y la confirmación del sistema.'],
        'El catálogo utiliza nombres de marca consistentes.', 'Editar o eliminar una marca puede cambiar la clasificación de varios productos.'),
    $make('resenas-detalle', 'Consultar y moderar reseñas', 'Catálogo', 'Las reseñas conectan opiniones del cliente con la ficha del producto.', 'Catálogo → Reseñas', 'ver_productos', 'resenas',
        ['Busca por producto, cliente o comentario.', 'Lee la calificación, el texto y el estado de la reseña.', 'Si tienes editar_producto, utiliza la acción disponible para cambiar su visibilidad cuando corresponda.', 'La eliminación requiere eliminar_producto y debe seguir el criterio de moderación de la empresa.'],
        ['Comprueba el resultado en el listado y, si está publicada, en la ficha de la tienda.', 'Deriva reclamos que requieran atención personalizada.'],
        'La reseña queda revisada conforme a los permisos y criterios del equipo.', 'Ver reseñas no concede automáticamente acceso a moderarlas o eliminarlas.'),
    $make('operacion-tienda', 'Resolver incidencias de la tienda', 'Ventas y pedidos', 'Operación de tienda concentra incidencias de pagos, tareas y notificaciones.', 'Ventas y pedidos → Operación de tienda', 'editar_pedido', 'operacion',
        ['Revisa disponibilidad comercial, procesos de fondo y calidad de datos.', 'Localiza el pago pendiente por pedido, importe y referencia; abre Conciliar cuando esté disponible.', 'Contrasta el resultado con la evidencia del proveedor y completa los datos solicitados antes de confirmar.', 'Revisa las tareas bloqueadas y notificaciones fallidas; utiliza Resolver solo después de entender el caso.'],
        ['Comprueba nuevamente el estado del pedido y del pago después de la acción.', 'Si faltan dimensiones o datos de catálogo, deriva al responsable del producto.'],
        'La incidencia queda documentada o escalada con una referencia verificable.', 'No apruebes ni repitas un pago sin contrastar el resultado real de la pasarela.'),
    $make('cupones-detalle', 'Crear y revisar cupones', 'Promociones', 'Un cupón aplica un beneficio sujeto a reglas y vigencia.', 'Promociones → Cupones', 'gestionar_cupones', 'cupones',
        ['Busca el código y revisa los filtros de activos, inactivos o expirados.', 'En Nuevo cupón define código, tipo, valor y condiciones del formulario.', 'Revisa importe mínimo, fechas, límite de usos y uso único por cliente cuando corresponda.', 'Guarda y verifica el estado y la vigencia en el listado.'],
        ['Comprueba el cupón en una compra de prueba autorizada.', 'Comunica al equipo las restricciones y la fecha de fin.'],
        'El código queda disponible de acuerdo con sus condiciones configuradas.', 'Un cupón activo puede no aplicar si la compra incumple sus condiciones.'),
    $make('bandeja-detalle', 'Atender desde la bandeja omnicanal', 'Clientes y atención', 'La bandeja organiza conversaciones y contexto de atención.', 'Clientes y atención → Bandeja omnicanal', 'gestionar_omnichannel', 'inbox',
        ['Selecciona la bandeja y filtra por estado, canal o cliente.', 'Abre una conversación y lee el historial antes de responder.', 'Utiliza las acciones disponibles para asignar, transferir o resolver el caso.', 'Cuando sea necesario registra una nota interna pertinente para el siguiente responsable.'],
        ['Comprueba el estado del mensaje y continúa el seguimiento de los casos pendientes.', 'Deriva pagos, cambios de estado y reembolsos a quien tenga el permiso y la responsabilidad.'],
        'La conversación queda atendida o asignada para seguimiento.', 'El acceso a la bandeja no concede acceso a configuración del chatbot ni a modificar pedidos.'),
    $make('cms-detalle', 'Gestionar páginas informativas', 'Administración', 'El CMS permite administrar páginas informativas si la función está habilitada.', 'Administración → Páginas (CMS)', 'gestionar_ajustes', 'paginas',
        ['Comprueba que la función de páginas esté habilitada y abre el listado.', 'Selecciona Nueva página o edita una existente; revisa título, dirección, contenido y estado disponibles.', 'Guarda y verifica la página y sus enlaces en la tienda.'],
        ['Revisa la lectura en móvil y confirma que el contenido esté vigente.', 'Coordina cambios legales o comerciales con el responsable correspondiente.'],
        'La página informativa queda revisada y accesible según su estado.', 'No actives una funcionalidad sin revisar sus dependencias y autorización.'),
    $make('identidad', 'Mantener información comercial', 'Administración', 'Esta sección centraliza identidad de la empresa, datos fiscales y reglas de negocio.', 'Administración → Información comercial', 'gestionar_ajustes', 'informacion',
        ['Revisa los datos actuales de razón social, nombre comercial, RUC y domicilio fiscal.', 'Modifica solo los campos autorizados y comprueba el formato exigido.', 'Revisa las reglas del carrito y entrega antes de cambiarlas.', 'Pulsa Guardar cambios y atiende los mensajes de validación.'],
        ['Comprueba cómo se refleja la información en las áreas conectadas.', 'Coordina valores fiscales y condiciones comerciales con el responsable.'],
        'La información autorizada queda guardada y verificada.', 'Comprueba los datos fiscales vigentes en el formulario antes de guardar cambios.'),
    $make('funciones-detalle', 'Controlar funcionalidades', 'Administración', 'El responsable empresarial controla el estado de funciones y dependencias.', 'Administración → Funcionalidades', 'gestionar_ajustes', 'funcionalidades',
        ['Como admin, revisa la función, su estado actual y las dependencias mostradas.', 'Selecciona uno de los estados disponibles y guarda solo el cambio autorizado.', 'Comprueba la navegación y la ruta afectada después de actualizar el estado.'],
        ['Informa al equipo si cambia su acceso a un módulo.', 'Si existe una dependencia o integración pendiente, coordina su revisión antes de habilitarla.'],
        'La función queda en el estado autorizado y comprobado.', 'La gestión de funcionalidades requiere rol admin además del permiso de ajustes.'),
    $make('banners-detalle', 'Publicar y revisar banners', 'Promociones', 'Los banners destacan campañas y llevan al cliente a un destino configurado.', 'Promociones → Banners de la tienda', 'gestionar_ajustes', 'banners',
        ['Revisa los banners existentes y selecciona Nuevo banner o editar.', 'Completa los datos y carga la imagen según los campos disponibles.', 'Comprueba la posición, vigencia y enlace de destino antes de guardar.', 'Abre la portada para comprobar la imagen y el enlace.'],
        ['Revisa la legibilidad en móvil y retira o actualiza la campaña cuando finalice.', 'Coordina los precios y condiciones comunicados con el catálogo.'],
        'El banner publicado dirige al destino correcto y muestra información vigente.', 'No consideres confirmada una oferta por el texto de la imagen: revisa el producto y sus condiciones.'),
    $make('zonas-detalle', 'Configurar zonas de envío', 'Ventas y pedidos', 'Las zonas permiten administrar cobertura y costos de entrega.', 'Ventas y pedidos → Zonas de envío', 'gestionar_ajustes', 'zonas',
        ['Revisa las zonas existentes antes de crear una nueva.', 'Abre Nueva zona o edita una existente y completa ubicación, costo y estado disponibles.', 'Guarda y revisa el listado y la cobertura configurada.', 'Realiza una prueba autorizada en el checkout con una dirección de la zona.'],
        ['Confirma el importe y la modalidad mostrada antes de comunicar la cobertura.', 'Coordina modificaciones de tarifas con el responsable comercial.'],
        'La cobertura configurada y el costo mostrado quedan comprobados.', 'Las condiciones reales de entrega dependen de la configuración y disponibilidad vigente.'),
    $make('pagos-metodos', 'Configurar medios de pago', 'Ventas y pedidos', 'Los métodos definen las opciones de cobro configuradas en el sistema.', 'Ventas y pedidos → Métodos de pago', 'gestionar_ajustes', 'metodos',
        ['Revisa los métodos registrados y su estado.', 'Abre el formulario de creación o edición y completa los datos autorizados.', 'Guarda y confirma que el estado coincida con la operación preparada.', 'Verifica la opción visible en el proceso correspondiente mediante una prueba autorizada.'],
        ['Coordina la configuración de pasarelas y credenciales con el responsable técnico.', 'Comprueba el resultado de una transacción antes de anunciar el medio como disponible.'],
        'El medio de pago queda configurado y comprobado en el proceso aplicable.', 'No copies credenciales, claves ni información completa de tarjetas en el manual.'),
    $make('kardex-detalle', 'Registrar y consultar movimientos', 'Inventario', 'El Kardex conserva el historial de movimientos por producto.', 'Inventario → Kardex', 'inventario.gestionar', 'kardex',
        ['Filtra por tipo de movimiento y revisa el historial.', 'Para registrar un movimiento selecciona Registrar movimiento y busca la variante exacta.', 'Elige entrada, salida o ajuste; indica cantidad positiva, operación de suma o resta si corresponde y motivo.', 'Revisa los datos y confirma una sola vez.'],
        ['Consulta el registro y el stock final después de guardar.', 'Si hubo una interrupción, busca el movimiento antes de repetirlo.'],
        'El movimiento queda documentado y se puede verificar en el historial.', 'Investiga una diferencia antes de realizar un ajuste.'),
    $make('trabajadores-detalle', 'Crear y mantener cuentas del equipo', 'Administración', 'Cada trabajador necesita una cuenta individual y roles adecuados.', 'Administración → Trabajadores', 'trabajadores.ver', 'trabajadores',
        ['Busca primero a la persona para evitar registros duplicados.', 'El responsable empresarial puede abrir Nuevo trabajador o editar la ficha existente.', 'Completa los datos requeridos y asigna el rol autorizado.', 'Guarda y verifica el estado de la cuenta y sus roles.'],
        ['Ante un cambio de puesto revisa accesos; ante una salida, bloquea la cuenta según el proceso interno.', 'Coordina la modificación de roles con el administrador responsable.'],
        'La cuenta queda identificada y vinculada a la función autorizada.', 'La consulta del directorio no concede por sí sola permiso para modificar cuentas.'),
    $make('roles-detalle', 'Gestionar roles y permisos', 'Administración', 'El rol agrupa permisos y puede estar asignado a varias personas.', 'Administración → Roles y permisos', null, 'permisos',
        ['Consulta los roles y revisa las personas afectadas antes de cambiar permisos.', 'El usuario admin abre la edición, revisa la descripción y selecciona los accesos necesarios.', 'Guarda el cambio y verifica el acceso de una cuenta representativa.', 'Coordina altas, cambios de puesto y bajas con quien gestiona trabajadores.'],
        ['La creación, modificación y eliminación de roles está reservada al rol admin.', 'Los roles base no se renombrarán ni eliminarán; revisa restricciones antes de retirar un rol.'],
        'El perfil concede los permisos necesarios y sus usuarios quedan identificados.', 'Modificar un rol afecta a todas las personas que lo comparten.'),
    $make('ajustes-detalle', 'Revisar ajustes de la tienda', 'Administración', 'Los ajustes reúnen preferencias generales, conexiones y opciones del sistema.', 'Administración → Ajustes de la tienda', 'gestionar_ajustes', 'ajustes',
        ['Selecciona la sección que necesitas revisar.', 'Anota el valor actual y confirma el cambio autorizado.', 'Actualiza el campo correspondiente y pulsa Guardar cambios.', 'Comprueba el funcionamiento de la tienda o integración afectada.'],
        ['Coordina los cambios sensibles con el responsable técnico y comercial.', 'Consulta auditoría si necesitas investigar un cambio registrado.'],
        'El ajuste autorizado queda aplicado y verificado.', 'No modifiques una conexión sin conocer sus efectos y el procedimiento de recuperación.'),
];

foreach ($panel as &$chapter) {
    if (in_array($chapter['id'], ['funciones-detalle', 'roles-detalle'], true)) {
        $chapter['adminOnly'] = true;
    }
}
unset($chapter);

return ['tienda' => $home, 'usuario' => $panel];
