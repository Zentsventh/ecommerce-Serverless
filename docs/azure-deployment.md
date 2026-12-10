# Despliegue de Kimora en Azure

## Estado y arquitectura

La adaptación se trabaja en un worktree de Git separado; el repositorio original y sus cambios locales no se modifican. Azure for Students permite MySQL Flexible Server en Mexico Central. El servidor `mysql-f2x63scvgkwrq-gz6te` ya se aprovisionó en esa región con SKU Burstable B1ms, acceso público deshabilitado, TLS obligatorio y red privada. El DNS privado resuelve el FQDN del servidor a `10.46.0.4` y el peering a East US 2 está conectado. La base `ecommerce` existe, pero está vacía; no se ha importado SQL. La infraestructura base también existe en East US 2. La publicación de la imagen Laravel no terminó porque la suscripción bloquea ACR Tasks y esta máquina no tiene Docker. Por seguridad, la ingress pública del Container App placeholder está desactivada y el cron del scheduler placeholder se pospuso al 29 de febrero de 2028.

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
* El scheduler de Laravel conserva tareas cada minuto, incluidas colas. Un job puede durar hasta 300 segundos; revisar ejecuciones largas y la concurrencia antes de subir tráfico. Las tareas de respaldo/binlog que dependían del servidor MySQL local se sustituyen en Azure por el respaldo automático de Flexible Server (7 días). El job de limpieza sigue activo.
* `MAIL_MAILER=log` es solo una configuración segura inicial. Para enviar correos reales, configurar un proveedor transaccional y sus secretos. Los servicios Culqi, Niubiz, WhatsApp, Gemini, Google y otros requieren sus propias credenciales y comprobaciones de producción.
* La cuenta Storage usa clave de cuenta desde Key Vault porque el adaptador Blob actual del proyecto requiere clave o cadena de conexión. La identidad administrada se usa para ACR y Key Vault. Rotar la clave Storage exige actualizar el secreto y reiniciar las revisiones.
* Las rutas históricas `/storage/...` responden con redirección a Blob. Hay que migrar todos los archivos existentes; una fila SQL que referencia una foto no basta para recuperarla.
* Estado de esta suscripción educativa: MySQL ya está aprovisionado, pero web/scheduler todavía conservan la imagen de ejemplo de Azure. La web no tiene ingress y el cron del scheduler se cambió al 29 de febrero de 2028 para evitar ejecuciones periódicas de la imagen placeholder. La suscripción bloquea ACR Tasks; el workflow compila localmente en un runner hospedado de GitHub, hace push a ACR mediante AcrPush y solo después publica la imagen, habilita HTTPS público y reactiva el cron del scheduler. No ejecutes `azd up` manualmente desde una máquina sin Docker. Revisar el costo en Cost Management mientras los recursos estén provisionados.

## Estimación de costos

Estimación orientativa en USD/mes para poco tráfico, sin impuestos ni salida de datos, sujeta a región y oferta de la suscripción. Los recursos ya fueron creados; confirma los importes reales en Cost Management:

| Servicio | Configuración | Estimación |
|---|---|---:|
| MySQL Flexible Server | Burstable B1ms, 20 GiB, 7 días backup | 15–25 |
| Container Registry | Basic | ~5 |
| Container Apps web y jobs | Consumption, web sin ingress; scheduler diferido | 0–15 |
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

La autorización explícita del propietario es obligatoria antes del workflow manual. La app y Container Apps Environment usan `eastus2`; en esta suscripción `AZURE_MYSQL_LOCATION=mexicocentral` conecta MySQL por peering privado y DNS privado. El worktree contiene `azure.yaml`, Bicep y el Dockerfile. `remoteBuild: false` hace que `azd deploy` compile con Docker local y suba la imagen al ACR; GitHub-hosted Ubuntu incluye Docker. La plantilla conserva ingress interna y scheduler diferido; el workflow abre ingress HTTPS y restaura el cron solo después de publicar correctamente la imagen Kimora. Para la primera configuración, publicar la rama en el repositorio GitHub aprobado, crear un Environment `production` con aprobación requerida y federar OIDC para el sujeto exacto del repositorio.

```powershell
azd auth login
azd pipeline config --provider github --environment production --auth-type federated
```

`azd pipeline config` vincula OIDC con el remoto Git elegido. Revisar que el remoto sea el repositorio destino antes de ejecutarlo; crea una aplicación de Microsoft Entra, credencial federada y permisos para el pipeline, y configura valores en GitHub. El workflow requiere `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_LOCATION=eastus2`, `AZURE_MYSQL_LOCATION=mexicocentral` y los secretos `APP_KEY` (clave Laravel estable) y `DB_ADMIN_PASSWORD` (la contraseña de administrador actual de MySQL, conservada durante el aprovisionamiento). El pipeline necesita `User Access Administrator` para asignar el rol `AcrPush` al principal OIDC, con alcance limitado al ACR; configurar revisores obligatorios en el Environment `production`. El rol de aplicación Container Apps para extraer imágenes es independiente y se asigna a la identidad administrada mediante Bicep.

Generar `APP_KEY` una sola vez con `php artisan key:generate --show` en un entorno seguro y `DB_ADMIN_PASSWORD` con un gestor de secretos; no cambiarlos al redeplegar. Conservar ambos fuera del repositorio para recuperación. `azd` almacena valores locales bajo `.azure/`, ignorado por Git. Nunca copiar `.env` o `.env.production` al repositorio. La infraestructura ya existe y MySQL está vacío. El workflow tiene la entrada manual `database_ready`, desactivada por defecto: si se deja desactivada, actualiza la imagen pero mantiene ingress cerrada y scheduler pausado; si se activa, inicia el job de migración, espera su éxito, habilita HTTPS público y reactiva el scheduler. Activarla solo después de importar/verificar el SQL existente o decidir explícitamente que se usará una base nueva vacía. No cambiar la contraseña de MySQL respecto al secreto ya aprovisionado.

