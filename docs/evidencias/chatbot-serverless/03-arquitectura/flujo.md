# Arquitectura conversacional objetivo

```mermaid
flowchart LR
    Visitor[Cliente web] --> Web[Container App web]
    Meta[WhatsApp Cloud API] -->|Webhook firmado| Web
    Web --> Provider[ProviderChain Gemini / Groq]
    Provider --> Catalog[MySQL: catálogo, precios e inventario]
    Web -->|evento firmado aceptado| Queue[(Cola Laravel en MySQL)]
    Queue --> Worker[Container App worker persistente]
    Worker --> Provider
    Worker --> Meta
    Worker --> Blob[Azure Blob privado: multimedia]
    Web -->|eventos de bandeja| Reverb[Container App Reverb]
    Agent[Panel administrativo] <-->|WSS| Reverb
    Agent -->|autorización de canales| Web
```

El webhook valida `X-Hub-Signature-256` y guarda cada evento en la cola `database` antes de responder. El worker consume `default`, `omnichannel-realtime`, `storefront` y `chatbot`; la base de datos conserva los trabajos al reiniciar las réplicas. Los mensajes de WhatsApp siguen usando la misma lógica de IA y catálogo.

Reverb usa el entorno Container Apps existente. El navegador obtiene solo la clave pública y el host desde metadatos de la página; la clave privada permanece en secretos de Container Apps.

No se requiere migración de esquema: las tablas `jobs`, conversaciones y catálogo ya existen.
