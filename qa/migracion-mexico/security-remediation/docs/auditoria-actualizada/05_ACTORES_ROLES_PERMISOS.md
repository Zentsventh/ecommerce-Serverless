# 05. Actores, roles y permisos

## Actores

| Actor | Identidad | Alcance comprobado |
|---|---|---|
| Visitante | Sesión web anónima | Tienda pública, catálogo, carrito de sesión, cotización y acceso con enlace firmado válido. |
| Cliente | Guard web y rol cliente | Compras, perfil/direcciones propias, pedidos/listas y reseña elegible. No es personal del panel. |
| Responsable empresarial (admin) | Guard admin, rol admin, cuenta activa | Gobierno del panel; mantenimiento de trabajadores/roles reservado a admin. |
| Administración (administracion) | Personal con rol y permisos efectivos | Operación comercial según permisos; algunas áreas descritas en el seeder, como finanzas/CRM, no tienen ruta actual. |
| Cajero (cajero) | Personal con rol y permisos efectivos | POS/ventas según permisos; descuento exige pos.descontar. |
| Almacén (almacen) | Personal con rol y permisos efectivos | Inventario/catálogo según permisos asignados. |
| Atención digital (atencion_digital) | Personal con rol y permisos efectivos | Bandeja/atención y consulta de clientes según permisos. |
| Rol personalizado | Personal con rol creado por admin | Solo acciones con permisos efectivos en servidor; nombre por sí solo no otorga acceso. |
| Niubiz | Servicio externo | Autoriza/declina pagos. Conexión live no comprobada. |
| Meta WhatsApp Cloud API | Servicio externo | Eventos y mensajería si cuenta y credenciales se habilitan. |
| Meta Messenger / Instagram | Servicios externos | Integraciones pendientes, sin rutas actuales activas. |
| Gemini / Groq | Proveedores externos | Respuesta IA y fallback; credenciales/calidad live no comprobadas. |
| Google / APIs de documentos / Nominatim | Servicios externos | OAuth, mapas/ubicación y consulta de DNI/RUC según configuración. |

Los roles base se definen en database/seeders/KimuraRealDataSeeder.php: admin, administracion, cajero, almacen, atencion_digital y cliente. Los roles personalizados varían según instancia; no se leyó la base ni se contaron asignaciones vigentes.

## Matriz de acceso del panel

“Según permiso” indica que la ruta está protegida por middleware de servidor además de la visibilidad del menú.

