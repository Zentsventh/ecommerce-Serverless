# Arquitectura

```mermaid
flowchart LR
  Browser[Administrador y clientes] -->|HTTPS| ACA[Container Apps: Laravel e Inertia]
  Client[Cliente API con clave] -->|HTTPS| APIM[API Management Consumption]
  APIM -->|HTTPS GET /api/v1| ACA
  ACA --> DB[(MySQL Flexible Server privado)]
  ACA --> Private[(Blob private: originales y documentos)]
  ACA --> Public[(Blob media: imágenes públicas)]
  Private -->|BlobCreated filtrado| EG[Event Grid]
  EG -->|Webhook del runtime| Func[Functions Flex: ProcessProductImage]
  Func -->|WebP 150/400/1000| Public
  ACA --> Logs[Log Analytics]
  Func --> Insights[Application Insights]
  Scheduler[Container Apps Job] --> DB
```

El monolito mantiene las funciones comerciales y el procesamiento de imágenes que ya existe. Functions añade versiones WebP en `media/serverless/`; la API del catálogo usa la variante `catalog.webp` cuando está disponible y conserva la URL actual como respaldo. La API pública solo entrega productos activos y campos de lectura. APIM limita y autentica tráfico **que pasa por el gateway**; el dominio directo de Container Apps permanece accesible y Laravel conserva su propio límite de solicitudes y controles de acceso.

El web puede escalar de 0 a 3 réplicas; MySQL comparte sesiones, caché y colas. Un job separado ejecuta el scheduler. El arranque en frío puede afectar webhooks, por lo que requieren una prueba con sus proveedores antes de usarlos en producción.
