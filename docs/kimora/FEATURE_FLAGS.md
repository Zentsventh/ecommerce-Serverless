# Funcionalidades conservadas y control de acceso

## Registro central

`config/feature_flags.php` define el identificador, nombre, descripción, estado inicial, dependencias y patrones de rutas. `feature_flags` conserva el estado vigente, usuario que lo modificó y fecha. `FeatureFlags` valida dependencias y expone los estados al servidor; solo entrega booleanos de visibilidad a páginas administrativas.

Estados: `ACTIVE` habilita interfaz y rutas; `HIDDEN`, `PENDING` e `INTEGRATION_PENDING` bloquean las rutas; `INTERNAL` reserva la función para dependencias sin mostrar acceso de usuario. Los cambios se administran en `/admin/feature-flags`, con rol administrador y permiso `gestionar_ajustes`.

## Inventario inicial

| ID | Estado | Alcance conservado |
| --- | --- | --- |
| `whatsapp_business` | INTEGRATION_PENDING | Webhook y envíos de WhatsApp Business Cloud API |
| `facebook_messenger` | INTEGRATION_PENDING | Envíos de Facebook Messenger |
| `instagram_direct` | INTEGRATION_PENDING | Conector omnicanal de Instagram Direct |
| `cms_pages` | HIDDEN | Editor de páginas CMS, con lectura pública conservada |

Catálogo, inventario único, POS directo, pedidos, pasarela Niubiz, clientes (con importación/exportación masiva y notas), bandeja omnicanal enterprise, chatbot RAG de clientes, centro de operaciones de tienda, reportes, ajustes y auditoría permanecen visibles según permisos. Un estado ACTIVE solo significa que la ruta está disponible; no equivale a aceptación funcional ni a integración externa validada.

## Cómo reactivar

1. Iniciar sesión como administrador autorizado y abrir `/admin/feature-flags`.
2. Comprobar migraciones, dependencias, credenciales externas y pruebas del módulo.
3. Cambiar el estado a `ACTIVE` y guardar. El servidor empieza a permitir las rutas y el menú vuelve a mostrar el módulo en la siguiente navegación.
4. Si el módulo usa colas, reiniciar sus workers según el despliegue para que carguen el código actualizado. Las tareas programadas consultan el estado al ejecutarse.

El middleware `EnforceFeatureFlags` responde 404 a las rutas ocultas, incluso con URL directa. El menú y la búsqueda de módulos usan la misma fuente de estados. Los trabajos de campañas y las tareas programadas de CRM, equipo y carritos se detienen mientras su flag esté inactivo. El código y los registros no se eliminan.

## Límites conocidos

Las integraciones `whatsapp_business` y `facebook_messenger` comienzan en `INTEGRATION_PENDING`. El webhook de WhatsApp, sus trabajos en cola y las solicitudes externas de ambos canales quedan bloqueados hasta activar el estado tras validar Meta. La bandeja web permanece disponible. La integración de Messenger aún no tiene webhook de recepción en este repositorio.

La matriz de rutas se declaró para los siete módulos ocultos y el webhook de WhatsApp. Nuevas rutas, trabajos o botones agregados a esos módulos deben registrarse en `config/feature_flags.php` y someterse a prueba de bloqueo antes de desplegar. No se ha auditado cada acceso histórico dentro de 52 migraciones pendientes. Se requiere revisión adicional de cualquier proceso externo que ejecute comandos fuera del scheduler de Laravel.
