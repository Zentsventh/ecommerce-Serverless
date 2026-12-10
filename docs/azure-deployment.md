# Despliegue de Kimora en Azure

## Estado y arquitectura

La adaptación se trabaja en un worktree de Git separado; el repositorio original y sus cambios locales no se modifican. Azure for Students permite MySQL Flexible Server en Mexico Central. El servidor `mysql-f2x63scvgkwrq-gz6te` se aprovisionó en esa región con SKU Burstable B1ms, acceso público deshabilitado, TLS obligatorio y red privada. El DNS privado resuelve el FQDN a `10.46.0.4` y el peering a East US 2 está conectado. La base `ecommerce` ya se importó: Laravel reporta 82 tablas y 165 migraciones ejecutadas, sin pendientes. Se migraron a Blob cuatro imágenes públicas y siete archivos privados; cada objeto se verificó con SHA-256. El original y los archivos locales no se modificaron. La ejecución final [48538016380](https://github.com/Zentsventh/ecommerce-Serverless/actions/runs/48538016380) desplegó la aplicación y habilitó HTTPS. La tienda está disponible en [web-f2x63scvgkwrq.agreeableriver-89b4784c.eastus2.azurecontainerapps.io](https://web-f2x63scvgkwrq.agreeableriver-89b4784c.eastus2.azurecontainerapps.io); `/up` y `/` respondieron HTTP 200. El scheduler está activo cada minuto.

```text
Internet HTTPS -> Container Apps web (Consumption, 0–3 réplicas, East US 2)
                        |-- VNet peering -> MySQL Flexible Server B1ms (red privada, Mexico Central)
                        |-- Blob Storage: media público + originales/adjuntos privados
                        |-- Key Vault: APP_KEY, clave MySQL y clave Storage
                        |-- Log Analytics: stdout/stderr
ACR Basic <- build Docker en runner hospedado de GitHub (ACR Tasks no permitido en esta suscripción)
Container Apps job: scheduler cada minuto al activar la imagen real
Container Apps job: migraciones manuales
GitHub Actions OIDC -> azd provision -> Docker build/push -> deploy -> (confirmación BD) migraciones y HTTPS
```

No hay VPS. La app usa Apache/PHP 8.3, Laravel 12, Inertia React y Vite. El Dockerfile compila dependencias Composer y frontend por etapas; el contenedor final incluye Chromium para mantener la capacidad de PDF con Browsershot. La ruta `/up` alimenta las sondas de arranque, vida y disponibilidad. Las sesiones, caché y colas están en MySQL; los archivos públicos y privados se guardan en contenedores Blob separados. Laravel emite logs a stderr. La red virtual conecta Container Apps con MySQL privado. Los secretos se inyectan desde Key Vault mediante identidad administrada; ACR usa AcrPull con esa identidad.

### Límites operativos actuales

* Los webhooks HTTP despiertan la app, pero el primer pedido después de inactividad puede tardar. Probar límites de tiempo de Culqi, Niubiz y WhatsApp antes de activar sus credenciales reales. Si la latencia no es aceptable, elevar `minWebReplicas` a 1.
* Reverb está en las dependencias y el código no se ha quitado, pero el despliegue económico inicia con `BROADCAST_CONNECTION=log`. La presencia en tiempo real y WebSocket requiere un Container App Reverb separado con al menos una réplica, redistribución de eventos entre réplicas y las variables Vite correspondientes. No activar esa funcionalidad sin implementarla y probarla.
* El scheduler de Laravel conserva tareas cada minuto, incluidas colas. Un job puede durar hasta 300 segundos; revisar ejecuciones largas y la concurrencia antes de subir tráfico. MySQL Flexible Server conserva 7 días de recuperación a un punto en el tiempo. Además, el scheduler crea un dump SQL cifrado con `APP_KEY` cada noche, lo verifica semanalmente y lo conserva en Blob privado durante 30 días (al menos los dos últimos respaldos verificados). Probar periódicamente una restauración en un destino aislado; guardar `APP_KEY` fuera de Azure es indispensable para descifrar.
* `MAIL_MAILER=log` es solo una configuración segura inicial. Para enviar correos reales, configurar un proveedor transaccional y sus secretos. Los servicios Culqi, Niubiz, WhatsApp, Gemini, Google y otros requieren sus propias credenciales y comprobaciones de producción.
* La cuenta Storage usa clave de cuenta desde Key Vault porque el adaptador Blob actual del proyecto requiere clave o cadena de conexión. La identidad administrada se usa para ACR y Key Vault. Rotar la clave Storage exige actualizar el secreto y reiniciar las revisiones.
* La web y el scheduler usan `kimora_app`, con privilegios SQL de lectura/escritura dentro de `ecommerce`; el job de migración conserva el usuario administrador y el scheduler usa esa credencial separada únicamente para dumps verificados. El job de despliegue crea o actualiza el usuario dedicado antes de cambiar la aplicación.
* Las rutas históricas `/storage/...` responden con redirección a Blob. Hay que migrar todos los archivos existentes; una fila SQL que referencia una foto no basta para recuperarla.
* Apache agrega `nosniff`, `Referrer-Policy`, `X-Frame-Options` y HSTS a las respuestas HTTPS. La tienda usa el dominio administrado de Container Apps; un dominio propio, WAF/CDN, correo transaccional y credenciales reales de pagos/webhooks requieren configuración y pruebas específicas.
* Estado de esta suscripción educativa: web y jobs usan la imagen construida en GitHub-hosted Ubuntu y publicada en ACR porque la suscripción bloquea ACR Tasks y esta máquina no tiene Docker. El SQL y los archivos locales ya se importaron/verificaron; la opción `sql_generate_invisible_primary_key` se desactivó solo durante la carga y luego se restauró a `ON`. El run `48538016380` se ejecutó con `database_ready=true`, ejecutó las migraciones pendientes (ninguna) y habilitó HTTPS y el scheduler cada minuto. `/up` y `/` respondieron HTTP 200. No ejecutes `azd up` manualmente desde una máquina sin Docker. Revisar el costo en Cost Management mientras los recursos estén provisionados.

## Estimación de costos

Estimación orientativa en USD/mes para poco tráfico, sin impuestos ni salida de datos, sujeta a región y oferta de la suscripción. Los recursos ya fueron creados; confirma los importes reales en Cost Management:

| Servicio | Configuración | Estimación |
|---|---|---:|
| MySQL Flexible Server | Burstable B1ms, 20 GiB, 7 días backup | 15–25 |
| Container Registry | Basic | ~5 |
| Container Apps web y jobs | Consumption, web 0–3 réplicas; scheduler cada minuto | 0–15 |
| Blob Hot LRS | 5–20 GiB y operaciones moderadas | 1–4 |
| Log Analytics y Key Vault | Logs bajo franquicia, pocas operaciones | 0–5 |
| **Total orientativo** | | **21–54** |

La estimación cambia con imágenes, tráfico, tiempo de jobs, egreso y logs. La franquicia de Container Apps es por suscripción: 180 000 vCPU-s, 360 000 GiB-s y 2 millones de solicitudes/mes. El MySQL B1ms y los recursos de almacenamiento/logs pueden consumir el crédito educativo aunque el sitio esté inactivo. La política de esta suscripción solo permite Brazil South, East US 2, Central US, Mexico Central y West US 3; la app permanece en East US 2 y MySQL quedó en Mexico Central, con peering privado y zona DNS privada. El tráfico entre regiones puede generar cargos por transferencia y mayor latencia. Vigilar el gasto real en Cost Management y validar precios en la [calculadora oficial](https://azure.microsoft.com/en-us/pricing/calculator/). Fuentes: [Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/), [MySQL](https://azure.microsoft.com/en-us/pricing/details/mysql/), [ACR](https://azure.microsoft.com/en-us/pricing/details/container-registry/), [Blob](https://azure.microsoft.com/en-us/pricing/details/storage/blobs/), [Azure Monitor](https://azure.microsoft.com/en-us/pricing/details/monitor/) y [Key Vault](https://azure.microsoft.com/en-us/pricing/details/key-vault/).

## Preparación local

1. Instalar PHP 8.3, Composer 2, Node 22, Docker y Docker Compose. Para Azure, instalar Azure CLI y Azure Developer CLI.
2. Copiar `.env.docker.example` a `.env.docker`; generar una clave local con `php artisan key:generate --show` y pegarla en `APP_KEY`. Este archivo está ignorado por Git. Las contraseñas del Compose son solo para pruebas locales.
3. Ejecutar `docker compose up --build -d`, después `docker compose exec web php artisan migrate --force` y abrir `http://localhost:8080/up`. Para probar el scheduler y las colas: `docker compose --profile jobs up -d scheduler`.
4. Ejecutar `node --test tests/Frontend/*.test.js`, `npm run build`, `php artisan test` y `php vendor/bin/phpstan analyse --memory-limit=1G --no-progress` antes de publicar cambios. La CI existente también ejecuta pruebas MySQL strict.

## Preparación de Azure y despliegue

La app y Container Apps Environment usan `eastus2`; en esta suscripción `AZURE_MYSQL_LOCATION=mexicocentral` conecta MySQL por peering privado y DNS privado. `remoteBuild: false` hace que `azd deploy` compile con Docker local y suba la imagen al ACR; GitHub-hosted Ubuntu incluye Docker. La plantilla usa ingress interna y scheduler diferido solo como defaults seguros para el primer aprovisionamiento. En cada ejecución, el workflow conserva la imagen, ingress, cron y modo de usuario SQL vigentes durante `azd provision`, evitando restablecer la imagen de ejemplo, cerrar/pausar una tienda activa o devolver permisos de administrador al runtime. Para la base importada define `CREATE_DATABASE=false`: ARM no vuelve a enviar charset/collation al servidor y preserva los datos; una instalación nueva debe ejecutar `azd env set CREATE_DATABASE true --environment production`. Solo habilita HTTPS y activa el scheduler cuando se marca `database_ready`. El repositorio usa el Environment `production` con aprobación requerida y OIDC.

El workflow usa `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_LOCATION=eastus2`, `AZURE_MYSQL_LOCATION=mexicocentral`, `APP_KEY`, `DB_ADMIN_PASSWORD` y `DB_APP_PASSWORD`. La identidad OIDC tiene Contributor en `rg-production`, un rol personalizado limitado a crear/actualizar el grupo y ejecutar despliegues ARM a nivel de suscripción, User Access Administrator solo en el ACR y AcrPush en el mismo ACR. **También conserva temporalmente Contributor a nivel de suscripción**; no se debe retirar hasta validar el flujo completo usando únicamente el rol personalizado. El rol AcrPull de Container Apps se asigna por separado a su identidad administrada en Bicep.

Generar `APP_KEY` una sola vez con `php artisan key:generate --show` en un entorno seguro. Mantener `DB_ADMIN_PASSWORD` estable para migraciones y backups; `DB_APP_PASSWORD` es la credencial aleatoria, estable y exclusiva de `kimora_app`. Guardar los tres secretos fuera del repositorio y no cambiarlos al redeplegar; cualquier rotación requiere una transición coordinada. `azd` almacena valores locales bajo `.azure/`, ignorado por Git. Nunca copiar `.env` o `.env.production` al repositorio. La base ya contiene el SQL existente. `database_ready` autoriza al workflow a crear/ajustar el usuario de aplicación, ejecutar migraciones Laravel con el administrador y, solo después de que terminen correctamente, habilitar HTTPS público y fijar el cron del scheduler a cada minuto. Sin esa confirmación, el workflow preserva el estado actual y no ejecuta migraciones ni cambia ingress/cron.

### GitHub Actions y repositorio nuevo

El worktree mantiene `origin` apuntando a `https://github.com/Zentsventh/ferreteria-kimora.git` para no tocar el repositorio original y publica el despliegue en `https://github.com/Zentsventh/ecommerce-Serverless.git`. El workflow `azure-deploy.yml` se ejecuta manualmente y usa el Environment `production` con revisión requerida. La credencial federada de Microsoft Entra coincide con el sujeto OIDC emitido por GitHub para este repositorio: `repo:Zentsventh@251395659/ecommerce-Serverless@1491025703:environment:production`. En variables del Environment están `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_LOCATION=eastus2` y `AZURE_MYSQL_LOCATION=mexicocentral`; `APP_KEY`, `DB_ADMIN_PASSWORD` y `DB_APP_PASSWORD` se guardan como secretos del Environment, no en archivos del repositorio. El workflow valida valores, ejecuta pruebas, aprovisiona, construye con Docker en el runner hospedado y publica en ACR. Antes de aprovisionar lee la imagen, ingress, cron y usuario SQL actuales para preservarlos. Si `database_ready=true`, prepara la cuenta SQL limitada, migra con el administrador, habilita HTTPS y activa el scheduler; sin confirmación conserva el estado vigente. No usa credenciales persistentes ni ACR Tasks.

### Base de datos SQL existente

1. Hacer un respaldo verificable del origen y registrar SHA-256. Revisar el dump por datos privados, `CREATE DATABASE`, `USE`, `DEFINER`, procedimientos, triggers, eventos, `GRANT`, `SET GLOBAL`, charset/collation y compatibilidad MySQL 8.4. No subir el SQL a Git ni a un contenedor público.
2. Provisionar Azure tras la autorización. La base del destino debe estar vacía. Cargar el dump como `imports/origen.sql` en el contenedor Blob **private** usando una identidad con `Storage Blob Data Contributor`. Confirmar checksum local y del Blob.
3. Configurar el job `migrate` con `az containerapp job update --name <MIGRATE_NAME> --resource-group <RG> --command start-app import --set-env-vars IMPORT_BLOB=imports/origen.sql IMPORT_SHA256=<SHA256>` y después ejecutarlo con `az containerapp job start --name <MIGRATE_NAME> --resource-group <RG>`. El importador rechaza una base con tablas y valida el hash antes de escribir. Tras la ejecución, restaurar `--command start-app migrate` y quitar las variables temporales con `--remove-env-vars IMPORT_BLOB IMPORT_SHA256`.
4. Inspeccionar el estado de la ejecución y conteos de pedidos, clientes, productos y pagos; revisar `php artisan migrate:status` antes de aplicar migraciones Laravel. Si el dump ya incluye tablas de migraciones, ejecutar solo las pendientes tras revisar el impacto.
5. Migrar el contenido existente de `storage/app/public` al contenedor `media` y los originales/adjuntos privados al contenedor `private`, preservando rutas relativas. Verificar URLs, permisos, imágenes y archivos privados antes de cambiar DNS. Borrar el Blob temporal de importación tras validar el resultado.

Si falla la importación a medias, restaurar un servidor nuevo desde el punto anterior o reprovisionar una base vacía; no volver a lanzar el importador sobre tablas parciales.

### HTTPS y dominio

El dominio `*.azurecontainerapps.io` tiene HTTPS desde el inicio. Para un subdominio propio, crear el CNAME directo al FQDN del Container App y el TXT `asuid.<subdominio>` que Azure indique. Después ejecutar `az containerapp hostname bind --name <WEB_NAME> --resource-group <RG> --hostname <DOMINIO> --validation-method CNAME`; Azure puede crear un certificado administrado gratuito. Para dominio raíz se usa A y validación HTTP. Luego ajustar `APP_URL`, `SESSION_DOMAIN`, redirecciones OAuth y URLs de webhooks en Bicep y desplegar de nuevo. Guía oficial: [dominios y certificados](https://learn.microsoft.com/en-us/azure/container-apps/custom-domains-managed-certificates).

## Operación y recuperación

Consultar logs en Log Analytics (`ContainerAppConsoleLogs_CL`) y ejecuciones de jobs. Crear alertas de errores 5xx, fallos del scheduler, CPU, almacenamiento y conexiones MySQL según el tráfico real. El endpoint `/up` comprueba el arranque de Laravel; no prueba dependencias externas, así que se debe hacer una compra de prueba controlada antes de abrir producción.

MySQL Flexible Server conserva backups automáticos con 7 días de retención y recuperación a un servidor nuevo. Procedimiento: identificar instante anterior al incidente, ejecutar `az mysql flexible-server restore --resource-group <RG> --name <NUEVO_SERVIDOR> --source-server <SERVIDOR> --restore-time <UTC>`, verificar tablas y pagos, actualizar `DB_HOST` en Bicep y volver a provisionar. Al restaurar, comprobar que el servidor nuevo mantiene acceso privado y DNS. Blob tiene soft delete de 7 días para recuperar objetos borrados. ACR conserva imágenes anteriores; revertir a una revisión previa de Container Apps si la base es compatible. Mantener la `APP_KEY` original para descifrar datos.

No ejecutar `azd down` sobre producción salvo que se desee borrar recursos y datos; para recuperación se usa restauración puntual y revisión de imágenes.
