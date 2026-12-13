# Auditoría inicial y compatibilidad KIMORA

Fuente principal: [Las 10 fases del proyecto INVERSIONES KIMURA](https://docs.google.com/document/d/11K0-iA67vAiWkqOBcrGyxEiY0FXKF5plB015-Yo1Mpw/edit). Revisión del repositorio y de `bd_novape`: 27/11/2026. El documento es una especificación y plan; sus pruebas T01–T28 no son resultados ejecutados.

## Estado del proyecto encontrado

- Laravel 12 y PHP 8.3, MySQL compatible en configuración, Inertia/React/Vite para tienda y panel, Blade para correos y PDF. El documento propone Laravel, Blade, Fetch API y Sanctum; Sanctum no está instalado. La diferencia React/Blade no obliga a reescribir interfaces funcionales.
- Base local `bd_novape`: MariaDB 10.4.32, distinta de MySQL 8.4 exigido para el despliegue objetivo. Hay 52 migraciones pendientes a la fecha de esta auditoría. No se ejecutan en bloque ni se declaran validadas.
- El repositorio incluye módulos de catálogo, pedidos, POS, inventario, roles, auditoría, chatbot, bandeja omnicanal, CRM, marketing, finanzas y comunicación interna. Las rutas administrativas usan guard `admin` y permisos en el servidor.
- La base contiene 30 productos, 28 categorías, 9 marcas, 89 pedidos y 80 ventas POS. Los primeros productos son teléfonos de demostración, no artículos ferreteros acreditados de KIMORA. No se borran ni se publican como catálogo real de KIMORA en producción.
- La bandeja omnicanal tiene 0 conversaciones en esta base. Las integraciones de WhatsApp y Messenger requieren validación de credenciales y permisos reales antes de declararse operativas.
- Existen pruebas automáticas de comercio, inventario, panel, chatbot y omnicanal. No se ha ejecutado aún el plan oficial T01–T28 completo ni la carga de 20 usuarios/500 SKU.

## Matriz de compatibilidad por capacidad

| Capacidad | Estado | Evidencia / decisión |
| --- | --- | --- |
| Catálogo y filtros | Requiere adaptación | `CatalogQueryService` y páginas de catálogo existen; datos actuales no representan el catálogo ferretero validado. |
| Carrito y checkout | Requiere adaptación | Flujos existentes; conciliar manualmente pagos, reservas y reglas RN03–RN10 antes de aceptación. |
| Inventario y POS | Requiere adaptación | Servicios con transacciones y bloqueos; falta validar la fórmula físico menos reservado y T04–T11 en datos controlados. |
| Dashboard y reportes | Requiere adaptación | `AnalyticsService` calcula indicadores; ventas netas y devoluciones requieren conciliación T12. |
| Chat web y conocimiento | Requiere adaptación | `ChatbotService`, herramientas y fuentes existen; faltan 20 preguntas aprobadas y pruebas adversariales. |
| WhatsApp Business | Pendiente de integración | Webhook y servicio existentes; confirmar credenciales, firma, permisos y entorno autorizado. |
| Facebook Messenger | Pendiente de integración | Servicio presente; confirmar webhook, cuenta y permisos oficiales. |
| Roles, permisos y auditoría | Compatible | Guard y middleware de permisos existentes; T13–T15 siguen pendientes. |
| CRM ampliado | Fuera del alcance habitual | Conservado en código y datos; estado inicial HIDDEN. Incluye cotización RF35 como mejora C. |
| Campañas y carritos abandonados | Fuera del alcance habitual | Conservados; estado inicial HIDDEN y tareas detenidas. |
| Gastos, chat interno, asistente interno, CMS administrativo | Fuera del alcance habitual | Conservados; estado inicial HIDDEN. La lectura pública de páginas informativas permanece activa. |
| Comprobantes, notificaciones y ajustes comerciales | Dependencia interna | Mantener para ventas y pedidos; verificar legalidad y configuración antes de producción. |
| API REST versionada y Sanctum | Nuevo requerimiento | El proyecto tiene rutas web/API y sesión; falta diseño y justificación de autenticación API según RNF12. |

## Brechas prioritarias

1. Obtener catálogo, precios, existencias, políticas y canales aprobados por el titular. Los datos de demostración permanecen separados de cualquier afirmación comercial real.
2. Reconciliar las 52 migraciones pendientes contra la base con datos antes de ejecutar cambios adicionales. Validar esquema desde cero en una base aislada y restauración del respaldo.
3. Trazar y probar reserva, pago manual, conversión a venta, cancelación y devolución sin doble descuento; usar T03–T11.
4. Validar dashboard, stock bajo y ventas netas con operaciones controladas; usar T12.
5. Validar proveedor de IA y Meta con credenciales autorizadas y pruebas T16–T21. Sin acceso, mantener integración pendiente.
6. Ejecutar T23–T28 para restauración, privacidad, rendimiento, API, migraciones y UI en el entorno objetivo. No hay medición actual de P95, disponibilidad, RPO ni RTO.

La trazabilidad individual de RF01–RF36, RNF01–RNF14 y RN01–RN18 se encuentra en `trazabilidad.csv`. Toda clasificación es de auditoría inicial; la columna de verificación permanece pendiente hasta ejecutar la prueba correspondiente.
