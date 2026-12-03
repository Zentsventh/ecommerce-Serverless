<?php

/** @var array<string, mixed> $library */

// The reference screenshots and their captions come from the shared library.
$screens = [];
foreach ($library['books'] as $book) {
    foreach ($book['chapters'] as $chapter) {
        foreach ($chapter['screens'] as $screen) {
            $screens[basename($screen['src'], '.png')] = $screen;
        }
    }
}
$screens['inbox'] = [
    'src' => '/images/manuals/inbox.png', 'title' => 'Centro de conversaciones',
    'description' => 'Bandeja de atención con filtros, lista de conversaciones y contexto del cliente.',
    'callouts' => [
        ['title' => 'Bandeja de atención', 'text' => 'Selecciona qué conversaciones consultar.'],
        ['title' => 'Filtros y búsqueda', 'text' => 'Busca al cliente o filtra por canal y estado.'],
        ['title' => 'Área de conversación', 'text' => 'Selecciona una conversación para consultar y responder sus mensajes.'],
    ],
    'caption' => 'Captura de la interfaz real · datos de demostración · 02/12/2026',
];
foreach (['pos-cajero' => 'pos', 'inventario-almacen' => 'inventario', 'kardex-almacen' => 'kardex', 'inbox-atencion' => 'inbox', 'pedidos-atencion' => 'pedidos'] as $roleScreen => $baseScreen) {
    $screens[$roleScreen] = $screens[$baseScreen];
    $screens[$roleScreen]['src'] = '/images/manuals/'.$roleScreen.'.png';
}
$screens['panel-rol-admin'] = [
    'src' => '/images/manuals/panel-rol-admin.png',
    'title' => 'Panel de control: Responsable empresarial',
    'description' => 'Centro de operaciones del responsable empresarial con sus áreas y herramientas disponibles.',
    'callouts' => [
        ['title' => 'Menú lateral', 'text' => 'Navega por las áreas habilitadas, incluidos roles y funcionalidades.'],
        ['title' => 'Áreas de trabajo', 'text' => 'Abre los módulos disponibles desde el centro de operaciones.'],
        ['title' => 'Sesión activa (Admin)', 'text' => 'Cuenta de dirección con control total de la plataforma.'],
    ],
    'caption' => 'Captura real del panel de control · perfil admin · 02/12/2026',
];
$screens['panel-rol-administracion'] = [
    'src' => '/images/manuals/panel-rol-administracion.png',
    'title' => 'Panel de control: Administración',
    'description' => 'Panel de administración con las áreas correspondientes a los permisos del perfil capturado.',
    'callouts' => [
        ['title' => 'Menú administrativo', 'text' => 'Selecciona una sección disponible para la cuenta.'],
        ['title' => 'Áreas disponibles', 'text' => 'Abre las funciones habilitadas para la cuenta.'],
        ['title' => 'Sesión', 'text' => 'Identifica el perfil de administración.'],
    ],
    'caption' => 'Captura real del panel de control · perfil administracion · 02/12/2026',
];
$screens['panel-rol-cajero'] = [
    'src' => '/images/manuals/panel-rol-cajero.png',
    'title' => 'Panel de control: Ventas y caja',
    'description' => 'Espacio de ventas y caja con las funciones principales disponibles para la cuenta.',
    'callouts' => [
        ['title' => 'Menú lateral', 'text' => 'Consulta las secciones habilitadas.'],
        ['title' => 'Funciones principales', 'text' => 'Accede al punto de venta y otras herramientas autorizadas.'],
        ['title' => 'Espacio de trabajo', 'text' => 'Comprueba el rol de la cuenta.'],
    ],
    'caption' => 'Captura real del panel de control · perfil cajero · 02/12/2026',
];
$screens['panel-rol-almacen'] = [
    'src' => '/images/manuals/panel-rol-almacen.png',
    'title' => 'Panel de control: Almacén',
    'description' => 'Espacio de almacén con accesos a existencias, Kardex y catálogo según los permisos asignados.',
    'callouts' => [
        ['title' => 'Menú lateral', 'text' => 'Consulta las secciones habilitadas para almacén.'],
        ['title' => 'Funciones principales', 'text' => 'Abre inventario, Kardex o productos cuando estén habilitados.'],
        ['title' => 'Espacio de trabajo', 'text' => 'Comprueba el rol de la cuenta.'],
    ],
    'caption' => 'Captura real del panel de control · perfil almacen · 02/12/2026',
];
$screens['panel-rol-atencion'] = [
    'src' => '/images/manuals/panel-rol-atencion.png',
    'title' => 'Panel de control: Atención digital',
    'description' => 'Espacio de atención con accesos a conversaciones y consultas según los permisos asignados.',
    'callouts' => [
        ['title' => 'Menú lateral', 'text' => 'Consulta las secciones habilitadas para atención.'],
        ['title' => 'Funciones principales', 'text' => 'Abre la bandeja y las consultas autorizadas.'],
        ['title' => 'Espacio de trabajo', 'text' => 'Comprueba el rol de la cuenta.'],
    ],
    'caption' => 'Captura real del panel de control · perfil atencion_digital · 02/12/2026',
];

