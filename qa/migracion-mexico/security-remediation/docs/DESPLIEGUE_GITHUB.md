# Publicar KIMORA en GitHub y desplegar con cPanel

El repositorio es `https://github.com/Zentsventh/ferreteria-kimora.git` y la rama de trabajo es `main`. El proceso no usa SSH ni una terminal interactiva en cPanel:

1. Desde el equipo local, guarda los cambios con Git y envíalos a GitHub.
2. GitHub Actions ejecuta `Checks` al recibir cada push y valida dependencias, frontend, pruebas y análisis estático.
3. En cPanel, `Update from Remote` trae los commits de GitHub.
4. `Deploy HEAD Commit` ejecuta las instrucciones de `.cpanel.yml`.

GitHub Actions no puede ver ni subir archivos locales que aún no se hayan confirmado y enviado con Git. El botón de cPanel tampoco trae cambios sin commit. La documentación de cPanel indica que el despliegue manual requiere un `.cpanel.yml` versionado y un árbol de trabajo limpio.

## Crear el repositorio en cPanel

En **Git Version Control → Create**:

1. Activa **Clone a Repository**.
2. Usa `https://github.com/Zentsventh/ferreteria-kimora.git` como Clone URL.
3. Usa `repositories/ferreteria-kimora` como Repository Path y `ferreteria-kimora` como nombre.
4. Clona la rama `main`.

Mantén el repositorio fuera de `public_html`. No reutilices `/home/zentdev/public_html/novape.zentdev.store`, que pertenece al sitio anterior.

## Preparar el primer despliegue

El `.cpanel.yml` de este proyecto usa esta ruta privada para el código de Laravel:

`/home/zentdev/ferreteria-kimora-app`

Antes del primer despliegue, abre **File Manager** en cPanel, crea esa carpeta si aún no existe y coloca dentro un archivo `.env` con la configuración real de producción. No subas `.env` ni `.env.production` a GitHub. Configura una `APP_KEY` propia, la conexión de base de datos, URL HTTPS, correo y demás valores del servidor.

Configura el dominio de KIMORA para que su document root sea:

`/home/zentdev/ferreteria-kimora-app/public`

Así, la raíz completa de Laravel queda fuera de la carpeta pública. Confirma en **Domains** que cPanel permite establecer esa ruta para el dominio que usarás. No se ha supuesto ni cambiado un dominio o document root de Novape.

El hosting debe tener PHP 8.3 con las extensiones requeridas por Laravel, y Composer, Node.js/npm y `rsync` disponibles para las tareas de despliegue de cPanel. Si alguno no está disponible, solicita al proveedor habilitarlo para Git Version Control; no necesitas acceso a terminal para pulsar los botones, pero cPanel debe poder ejecutar las tareas del archivo.

## Desplegar una actualización

Después de enviar cambios a `main` y ver `Checks` completado correctamente:

1. En cPanel → **Git Version Control**, abre `ferreteria-kimora` con **Manage**.
2. En **Pull or Deploy**, pulsa **Update from Remote**.
3. Cuando termine, pulsa **Deploy HEAD Commit**.

El despliegue copia el código y los recursos frontend incluidos en el commit sin sobrescribir `.env` ni `storage`, instala dependencias de producción y genera las cachés de Laravel. No compila el frontend ni ejecuta migraciones o seeders. Ejecuta `npm run build`, incluye el manifiesto y todos los archivos que referencia en el commit y ejecuta `node scripts/check-build-assets.mjs` antes de subirlo. Revisa el resultado y el registro de despliegue de cPanel si alguna tarea falla.

## Procesamiento del chatbot en cPanel

El chat web ejecuta la generación de respuesta después de enviar el acuse HTTP. Así el visitante no queda esperando a que corra el cron de cada minuto. El servidor sigue procesando la respuesta y el widget muestra que la está revisando si tarda más de unos segundos.

Las respuestas automáticas de WhatsApp sí usan la cola. En **cPanel → Cron Jobs**, configura una tarea cada minuto con el comando siguiente, ajustando la ruta de PHP y la carpeta según tu cuenta:

```text
/opt/cpanel/ea-php83/root/usr/bin/php /home/zentdev/ferreteria-kimora-app/artisan queue:work database --queue=default --stop-when-empty --max-time=50 --tries=2 --timeout=100 >> /home/zentdev/ferreteria-kimora-app/storage/logs/whatsapp-worker.log 2>&1
```

El cron puede añadir hasta un minuto de espera a WhatsApp. Para una respuesta casi inmediata por ese canal hace falta un trabajador persistente administrado por el hosting. En local, `npm start` inicia el trabajador predeterminado y el de indexación.

Para la indexación de conocimiento, configura otro trabajador con la conexión `chatbot`, que tiene un plazo de reserva compatible con trabajos de hasta 900 segundos. No consumas esa cola mediante la conexión `database`, cuyo plazo es más corto:

```text
/opt/cpanel/ea-php83/root/usr/bin/php /home/zentdev/ferreteria-kimora-app/artisan queue:work chatbot --queue=chatbot --stop-when-empty --max-time=50 --tries=3 --timeout=900 >> /home/zentdev/ferreteria-kimora-app/storage/logs/chatbot-worker.log 2>&1
```

Los mensajes entrantes se guardan al recibir el webhook; la respuesta del bot y la descarga de archivos se encolan en la conexión `database`, cola `default`, incluso si la conexión predeterminada es `sync`. Mantén el cron anterior activo y verifica periódicamente `failed_jobs`. Ejecuta también `php artisan schedule:run` cada minuto para reservas, conciliación, notificaciones y la cola de tienda.

Antes de habilitar cobros, verifica que las credenciales y `NIUBIZ_ENV=production` correspondan al comercio real. Si la aplicación está en producción y Niubiz sigue en sandbox, la creación de pagos queda bloqueada. `NIUBIZ_ALLOW_SANDBOX_IN_PRODUCTION=true` permite pruebas explícitas en un entorno de producción controlado; no habilita cobros reales.

## Base de datos y seguridad

Antes de aplicar migraciones en producción, revisa las migraciones y crea un respaldo verificable de la base de datos. Algunas migraciones de limpieza eliminan tablas o columnas antiguas. Aplícalas solo cuando hayas confirmado el respaldo y el esquema destino. No ejecutes seeders de demostración en producción.

Las migraciones de limpieza conservan las tablas y relaciones antiguas si encuentran información, y registran una advertencia en el log; pueden quedar marcadas como ejecutadas sin retirar esos datos. Revisa el log y prepara una migración de datos y una limpieza explícita después de verificar el respaldo. La migración de asignación omnicanal se detiene si existen conversaciones duplicadas en la cola: revisa esos registros antes de reintentar.

Los archivos `.env`, `.env.production`, respaldos SQL, `vendor` y `node_modules` no deben subirse desde el equipo. El despliegue actual sí requiere que el commit incluya el build de `public/build` generado y verificado previamente.

## Referencias de cPanel

- [Git Version Control](https://docs.cpanel.net/cpanel/files/git-version-control/)
- [Configurar un despliegue con Git](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-set-up-deployment/)
- [Despliegue con Git](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-deployment/)
