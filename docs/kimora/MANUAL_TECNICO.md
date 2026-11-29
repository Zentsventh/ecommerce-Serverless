# Manual técnico de la adaptación KIMORA

Estado: iteración inicial de reestructuración, 27/11/2026. No constituye autorización de despliegue comercial.

## Arquitectura existente

Laravel 12 sirve rutas web y API desde `routes/web.php` y `routes/api.php`. El frontend usa Inertia/React compilado por Vite; Blade se usa en la vista base, correos y PDF. Los servicios de dominio están en `app/Services`, trabajos en `app/Jobs` y tareas programadas en `routes/console.php`. MySQL/MariaDB almacena usuarios, catálogo, inventario, pedidos, POS, conversación y configuración.

## Preparación local

1. Instalar dependencias con `composer install` y `npm install`.
2. Configurar `.env` local con base separada, cola, correo e integraciones autorizadas. Nunca confirmar `.env` ni respaldos SQL en Git.
3. Comprobar la base y migraciones con `php artisan about --only=environment` y `php artisan migrate:status`.
4. Ejecutar `npm run build` y `php artisan serve` para una prueba local.
5. Antes de aplicar nuevas migraciones a una base con datos, generar y verificar un respaldo. La base actual tiene migraciones pendientes y no debe recibir `migrate:fresh` ni ejecución masiva sin conciliación.

## Funcionalidades y permisos

`config/feature_flags.php` mantiene el inventario inicial. `feature_flags` guarda estados vigentes. `EnforceFeatureFlags` bloquea rutas ocultas con HTTP 404; el frontend recibe únicamente booleanos para el menú administrativo. `/admin/feature-flags` exige guard `admin`, permiso `gestionar_ajustes` y rol `admin`.

Para añadir un módulo conservado, registrar su ID y todos sus patrones de ruta en `config/feature_flags.php`, anotar el ID en los elementos de navegación, proteger trabajos o comandos automáticos, y probar una URL directa autenticada además del menú. Para reactivar, validar dependencias, datos y credenciales, cambiar a `ACTIVE` desde la pantalla administrativa y repetir las pruebas. No usar el cambio de flag como prueba de conformidad del módulo.

## Comprobación rápida

```text
php artisan test tests/Unit/FeatureFlagsTest.php
php artisan route:list --path=admin/feature-flags
php artisan migrate:status
npm run build
```

La matriz `trazabilidad.csv` relaciona los requisitos oficiales con componentes, rutas y T01–T28. `AUDITORIA.md` enumera brechas de datos e integraciones. `PRUEBAS_Y_CAMBIOS.md` conserva solo resultados realmente ejecutados.

## Despliegue pendiente

El documento oficial exige MySQL 8.4, mientras la instancia revisada usa MariaDB 10.4. Hay 52 migraciones pendientes. Los productos locales son de demostración y faltan datos ferreteros validados. Antes de publicar, ejecutar una restauración aislada, conciliar migraciones, poblar catálogo real autorizado, validar pasarela y pagos manuales, configurar Meta e IA con credenciales reales y ejecutar T01–T28. No declarar logrados P95, 99 % de disponibilidad, RPO o RTO sin medición.
