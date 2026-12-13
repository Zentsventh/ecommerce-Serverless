# Cambios, pruebas y trabajo pendiente

## Respaldo y rama

- Rama: `feature/kimora-restructure`, creada desde `78e9bec` sin borrar los cambios locales existentes.
- Respaldo externo: `D:\Inversiones Kimura\proyecto\respaldo-kimora-20261127` con `repository.bundle`, `working-tree.patch`, cinco archivos sin seguimiento y `database.sql`.
- El bundle fue verificado por Git. El volcado contiene 92 tablas y su SHA-256 es `0ae9194021ff773d6d0d4bb41f1d783bfb21aa6355d841b594eb89ffc0dd8fd3`. No se ha realizado restauración aislada; T23 sigue pendiente.

## Implementado en esta iteración

- WhatsApp Business y Facebook Messenger registrados como `INTEGRATION_PENDING`; webhook, trabajos WhatsApp y envíos externos bloqueados hasta validación. La migración incremental preserva cualquier estado ya establecido.

- Registro central y tabla de Feature Flags, migración incremental, middleware de bloqueo en servidor, pantalla administrativa y filtrado de menú/buscador de módulos.
- Siete módulos conservados en estado HIDDEN. Tareas programadas y trabajos de campañas condicionados al estado. Ninguna tabla ni registro anterior fue borrado.
- Matriz de trazabilidad para los 36 RF, 14 RNF y 18 RN del documento oficial. Es una clasificación inicial, no una certificación.

## Resultados reales

| Verificación | Resultado |
| --- | --- |
| `php artisan test tests/Unit/FeatureFlagsTest.php` | 5 pruebas, 14 aserciones, aprobadas. |
| Sesión administrativa local: `/admin/crm/dashboard` | HTTP 404 con flag HIDDEN. |
| Sesión administrativa local: `/admin/feature-flags` y `/admin` | HTTP 200. |
| Página pública `/` | HTTP 200. |
| Comandos de carritos, CRM y mantenimiento de equipo con flags HIDDEN | Omitieron el trabajo y devolvieron éxito. |
| `php -l` en nuevos PHP y `npm run build` | Sin errores de sintaxis; compilación terminada. |
| Plan oficial T01–T28 | Pendiente; no se atribuyen aprobaciones. |

## API administrativa de funcionalidades

- `GET /admin/feature-flags`: pantalla Inertia con estados y metadatos. Requiere sesión del guard `admin`, rol `admin` y permiso `gestionar_ajustes`.
- `PUT /admin/feature-flags/{id}`: cuerpo `{ "state": "ACTIVE|HIDDEN|INTERNAL|PENDING|INTEGRATION_PENDING" }`; valida estado, dependencias y rol. Devuelve redirección con mensaje o error de validación.

## Pendientes para el sistema completo

La adaptación integral sigue en curso. Faltan datos comerciales verificados de KIMORA, reconciliación segura de migraciones, validación de flujos de pago e inventario, integración autorizada de Meta e IA, pruebas T01–T28, mediciones RNF y manual de operación por módulo. Los 30 productos actuales son de demostración; no deben presentarse como inventario ferretero real. La instancia local usa MariaDB 10.4; el objetivo documental especifica MySQL 8.4. Sanctum está ausente y requiere decisión arquitectónica antes de añadir una API autenticada nueva.
