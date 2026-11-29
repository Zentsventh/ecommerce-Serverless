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

El despliegue copia el código sin sobrescribir `.env` ni `storage`, instala dependencias de producción, compila los recursos frontend y genera las cachés de Laravel. No ejecuta migraciones ni seeders. Revisa el resultado y el registro de despliegue de cPanel si alguna tarea falla.

## Activar las respuestas del chatbot en cPanel

El chatbot web usa una cola de base de datos independiente llamada `chatbot`. Desplegar el código no inicia por sí solo un trabajador de cola; sin este paso, los mensajes entrantes quedan pendientes y la IA no responde.

En **cPanel â†’ Cron Jobs**, crea una tarea que se ejecute cada minuto y pega este comando:

```text
/opt/cpanel/ea-php83/root/usr/bin/php /home/zentdev/ferreteria-kimora-app/artisan queue:work chatbot --queue=chatbot --once --tries=1 --timeout=120 >> /home/zentdev/ferreteria-kimora-app/storage/logs/chatbot-worker.log 2>&1
```

El comando procesa como máximo un mensaje por ejecución y sale; cPanel vuelve a iniciarlo en el siguiente minuto. Comprueba que la ruta PHP coincida con la versión asignada al dominio y que el archivo `.env` del servidor tenga las claves actuales del proveedor de IA. Para probar localmente, deja abierto `npm run chatbot:worker` en una terminal mientras usas el chat. No uses el trabajador general para esta comprobación, porque también puede ejecutar otras colas.

Si una llamada al proveedor de IA falla, el chatbot guardará un mensaje breve para el cliente y dejará el detalle técnico sin credenciales en `storage/logs/laravel.log`. Los errores al guardar la respuesta quedan registrados por Laravel en `storage/logs/chatbot-worker.log`.

## Base de datos y seguridad

Antes de aplicar migraciones en producción, revisa las migraciones y crea un respaldo verificable de la base de datos. Algunas migraciones de limpieza eliminan tablas o columnas antiguas. Aplícalas solo cuando hayas confirmado el respaldo y el esquema destino. No ejecutes seeders de demostración en producción.

Los archivos `.env`, `.env.production`, respaldos SQL, `vendor`, `node_modules` y builds locales no deben subirse desde el equipo. cPanel instala `vendor` y genera `public/build` durante el despliegue.

## Referencias de cPanel

- [Git Version Control](https://docs.cpanel.net/cpanel/files/git-version-control/)
- [Configurar un despliegue con Git](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-set-up-deployment/)
- [Despliegue con Git](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-deployment/)