### GitHub Actions y repositorio nuevo

El destino previsto es `https://github.com/Zentsventh/ecommerce-Serverless.git`; el remoto actual del worktree sigue siendo `https://github.com/Zentsventh/ferreteria-kimora.git`. No se ha cambiado remoto ni publicado código. Publicar la rama en el repositorio aprobado y configurar OIDC con `azd pipeline config` desde el remoto correcto. El workflow `azure-deploy.yml` se ejecuta manualmente y usa el Environment `production` con revisores requeridos. El sujeto federado debe ser `repo:<OWNER>/<REPO>:environment:production`. En variables del Environment definir `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_LOCATION=eastus2` y `AZURE_MYSQL_LOCATION=mexicocentral`; en secretos definir `APP_KEY` y la contraseña de MySQL existente `DB_ADMIN_PASSWORD`. El workflow valida valores, ejecuta pruebas, provisiona solo cambios Bicep necesarios, construye con Docker en el runner hospedado, publica en ACR, actualiza ambos jobs a la misma imagen, y solo si se marca `database_ready` ejecuta migraciones, habilita ingress HTTPS y comprueba `/up`. No usa credenciales persistentes ni ACR Tasks.

### Base de datos SQL existente

1. Hacer un respaldo verificable del origen y registrar SHA-256. Revisar el dump por datos privados, `CREATE DATABASE`, `USE`, `DEFINER`, procedimientos, triggers, eventos, `GRANT`, `SET GLOBAL`, charset/collation y compatibilidad MySQL 8.4. No subir el SQL a Git ni a un contenedor público.
2. Provisionar Azure tras la autorización. La base del destino debe estar vacía. Cargar el dump como `imports/origen.sql` en el contenedor Blob **private** usando una identidad con `Storage Blob Data Contributor`. Confirmar checksum local y del Blob.
3. Iniciar el job manual `migrate` con comando `start-app import` y variables `IMPORT_BLOB=imports/origen.sql` e `IMPORT_SHA256=<SHA256>` mediante `az containerapp job start --name <MIGRATE_NAME> --resource-group <RG> --command start-app import --env-vars IMPORT_BLOB=imports/origen.sql IMPORT_SHA256=<SHA256>`. El importador rechaza una base con tablas, valida el hash antes de escribir y elimina los temporales.
4. Inspeccionar el estado de la ejecución y conteos de pedidos, clientes, productos y pagos; ejecutar `az containerapp job start --name <MIGRATE_NAME> --resource-group <RG>` para migraciones Laravel. Si el dump ya incluye tablas de migraciones, revisar primero los scripts pendientes.
5. Migrar el contenido existente de `storage/app/public` al contenedor `media` y los originales/adjuntos privados al contenedor `private`, preservando rutas relativas. Verificar URLs, permisos, imágenes y archivos privados antes de cambiar DNS. Borrar el Blob temporal de importación tras validar el resultado.

Si falla la importación a medias, restaurar un servidor nuevo desde el punto anterior o reprovisionar una base vacía; no volver a lanzar el importador sobre tablas parciales.

### HTTPS y dominio

El dominio `*.azurecontainerapps.io` tiene HTTPS desde el inicio. Para un subdominio propio, crear el CNAME directo al FQDN del Container App y el TXT `asuid.<subdominio>` que Azure indique. Después ejecutar `az containerapp hostname bind --name <WEB_NAME> --resource-group <RG> --hostname <DOMINIO> --validation-method CNAME`; Azure puede crear un certificado administrado gratuito. Para dominio raíz se usa A y validación HTTP. Luego ajustar `APP_URL`, `SESSION_DOMAIN`, redirecciones OAuth y URLs de webhooks en Bicep y desplegar de nuevo. Guía oficial: [dominios y certificados](https://learn.microsoft.com/en-us/azure/container-apps/custom-domains-managed-certificates).

## Operación y recuperación

Consultar logs en Log Analytics (`ContainerAppConsoleLogs_CL`) y ejecuciones de jobs. Crear alertas de errores 5xx, fallos del scheduler, CPU, almacenamiento y conexiones MySQL según el tráfico real. El endpoint `/up` comprueba el arranque de Laravel; no prueba dependencias externas, así que se debe hacer una compra de prueba controlada antes de abrir producción.

MySQL Flexible Server conserva backups automáticos con 7 días de retención y recuperación a un servidor nuevo. Procedimiento: identificar instante anterior al incidente, ejecutar `az mysql flexible-server restore --resource-group <RG> --name <NUEVO_SERVIDOR> --source-server <SERVIDOR> --restore-time <UTC>`, verificar tablas y pagos, actualizar `DB_HOST` en Bicep y volver a provisionar. Al restaurar, comprobar que el servidor nuevo mantiene acceso privado y DNS. Blob tiene soft delete de 7 días para recuperar objetos borrados. ACR conserva imágenes anteriores; revertir a una revisión previa de Container Apps si la base es compatible. Mantener la `APP_KEY` original para descifrar datos.

No ejecutar `azd down` sobre producción salvo que se desee borrar recursos y datos; para recuperación se usa restauración puntual y revisión de imágenes.
