# KIMORA

La ampliación académica con Blob Storage, autoescalamiento, Azure Functions y API Management está documentada en [docs/azure/README.md](docs/azure/README.md). Su despliegue adicional requiere revisar costos y autorización previa.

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

### Importar un respaldo SQL en Windows

Importa únicamente en la base de destino prevista, después de respaldarla si contiene información. Para conservar caracteres UTF-8, deja que el cliente de MySQL lea el archivo directamente; no lo pases por `Get-Content` ni por una tubería de PowerShell. Por ejemplo, con una base local de prueba ya creada:

```powershell
mysql --default-character-set=utf8mb4 -u root -p nombre_de_base -e "source D:/ruta/al/respaldo.sql"
```

La migración `2026_12_05_000001_repair_verified_catalog_text` corrige exclusivamente etiquetas de catálogo conocidas. No puede reconstruir automáticamente caracteres perdidos en datos de clientes, mensajes o historiales; esos casos requieren un respaldo fiable y una comparación previa.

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

La integración continua también ejecuta los recorridos críticos con MySQL 8.4 y modo estricto. Para repetirlos localmente, usa una base MySQL desechable: la suite limpia y migra la base configurada.

```powershell
vendor\bin\phpunit --configuration=phpunit.mysql.xml
```

El estado operativo exige, además de workers y respaldos, una cuenta de base de datos con privilegios mínimos y binlog habilitado. Estos ajustes pertenecen al servidor de base de datos. Un respaldo local no sustituye una copia externa.

## Imágenes de la tienda

Las nuevas fotos se guardan en `storage/app/public/productos/{id}/{nombre}-{sha256}-v1-{ancho}.webp`.
Se generan anchos de 320, 640, 960 y 1600 px, con lienzo cuadrado, sin recortar el producto ni ampliar la fotografía original. El navegador selecciona la variante mediante `srcset` y `sizes`. La orientación EXIF se corrige y los metadatos se eliminan. Las subidas admiten JPG, PNG y WebP, hasta 5 MB, 8000 px por lado, 16 megapíxeles y 12 imágenes por producto. Archivos idénticos del mismo producto y nombre reutilizan las variantes; las escrituras se publican mediante un archivo temporal y se comprueba su resultado.

Las fotos nuevas y banners usan siempre el disco `public`, independientemente del disco privado predeterminado. Las URLs remotas existentes se conservan. Configurar `APP_URL` con el dominio HTTPS real, PHP GD con WebP y un enlace público `public/storage` al almacenamiento persistente. En cPanel sin terminal, el proveedor o el despliegue deben preparar ese enlace; no se requiere procesar imágenes en el navegador ni ejecutar Node en el hosting.

Cada nueva subida conserva también el archivo recibido en `storage/app/private/image-originals/`, fuera del directorio público y sin borrar metadatos del original. Respaldar esa carpeta junto con la base de datos y las variantes. Los originales se conservan aunque se quite la foto del producto; requieren una política de retención y espacio en disco. La conversión sigue ejecutándose durante la solicitud; se rechazan anticipadamente imágenes que excedan el margen estimado del límite de memoria de PHP. Esta estimación no sustituye una prueba de capacidad bajo carga.

Los recursos estáticos optimizados se incluyen en `public/images/optimized/`, junto al manifiesto que consume Vite. Los originales se conservan para compatibilidad. Para regenerarlos, ejecutar **antes de compilar**:

```powershell
php artisan images:optimize-assets --apply
npm run build
```

`php scripts/check-image-assets.php` comprueba los archivos locales. El despliegue y CI también ejecutan `php scripts/check-image-assets.php --git-head`: fallará si el manifiesto o alguna variante no están incluidos en el commit. Preparar el commit de código, manifiesto, variantes y archivos de Vite como un conjunto coherente antes de publicar.

Para auditar y migrar fotos locales ya registradas en la base de datos:

```powershell
php artisan images:optimize-products
php artisan images:optimize-products --apply
```

La migración es repetible, conserva los originales, reutiliza las versiones estáticas del manifiesto, omite archivos ausentes y URLs externas y permite limitarse con `--product=123`. Registra cada referencia anterior y nueva en `storage/app/private/image-migrations/*.jsonl` antes de modificarla; además, respaldar la base de datos. No cambiar nombres de archivos manualmente: las referencias deben actualizarse juntas.

Los archivos generados sin referencias se conservan al menos 30 días. La limpieza es explícita y recuperable; no elimina archivos heredados ni recursos estáticos. Primero revisar la auditoría y, para aplicar, activar mantenimiento y detener cualquier proceso externo que escriba imágenes:

```powershell
php artisan images:quarantine-unused
php artisan down
php artisan images:quarantine-unused --apply
php artisan up
```

La cuarentena está en `storage/app/private/image-quarantine/{fecha}/`, conserva las rutas relativas y no se purga automáticamente. Para restaurar, devolver el archivo a la misma ruta bajo `storage/app/public`. Respaldar almacenamiento y base de datos juntos. Nunca sincronizar el despliegue con borrado sobre `storage/app/public`.

Apache aplica caché de un año solo a nombres generados inmutables; otros servidores/CDN requieren la regla equivalente. Los originales retenidos y las variantes aumentan el espacio ocupado en disco, aunque reducen los bytes descargados por el cliente.

Pruebas específicas: `php artisan test --filter="OptimizedImagesTest|ImageMaintenanceTest"` y `node --test tests/Frontend/productImages.test.js`.

## Integraciones externas

Correo, Niubiz, Meta y otros proveedores requieren credenciales y configuración propias. `MAIL_MAILER=log` registra correos sin entregarlos; `NIUBIZ_ENV=sandbox` sirve para pruebas. Las funciones con estado `INTEGRATION_PENDING` permanecen pendientes de validación externa. No se deben presentar compras o mensajes de prueba como operaciones reales.

# Despliegue Azure

La arquitectura administrada, los costos, el flujo de GitHub Actions, la importación SQL y la recuperación están en [docs/azure-deployment.md](docs/azure-deployment.md). No ejecutes despliegues antes de aprobar el presupuesto y preparar las credenciales.