$chapter = static function (string $id, string $title, string $tag, string $intro, string $location, ?string $permission, string $screen, array $steps, array $checks, string $outcome, string $note) use ($screens): array {
    return [
        'id' => $id, 'title' => $title, 'tag' => $tag, 'intro' => $intro,
        'location' => $location, 'permission' => $permission,
        'before' => ['Cuenta individual activa y acceso al panel.', 'Las acciones disponibles dependen de los permisos vigentes de tu cuenta.'],
        'sections' => [
            ['title' => 'Cómo realizar la tarea', 'steps' => $steps],
            ['title' => 'Comprobación y coordinación', 'steps' => $checks],
        ],
        'outcome' => $outcome, 'note' => $note, 'screens' => [$screens[$screen]],
    ];
};

$definitions = [
    [
        'role' => 'admin', 'id' => 'rol-admin', 'title' => 'Responsable empresarial',
        'description' => 'Dirección, permisos y supervisión de la operación.',
        'chapters' => [
            $chapter('acceso', 'Opciones del panel para Responsable empresarial', 'Panel por rol',
                'El responsable empresarial puede supervisar las áreas habilitadas desde el Centro de operaciones.', 'Panel → Centro de operaciones (rol admin)', null, 'panel-rol-admin',
                ['Usa las tarjetas para abrir las áreas disponibles y el menú lateral para navegar.', 'La administración de roles está reservada al responsable empresarial.', 'Cierra tu sesión al finalizar la supervisión en equipos compartidos.'],
                ['Verifica periódicamente qué permisos conserva cada rol operativo.', 'Consulta Registro de auditoría ante cambios sensibles de seguridad o configuración.'],
                'Acceso global verificado sobre tienda, catálogo, inventario, ventas, atención y gobierno.', 'Reserva el rol admin únicamente a responsables de dirección.'),
            $chapter('accesos', 'Definir roles y permisos', 'Gobierno', 'Controla quién puede acceder y qué acciones puede realizar.', 'Administración → Roles y permisos', null, 'permisos',
                ['Consulta los roles existentes y revisa las personas afectadas antes de modificar uno.', 'Abre la edición del rol, selecciona únicamente los permisos necesarios y guarda.', 'La creación, modificación y eliminación de roles requiere el rol admin; los roles base no pueden renombrarse ni eliminarse.'],
                ['Verifica con un usuario representativo las opciones que aparecen y las acciones habilitadas.', 'Documenta la aprobación y el motivo del cambio según el procedimiento interno.'],
                'El rol conserva solo los accesos necesarios para el trabajo asignado.', 'Los permisos se aplican a todos los usuarios que comparten el rol.'),
            $chapter('equipo', 'Administrar cuentas del equipo', 'Personas', 'Mantén cuentas individuales y roles acordes con la función.', 'Administración → Trabajadores', 'trabajadores.ver', 'trabajadores',
                ['Busca la ficha antes de crear otra cuenta.', 'El responsable empresarial registra o actualiza los datos y asigna el rol autorizado.', 'Ante una salida, bloquea la cuenta y revisa quién asumirá sus tareas.'],
                ['Confirma el estado de la cuenta y los roles asignados.', 'La consulta requiere trabajadores.ver; administrar cuentas requiere el rol admin.'],
                'Cada integrante tiene una cuenta identificable y accesos revisados.', 'No incluyas contraseñas en notas ni documentación.'),
            $chapter('supervision', 'Revisar pedidos y excepciones', 'Operación', 'Supervisa la continuidad de los pedidos y las incidencias pendientes.', 'Ventas y pedidos → Pedidos web', 'ver_pedidos', 'pedidos',
                ['Filtra por código, cliente o fecha y abre el detalle del pedido.', 'Revisa artículos, modalidad de entrega, estado del pedido y resultado del pago.', 'Coordina la preparación, entrega o atención de la incidencia con el área correspondiente.'],
                ['Los cambios de estado y reembolsos requieren editar_pedido; verifica el resultado de la operación.', 'Si existe un pago incierto, revisa Operación de tienda antes de autorizar otro cobro.'],
                'La incidencia tiene responsable y una referencia verificable.', 'Un pedido y un pago tienen estados independientes.'),
            $chapter('ajustes', 'Revisar configuración y auditoría', 'Control', 'Antes de cambiar la tienda, verifica el impacto y deja trazabilidad.', 'Administración → Ajustes de la tienda', 'gestionar_ajustes', 'ajustes',
                ['Revisa los valores actuales y confirma qué parte de la tienda depende de ellos.', 'Realiza el cambio autorizado y guarda.', 'Consulta la tienda o el proceso afectado para comprobar el resultado.'],
                ['Consulta Registro de auditoría para investigar eventos disponibles.', 'Funcionalidades requiere además el rol admin; evalúa el alcance antes de activarlas o desactivarlas.'],
                'La configuración se aplica y se comprueba con una referencia de cambio.', 'No publiques credenciales ni datos sensibles en este manual.'),
        ],
    ],
    [
        'role' => 'administracion', 'id' => 'rol-administracion', 'title' => 'Administración',
        'description' => 'Pedidos, catálogo, clientes y coordinación comercial.',
        'chapters' => [
            $chapter('acceso', 'Opciones del panel para Administración', 'Panel por rol',
                'El Centro de operaciones presenta las herramientas comerciales y administrativas habilitadas para la cuenta.', 'Panel → Centro de operaciones (rol administracion)', null, 'panel-rol-administracion',
                ['Utiliza las tarjetas y el menú lateral para abrir las áreas disponibles.', 'Si tienes ver_analiticas, el centro muestra indicadores e informes del período seleccionado.', 'Cierra tu sesión al terminar la jornada administrativa.'],
                ['Coordina con Almacén los ajustes de stock físico y con Atención digital el soporte en bandeja.', 'Comprueba los permisos efectivos antes de asumir que una acción está disponible.'],
                'El personal identifica las herramientas administrativas autorizadas.', 'Los roles y permisos pueden personalizarse; administrar roles requiere el rol admin.'),
            $chapter('pedidos', 'Gestionar pedidos web', 'Ventas', 'Coordina la compra desde su registro hasta la entrega.', 'Ventas y pedidos → Pedidos web', 'ver_pedidos', 'pedidos',
                ['Busca el pedido por código, correo o fecha y entra en Ver detalle.', 'Revisa artículos, cantidades, dirección o retiro y estado del pago.', 'Si cuentas con editar_pedido, actualiza el estado solo después de realizar la acción correspondiente.'],
                ['Para envío, sigue el flujo aplicable de preparación, envío y cierre; para retiro utiliza las acciones de recogida disponibles.', 'Deriva los pagos pendientes o inciertos para revisión antes de prometer la entrega.'],
                'El pedido queda revisado y coordinado con almacén y atención.', 'No marques una operación como pagada sin confirmar el pago.'),
            $chapter('catalogo', 'Mantener productos', 'Catálogo', 'Revisa la información que el cliente ve antes de comprar.', 'Catálogo → Productos', 'ver_productos', 'productos',
                ['Busca por nombre o SKU para evitar duplicados.', 'Abre la ficha; con el permiso correspondiente crea o edita datos, categoría, marca, imágenes y variantes.', 'Guarda y comprueba el resultado en la ficha y en la tienda cuando corresponda.'],
                ['Coordina precios y disponibilidad con las áreas responsables.', 'Las acciones de crear, editar y eliminar usan permisos separados.'],
                'La información publicada coincide con el producto disponible.', 'Comprueba la variante antes de cambiar precio o datos.'),
            $chapter('clientes', 'Consultar y actualizar clientes', 'Personas', 'Ubica la ficha correcta antes de gestionar una solicitud.', 'Clientes y atención → Clientes', 'ver_usuarios', 'clientes',
                ['Busca por nombre, correo u otro dato disponible y abre la ficha.', 'Revisa el contexto y los datos necesarios para la solicitud.', 'Si tienes editar_usuario, realiza el cambio autorizado y vuelve a comprobarlo.'],
                ['Deriva las solicitudes de acceso o datos que excedan tu función.', 'Registra solo información pertinente para la atención.'],
                'La solicitud queda asociada al cliente correcto.', 'Ver información no implica autorización para modificarla.'),
            $chapter('campanas', 'Coordinar promociones y contenido', 'Comercial', 'Comprueba condiciones y vigencia antes de publicar.', 'Promociones → Promociones', 'gestionar_cupones', 'campanas',
                ['Revisa campañas existentes y crea o edita la promoción autorizada.', 'Comprueba artículos, fechas, descuentos y condiciones disponibles en el formulario.', 'Verifica el resultado en una compra de prueba autorizada.'],
                ['Para banners y ajustes se necesita gestionar_ajustes.', 'Coordina con atención el mensaje que verá el cliente.'],
                'La campaña comunicada coincide con sus condiciones configuradas.', 'No supongas que un cupón se aplica hasta comprobar su validación.'),
            $chapter('ajustes', 'Comprobar ajustes y reportes', 'Seguimiento', 'Supervisa resultados y cambios de la tienda según tus permisos.', 'Administración → Ajustes de la tienda', 'gestionar_ajustes', 'ajustes',
                ['Revisa el ajuste actual, confirma el cambio autorizado y guarda.', 'Comprueba la tienda o el proceso afectado después del cambio.', 'Consulta Reportes y analíticas con el período adecuado si tienes ver_analiticas.'],
                ['Comunica discrepancias al responsable empresarial.', 'La gestión de roles y funcionalidades tiene restricciones adicionales de administrador.'],
                'La configuración y sus resultados quedan revisados.', 'No cambies parámetros de pago o entrega sin coordinación operativa.'),
        ],
    ],
    [
        'role' => 'cajero', 'id' => 'rol-cajero', 'title' => 'Ventas y caja',
        'description' => 'Venta en POS, cobro, ticket y atención en mostrador.',
        'chapters' => [
            $chapter('acceso', 'Opciones del panel para Ventas y caja', 'Panel por rol',
                'El centro de operaciones destaca herramientas de venta y consulta disponibles para la cuenta.', 'Panel → Centro de operaciones (rol cajero)', null, 'panel-rol-cajero',
                ['Comprueba el rol en Tu espacio de trabajo.', 'Abre Punto de venta desde Funciones principales si tienes pos.vender.', 'Utiliza el menú lateral para acceder a las demás secciones habilitadas.'],
                ['Si necesitas validar stock físico o cambios de pedido web, coordina con Almacén o Administración.', 'Cierra la sesión en el terminal POS al concluir tu turno.'],
                'El cajero identifica sus accesos de cobro presencial y consulta comercial.', 'Los accesos dependen de los permisos efectivos y pueden variar entre cuentas.'),
            $chapter('venta', 'Registrar una venta en POS', 'Venta', 'Selecciona artículos y revisa el ticket antes de cobrar.', 'Ventas y pedidos → Punto de venta', 'pos.vender', 'pos-cajero',
                ['Busca por nombre o código y selecciona el producto correcto.', 'Confirma variante, cantidad y precio con el cliente; revisa el detalle del ticket.', 'Ingresa los datos del cliente si corresponde, elige el medio de pago y confirma Cobrar una sola vez.'],
                ['Espera la respuesta y abre el ticket disponible para impresión.', 'Si se interrumpe la conexión, revisa el historial antes de repetir la operación.'],
                'La venta queda registrada y el ticket está disponible.', 'No repitas un cobro sin confirmar el resultado anterior.'),
            $chapter('cierre', 'Consultar historial y cerrar el turno', 'Control de caja', 'Contrasta las ventas registradas con los cobros recibidos.', 'Punto de venta → Historial', 'pos.vender', 'pos-cajero',
                ['Abre Historial en la cabecera del POS y localiza las ventas del turno.', 'Revisa importes, medio de pago y referencias disponibles.', 'Contrasta el registro con el dinero y comprobantes recibidos según el procedimiento interno.'],
                ['Comunica diferencias y entrega las referencias al responsable.', 'Si falta una venta, busca antes de volver a registrar el cobro.'],
                'El responsable recibe el resultado y las diferencias del turno.', 'El historial de POS no sustituye la conciliación del medio de pago.'),
            $chapter('consulta', 'Consultar productos y pedidos', 'Atención', 'Responde consultas usando la información disponible en el panel.', 'Catálogo → Productos / Ventas y pedidos → Pedidos web', 'ver_pedidos', 'pedidos',
                ['Busca el pedido por código o dato disponible y abre su detalle.', 'Comprueba artículos, estado y modalidad de entrega.', 'Si la consulta requiere modificar el pedido, deriva al personal con editar_pedido.'],
                ['Para consultar productos necesitas ver_productos; confirma la variante y disponibilidad.', 'No prometas un reembolso ni cambies un estado que no está bajo tu responsabilidad.'],
                'El cliente recibe información verificada o una derivación clara.', 'Ver pedidos no concede permiso para modificarlos.'),
            $chapter('cliente', 'Identificar al cliente', 'Atención', 'Evita duplicar fichas y protege la información del cliente.', 'Clientes y atención → Clientes', 'ver_usuarios', 'clientes',
                ['Busca al cliente con los datos que proporcione y revisa la ficha correcta.', 'Usa únicamente los datos necesarios para atender la venta o consulta.', 'Si se necesita crear o modificar una ficha, deriva a quien tenga editar_usuario.'],
                ['Verifica el identificador antes de asociar una venta.', 'No solicites contraseñas ni códigos de seguridad.'],
                'La atención queda vinculada a la persona correcta.', 'El permiso de consulta no habilita por sí solo la edición.'),
        ],
    ],
    [
        'role' => 'almacen', 'id' => 'rol-almacen', 'title' => 'Almacén',
        'description' => 'Existencias, movimientos, Kardex y coordinación de pedidos.',
        'chapters' => [
            $chapter('acceso', 'Opciones del panel para Almacén', 'Panel por rol',
                'El centro de operaciones destaca las herramientas de existencias y catálogo disponibles para la cuenta.', 'Panel → Centro de operaciones (rol almacen)', null, 'panel-rol-almacen',
                ['Comprueba el rol en Tu espacio de trabajo.', 'Abre Inventario central o Kardex desde Funciones principales si tienes inventario.gestionar.', 'Usa el menú lateral para acceder a los demás módulos habilitados.'],
                ['Verifica siempre el SKU y la variante antes de registrar entradas, salidas o ajustes en Kardex.', 'Cierra tu sesión al retirarte de la estación de almacén.'],
                'El responsable identifica sus accesos de inventario y catálogo.', 'Los accesos dependen de los permisos efectivos y pueden variar entre cuentas.'),
            $chapter('stock', 'Consultar existencias', 'Inventario', 'Identifica la variante y revisa el stock antes de actuar.', 'Inventario → Inventario central', 'inventario.gestionar', 'inventario-almacen',
                ['Abre Inventario central y selecciona el período.', 'Busca el producto o SKU y aplica los filtros disponibles.', 'Revisa existencias, entradas, salidas y ajustes antes de comunicar disponibilidad.'],
                ['Contrasta el stock del sistema con el conteo físico y las reservas cuando corresponda.', 'Si hay diferencia, investiga los movimientos recientes antes de corregir.'],
                'El equipo cuenta con una referencia clara del stock consultado.', 'No supongas que todos los productos de una familia comparten la misma variante.'),
            $chapter('movimiento', 'Registrar un movimiento', 'Kardex', 'Documenta entradas, salidas y ajustes con un motivo verificable.', 'Inventario → Kardex', 'inventario.gestionar', 'kardex-almacen',
                ['Pulsa Registrar movimiento y selecciona la variante exacta.', 'Elige entrada, salida o ajuste; para un ajuste selecciona suma o resta.', 'Introduce una cantidad positiva y un motivo concreto. Revisa los datos y confirma una sola vez.'],
                ['Consulta el Kardex y comprueba el stock final y el registro.', 'Si aparece un error o se pierde la conexión, revisa el historial antes de repetir.'],
                'El movimiento queda registrado con cantidad, tipo y motivo.', 'Un ajuste debe reflejar una diferencia investigada, no ocultar una venta o reserva.'),
            $chapter('catalogo', 'Revisar la ficha de producto', 'Catálogo', 'Usa el código y la variante para evitar errores de identificación.', 'Catálogo → Productos', 'ver_productos', 'productos',
                ['Busca el producto por nombre o SKU y abre su ficha.', 'Comprueba nombre, código, variantes e información disponible.', 'Si debes corregir la ficha, utiliza la edición solo cuando tengas editar_producto.'],
                ['Coordina los cambios comerciales con administración.', 'Vuelve a consultar el artículo después de guardar.'],
                'La mercancía se identifica con su ficha y variante correctas.', 'Modificar la ficha y registrar stock son acciones distintas.'),
            $chapter('preparar', 'Preparar y entregar pedidos', 'Despacho', 'Coordina la preparación física con quien gestiona el pedido.', 'Ventas y pedidos → Pedidos web', 'ver_pedidos', 'pedidos',
                ['Si tienes acceso a pedidos, busca el código y revisa artículos y cantidades.', 'Separa y comprueba las variantes, el estado físico y la modalidad de entrega.', 'Informa al responsable que el pedido está listo para el siguiente paso.'],
                ['Solo quien tenga editar_pedido puede actualizar estados en el panel.', 'Si no tienes acceso al módulo, solicita al responsable la orden de preparación y comunica la confirmación.'],
                'El pedido preparado coincide con la referencia y cantidades solicitadas.', 'No marques un pedido enviado o recogido antes de que ocurra.'),
        ],
    ],
    [
        'role' => 'atencion_digital', 'id' => 'rol-atencion-digital', 'title' => 'Atención digital',
        'description' => 'Conversaciones, consultas de pedidos y seguimiento al cliente.',
        'chapters' => [
            $chapter('acceso', 'Opciones del panel para Atención digital', 'Panel por rol',
                'El centro de operaciones destaca herramientas de atención y seguimiento disponibles para la cuenta.', 'Panel → Centro de operaciones (rol atencion_digital)', null, 'panel-rol-atencion',
                ['Comprueba el rol en Tu espacio de trabajo.', 'Abre la Bandeja omnicanal desde Funciones principales si tienes gestionar_omnichannel.', 'Consulta el menú lateral para acceder a pedidos, clientes o promociones cuando estén habilitados.'],
                ['Usa Pedidos web, Productos y Promociones para brindar respuestas verificadas en la Bandeja omnicanal.', 'Escala reembolsos, conciliación de pagos o ajustes técnicos al área de Administración.'],
                'El agente identifica sus herramientas de mensajería y consulta.', 'Los accesos dependen de los permisos efectivos y pueden variar entre cuentas.'),
            $chapter('conversacion', 'Atender una conversación', 'Bandeja', 'Lee el contexto, responde y da seguimiento a la solicitud.', 'Clientes y atención → Bandeja omnicanal', 'gestionar_omnichannel', 'inbox-atencion',
                ['Abre Bandeja omnicanal y selecciona una conversación disponible.', 'Lee los mensajes anteriores y confirma qué necesita la persona.', 'Responde en el canal correspondiente y utiliza las acciones de asignación, transferencia o resolución disponibles.'],
                ['Comprueba el estado del mensaje y deja una nota interna si es necesaria para la continuidad.', 'Deriva pagos, reembolsos o cambios que requieran autorización.'],
                'La consulta tiene respuesta o queda asignada para seguimiento.', 'La captura muestra una bandeja de demostración sin conversaciones.'),
            $chapter('pedido', 'Responder sobre un pedido', 'Seguimiento', 'Localiza la compra y comunica solo estados verificados.', 'Ventas y pedidos → Pedidos web', 'ver_pedidos', 'pedidos-atencion',
                ['Solicita el código del pedido y búscalo en Pedidos web.', 'Abre el detalle y revisa el estado, los artículos y la modalidad de entrega.', 'Explica el estado visible y deriva al responsable si se requiere una acción.'],
                ['Un cambio de estado o un reembolso requiere editar_pedido.', 'Si el pago es incierto, solicita verificación; no confirmes un pago únicamente por una captura enviada por el cliente.'],
                'La respuesta se basa en una compra localizada y revisada.', 'Nunca solicites contraseñas ni datos completos de tarjeta.'),
            $chapter('cliente', 'Consultar información del cliente', 'Contexto', 'Utiliza la ficha para dar continuidad a la atención.', 'Clientes y atención → Clientes', 'ver_usuarios', 'clientes',
                ['Busca al cliente por el dato proporcionado y confirma la ficha.', 'Revisa los datos y la actividad disponibles que sean relevantes para la consulta.', 'Para modificar información o registrar notas en la ficha se requiere editar_usuario.'],
                ['Evita compartir información de otra persona.', 'Si no encuentras la ficha, confirma el dato antes de solicitar la creación.'],
                'La conversación se atiende con el contexto correcto.', 'Consultar una ficha no habilita automáticamente su modificación.'),
            $chapter('promociones', 'Consultar condiciones de una campaña', 'Comercial', 'Verifica las condiciones antes de comunicarlas.', 'Promociones → Promociones', 'gestionar_cupones', 'campanas',
                ['Abre la promoción o consulta sus condiciones vigentes.', 'Revisa fecha, productos y restricciones disponibles.', 'Comunica el beneficio tal como está configurado y deriva dudas sobre su aplicación.'],
                ['Comprueba con administración los cambios de campaña.', 'No prometas un descuento sin verificar las condiciones.'],
                'El cliente recibe condiciones consistentes con la campaña.', 'Un cupón puede estar sujeto a validaciones adicionales.'),
            $chapter('chatbot', 'Coordinar información del chatbot', 'Conocimiento', 'Escala información desactualizada al responsable de las fuentes.', 'Clientes y atención → Conocimiento del chatbot', 'gestionar_ajustes', 'conocimiento',
                ['Si cuentas con gestionar_ajustes, revisa la fuente relacionada con la consulta.', 'Actualiza información autorizada y comprueba su procesamiento.', 'Prueba una pregunta representativa y comunica cualquier diferencia.'],
                ['Sin ese permiso, entrega al administrador la pregunta y la respuesta incorrecta.', 'Los casos que exigen confirmar pagos o excepciones deben atenderse por una persona responsable.'],
                'La información incorrecta se documenta y se canaliza para corrección.', 'El acceso a la bandeja no concede automáticamente acceso a la configuración del chatbot.'),
        ],
    ],
];

