# Evidencias de reparación conversacional de KIMORA

Este directorio conserva evidencias reales del diagnóstico, validación local y despliegue. Las capturas iniciales en `01-diagnostico-inicial` registran la respuesta de contingencia reproducida en producción antes de corregirla. Las carpetas de producción se completarán con las salidas del despliegue y pruebas posteriores; no se incluyen capturas simuladas.

## Índice

1. `01-diagnostico-inicial`: reproducción del fallback y producto de referencia.
2. `02-causas-raiz`: configuración de proveedor, WhatsApp y broadcasting.
3. `03-arquitectura`: flujo de colas persistentes y WebSockets.
4. `04-correcciones`: cambios de código y configuración.
5. `05-pruebas-automatizadas`: resultados de Laravel, frontend, PHPStan y Docker.
6. `06-chatbot-web`: comprobaciones reales del chat público.
7. `07-whatsapp`: webhook, recepción, envío y validaciones de Meta.
8. `08-centro-conversaciones`: bandeja y actualización en tiempo real.
9. `09-rendimiento`: mediciones y estimación de consumo de Container Apps.
10. `10-github`: rama, commit y GitHub Actions.
11. `11-despliegue-azure`: imagen y revisiones publicadas.
12. `12-validacion-produccion`: smoke tests posteriores al despliegue.
13. `13-informe-final`: estado final y pendientes manuales.

Las capturas y logs deben omitir claves, tokens, información de clientes y contenido privado de conversaciones.
