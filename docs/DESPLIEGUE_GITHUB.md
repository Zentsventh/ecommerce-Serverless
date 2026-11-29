# Publicar en GitHub y desplegar en cPanel

El repositorio del proyecto es `https://github.com/Zentsventh/ferreteria-kimora.git`. La rama de producción será `main`. El workflow `Checks` valida PHP, frontend y pruebas. `Deploy cPanel` prepara el release y se conecta solo cuando se configure `CPANEL_SSH_HOST`; por ahora queda omitido porque cPanel indica que el acceso shell está deshabilitado.

## Preparar cPanel

1. En cPanel, confirma el dominio que alojará KIMORA y su document root. No reutilices `/home/zentdev/public_html/novape.zentdev.store`, que aparece asociado al repositorio anterior.
2. Pide al proveedor habilitar SSH para el usuario de cPanel. Confirma que estén disponibles PHP 8.3, Composer y las extensiones indicadas en `composer.json`.
3. Crea una aplicación Laravel en un directorio privado, fuera de `public_html` cuando sea posible. Configura el document root del dominio para que apunte a la carpeta `public` de esa aplicación.
4. Configura el `.env` de producción en el servidor. Nunca lo subas a GitHub. Genera una `APP_KEY` única y configura base de datos, URL HTTPS, correo, almacenamiento, sesiones, caché y colas.
5. Configura en GitHub las variables del entorno `production`:

| Variable | Descripción |
| --- | --- |
| `CPANEL_SSH_HOST` | Host SSH confirmado por el proveedor |
| `CPANEL_SSH_USER` | Usuario de cPanel |
| `CPANEL_SSH_PORT` | Puerto SSH |
| `CPANEL_APP_PATH` | Ruta absoluta del proyecto Laravel, no la carpeta pública |
| `CPANEL_PHP_BIN` | Binario PHP CLI, por ejemplo la ruta `ea-php83` confirmada por el proveedor |
| `CPANEL_APP_URL` | URL HTTPS del sitio |

Añade como secretos del mismo entorno `production` `CPANEL_SSH_PRIVATE_KEY` y `CPANEL_SSH_KNOWN_HOSTS`. La clave pública debe autorizarse para ese usuario. Verifica la huella del host con el proveedor antes de guardarla.

## Primer despliegue y base de datos

El workflow no copia `.env`, no ejecuta migraciones ni seeders. Conserva los archivos existentes y extrae el código confirmado en `main`, luego genera las cachés de Laravel y reinicia workers de cola. El document root debe apuntar a `CPANEL_APP_PATH/public` y el `.env` debe existir antes de desplegar.

Antes de aplicar migraciones a una base existente, revisa cada migración y realiza un respaldo verificable. Algunas migraciones de limpieza eliminan tablas y columnas antiguas y no se pueden revertir automáticamente. Ejecuta las migraciones de forma manual, con respaldo y una identidad con permisos limitados. Nunca ejecutes `db:seed` en producción para el despliegue.

La migración de consolidación solo actualiza el esquema. Los datos de catálogo o demostración se cargan explícitamente con seeders únicamente en entornos nuevos o controlados.

## Publicación

Al integrar los cambios a `main`, GitHub ejecuta `Checks`. `Deploy cPanel` se ejecuta después del push, siempre que estén configuradas las variables y secretos SSH. Mientras falte habilitar shell o confirmar la ruta correcta, el job aparece como omitido; no se publica nada en el servidor.

Los archivos `.env`, `.env.production`, respaldos SQL, `vendor`, `node_modules` y builds locales están excluidos del repositorio. Revisa el panel Actions y los logs del workflow luego de cada publicación.
