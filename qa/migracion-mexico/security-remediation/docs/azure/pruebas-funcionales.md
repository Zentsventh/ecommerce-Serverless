# Pruebas funcionales pendientes de Azure

Usar datos ficticios y una imagen JPG/PNG de prueba menor de 5 MB. Registrar hora UTC, identificador del recurso, HTTP y enlace a logs, sin claves.

1. Entrar como administrador; subir imagen de producto y comprobar en `media` la imagen que publica Laravel y en `private` el original. Reemplazarla, eliminar una imagen de prueba y confirmar los cambios.
2. Verificar en Event Grid un `BlobCreated` del prefijo `private/image-originals/productos/`. Revisar en Application Insights una ejecución de `ProcessProductImage`.
3. Comprobar `thumbnail.webp`, `catalog.webp` y `detail.webp` en `media/serverless/`. Comparar bytes y dimensiones. Consultar el producto por la API y confirmar `image_url` apuntando a `catalog.webp`; cargar esa URL en el navegador.
4. Repetir el evento o la carga del mismo original y confirmar que no se duplican salidas ni hay ciclos. Reiniciar/reemplazar la réplica web y comprobar que las imágenes siguen disponibles. Intentar leer un Blob privado sin autenticación y esperar 403/404.
5. Ejecutar `scripts/azure/smoke-api.sh` con URL y clave de APIM recibidas por canal seguro. Confirmar productos, categorías, búsqueda, JSON, rechazo sin clave, 404 y 429. Revisar métricas APIM.
6. Confirmar `/up` y tienda sobre HTTPS; ejecutar las pruebas de escalamiento conforme a [pruebas-rendimiento.md](pruebas-rendimiento.md).

Ninguno de estos puntos se declara superado por la mera compilación Bicep o por pruebas unitarias.
