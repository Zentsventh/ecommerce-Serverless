# KIMORA

Tienda de ferretería y panel administrativo desarrollados con Laravel 12, PHP 8.3+, React 19, Inertia y Vite. El proyecto incluye catálogo, carrito, pedidos, inventario central, cupones, banners y operación de tienda.

## Instalación local

Requiere Composer, Node.js y MySQL o MariaDB. Para una instalación nueva:

```powershell
composer install
npm ci
Copy-Item .env.example .env
php artisan key:generate
```

Configura la conexión de base de datos y `APP_URL` en `.env`. En una instalación existente conserva `.env` y `APP_KEY`; no ejecutes `key:generate` de nuevo. Antes de aplicar migraciones a datos existentes, crea y verifica un respaldo:

```powershell
php artisan store:database-backup --verify
php artisan migrate --force
php artisan storage:link
npm run build
```

La migración que retira módulos excluidos es irreversible. Los respaldos cifrados se guardan en `storage/app/private/database-backups` y deben copiarse a un destino externo seguro.

## Datos de demostración

El catálogo de referencia importado no acredita precios ni existencias reales. Para probar el flujo de compra en **local o testing**, se pueden cargar ocho productos KIMORA Demo con precios y 63 unidades ficticias. El seeder es idempotente, deja movimientos de inventario y rechaza otros entornos:

```powershell
php artisan db:seed --class=KimoraDemoCatalogSeeder
```

Los SKU empiezan por `DEMO-KIM-` y las fichas identifican los precios y existencias como ficticios. Reemplázalos con productos, precios e inventario verificados antes de operar ventas reales.

## Ejecución y comprobaciones

`npm start` inicia el servidor, Vite, scheduler, Reverb y los workers de colas. En producción, supervisa cada proceso de manera independiente y ejecuta `schedule:run` cada minuto. Comprueba el estado con:

```powershell
php artisan panel:health --json
php artisan test --compact
vendor\bin\phpstan analyse --no-progress --memory-limit=1G
npm run build
```

El estado operativo exige, además de workers y respaldos, una cuenta de base de datos con privilegios mínimos y binlog habilitado. Estos ajustes pertenecen al servidor de base de datos. Un respaldo local no sustituye una copia externa.

## Integraciones

Correo, Niubiz, Meta y otros proveedores requieren credenciales y configuración propias. `MAIL_MAILER=log` registra correos sin entregarlos; `NIUBIZ_ENV=sandbox` sirve para pruebas. Las funciones con estado `INTEGRATION_PENDING` permanecen pendientes de validación externa. No se deben presentar compras o mensajes de prueba como operaciones reales.