$roleExtensions = [
    'admin' => ['portada', 'vitrinas', 'cuenta-tienda', 'acceso-cliente', 'perfil-cliente', 'centro-operaciones', 'reportes', 'catalogo', 'categorias-detalle', 'marcas-detalle', 'resenas-detalle', 'inventario', 'pedidos', 'operacion-tienda', 'pos', 'atencion', 'bandeja-detalle', 'campanas', 'cupones-detalle', 'envio-pago', 'chatbot', 'cms-detalle', 'identidad', 'auditoria', 'funciones-detalle', 'banners-detalle', 'zonas-detalle', 'pagos-metodos', 'kardex-detalle', 'trabajadores-detalle', 'roles-detalle', 'ajustes-detalle'],
    'administracion' => ['portada', 'vitrinas', 'perfil-cliente', 'centro-operaciones', 'reportes', 'categorias-detalle', 'marcas-detalle', 'resenas-detalle', 'inventario', 'operacion-tienda', 'pos', 'bandeja-detalle', 'cupones-detalle', 'envio-pago', 'chatbot', 'cms-detalle', 'identidad', 'auditoria', 'banners-detalle', 'zonas-detalle', 'pagos-metodos', 'kardex-detalle', 'trabajadores-detalle', 'roles-detalle', 'ajustes-detalle'],
    'cajero' => ['portada', 'vitrinas', 'cuenta-tienda', 'acceso-cliente', 'perfil-cliente', 'explorar', 'producto', 'carrito', 'entrega', 'pago', 'confirmacion', 'seguimiento', 'centro-operaciones', 'catalogo', 'resenas-detalle', 'cupones-detalle'],
    'almacen' => ['portada', 'explorar', 'producto', 'carrito', 'entrega', 'seguimiento', 'centro-operaciones', 'categorias-detalle', 'marcas-detalle', 'operacion-tienda', 'envio-pago', 'zonas-detalle', 'kardex-detalle'],
    'atencion_digital' => ['portada', 'vitrinas', 'cuenta-tienda', 'acceso-cliente', 'perfil-cliente', 'explorar', 'producto', 'carrito', 'entrega', 'pago', 'confirmacion', 'seguimiento', 'centro-operaciones', 'resenas-detalle', 'cupones-detalle', 'operacion-tienda', 'cms-detalle', 'identidad', 'banners-detalle'],
];