| Actor o rol | Módulo | Consultar | Registrar | Modificar | Eliminar | Otras acciones/restricciones |
|---|---|---|---|---|---|---|
| Personal activo | Inicio/notificaciones/búsqueda | Sí; métricas filtradas | — | Marcar notificaciones leídas | — | Guard admin, cuenta activa, rol no cliente; throttle. |
| Personal con ver_analiticas | Analítica/reportes | Sí | — | — | — | Exportación PDF/Excel controlada. |
| Personal con ver_productos | Productos | Sí/exportar | No | No | No | Crear/editar/eliminar requieren permisos separados. |
| Personal con crear_producto | Productos | Sí | Sí | — | — | Middleware crear_producto. |
| Personal con editar_producto | Productos | Sí | — | Sí | — | Middleware editar_producto. |
| Personal con eliminar_producto | Productos | Sí | — | — | Sí | Middleware eliminar_producto. |
| Personal con gestionar_categorias | Categorías/marcas | Sí según selector/API | Sí por endpoint disponible | Parcial API | No probado | No hay módulo completo en navegación. |
| Personal con inventario.gestionar | Inventario/Kardex | Sí | Movimientos/ajustes | Ajuste de stock | Diario no borrable | InventarioController e InventoryService. |
| Personal con pos.vender | POS | Sí | Venta/venta pausada | Recuperar/actualizar venta pausada | Quitar venta pausada autorizada | pos.descontar se requiere para descuento; ticket e historial. |
| Personal con ver_pedidos | Pedidos | Sí/exportar | — | No | No | Cambios y reembolsos requieren editar_pedido. |
| Personal con editar_pedido | Pedidos | Sí | Solicitud/confirmación de reembolso | Estado/reembolso | — | Transiciones e importe validados; no autoriza pago externo. |
| Personal con ver_usuarios | Clientes | Sí/exportar | — | No | No | Cuenta personal queda fuera del CRUD de clientes. |
| Personal con editar_usuario | Clientes | Sí | Crear cliente/notas | Perfil/bloqueo/reset | Cliente | No administra trabajadores. |
| Personal con usuarios.gestionar | Importación clientes | Sí | Importación | — | — | Previsualización y proceso requieren permiso en backend. |
| Personal con gestionar_omnichannel | Bandeja | Sí | Mensaje/nota | Asignar/transferir/resolver/reabrir/prioridad | No | API valida permiso y ámbito de conversación; throttle en envío. |
| Personal con trabajadores.ver | Trabajadores | Sí | No | No | No | Escrituras separadas a admin.only. |
| Admin | Trabajadores | Sí | Sí | Sí | Sí | Alta, bloqueo y reseteo restringidos a admin.only. |
| Admin | Roles/permisos | Sí | Crear rol | Editar rol/permisos | Rol no base y sin usuarios | Todas las rutas bajo admin.only; se impide gestionar rol cliente/base. |
| Personal con guía autorizada | Manuales | Sí capítulos propios | — | — | — | PDF/imágenes filtrados por rol/permisos desde controller. |
| Cliente/visitante | Panel admin | No | No | No | No | Guard admin y EnsureAdminStaff impiden acceso de cliente. |

## Controles de autorización

- Grupo de rutas admin: auth:admin + admin.staff + throttle general.
- CheckPermission consulta tienePermiso() en servidor; la navegación en React solo oculta enlaces.
- EnsureAdministrator exige rol admin; gestiona cambios de trabajadores y roles.
- CustomerController diferencia clientes de personal, probado en StaffRoleAuthorizationTest.
- ManualController limita contenido e imágenes por guía; ManualLibraryTest prueba denegaciones entre roles.
- La suite aprobó StaffRoleAuthorizationTest, PanelModulesTest, PanelCorrectionsTest y ManualLibraryTest.
- Las asignaciones actuales de rol_permiso no se consultaron; los roles de seeder no prueban quién está autorizado en producción.

## Permisos nominales

RolePermissionService.PANEL_PERMISSIONS lista: ver_analiticas, ver_productos, crear_producto, editar_producto, eliminar_producto, gestionar_categorias, inventario.gestionar, pos.vender, pos.descontar, ver_pedidos, editar_pedido, ver_usuarios, editar_usuario, usuarios.gestionar, gestionar_omnichannel y trabajadores.ver.

El seeder contiene además permisos históricos: gestionar_ajustes, gestionar_cupones, gestionar_marcas, crm.gestionar, finanzas.gestionar, marketing.gestionar y reportes.ver. Su presencia en datos/seed no implica una ruta funcional: las pruebas actuales esperan 404 para CRM, cupones administrativos, marketing, CMS editor y feature flags.

## Inconsistencias y límites

1. Permisos de sistemas retirados permanecen en el seeder; pueden confundir asignaciones o manuales.
2. La interfaz no es una frontera de seguridad; las rutas/servicios deben conservar su middleware y los tests backend.
3. La ruta general de manuales no tiene permiso de un solo módulo, pero el controller limita libros, capítulos, imágenes y PDFs; esto está cubierto por tests.
4. WhatsApp figura ACTIVE por defecto, pero credenciales, estado DB, cuenta Meta y entrega real no se validaron.
5. Existe FeatureFlags::change(), pero no se encontró interfaz/ruta administrativa para cambiar banderas; PanelModulesTest espera 404 en /admin/feature-flags.