$roleContext = [
    'admin' => 'Supervisa este proceso, define responsables y verifica los cambios de impacto comercial o de acceso.',
    'administracion' => 'Coordina este proceso con catálogo, pedidos, promociones y atención según tus permisos efectivos.',
    'cajero' => 'Consulta esta referencia para orientar al cliente en mostrador y derivar gestiones que excedan caja.',
    'almacen' => 'Utiliza esta referencia para alinear existencias, embalaje y preparación física con el pedido.',
    'atencion_digital' => 'Consulta este proceso para orientar al cliente con información verificada y escalar incidencias.',
];

$sharedChapters = [];
foreach ($library['books'] as $book) {
    if (in_array($book['id'], ['tienda', 'usuario'], true)) {
        foreach ($book['chapters'] as $shared) {
            $sharedChapters[$shared['id']] = $shared;
        }
    }
}

$modulePermissions = [
    'catalogo' => 'ver_productos', 'inventario' => 'inventario.gestionar',
    'pedidos' => 'ver_pedidos', 'pos' => 'pos.vender', 'atencion' => 'ver_usuarios',
    'configuracion' => 'gestionar_ajustes', 'campanas' => 'gestionar_cupones',
    'envio-pago' => 'gestionar_ajustes', 'chatbot' => 'gestionar_ajustes', 'auditoria' => 'gestionar_ajustes',
];

$books = [];
foreach ($definitions as $definition) {
    $chapters = $definition['chapters'];
    $role = $definition['role'];
    if ($role === 'admin') {
        foreach ($chapters as &$roleChapter) {
            if ($roleChapter['id'] === 'accesos') {
                $roleChapter['adminOnly'] = true;
            }
        }
        unset($roleChapter);
    }
    foreach ($roleExtensions[$role] ?? [] as $refId) {
        if (! isset($sharedChapters[$refId])) {
            continue;
        }
        $ref = $sharedChapters[$refId];
        if ($refId === 'centro-operaciones') {
            // Each role guide must show the dashboard actually used by that role,
            // rather than the generic analytics dashboard.
            $ref['screens'] = $chapters[0]['screens'];
            $ref['intro'] = $chapters[0]['intro'];
            $ref['sections'] = $chapters[0]['sections'];
            $ref['note'] = $chapters[0]['note'];
        }
        $ref['id'] = 'referencia-'.$refId;
        $ref['permission'] = $ref['permission'] ?? $modulePermissions[$refId] ?? null;
        $ref['sections'][] = [
            'title' => 'Criterio para '.$definition['title'],
            'steps' => [$roleContext[$role]],
        ];
        $chapters[] = $ref;
    }

    $books[] = [
        'id' => $definition['id'],
        'role' => $role,
        'category' => 'funciones',
        'volume' => 'Guía por función',
        'title' => $definition['title'],
        'description' => $definition['description'],
        'color' => 'ink',
        'chapters' => $chapters,
    ];
}

return $books;
