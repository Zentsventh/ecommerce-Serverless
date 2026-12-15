# Causas raíz confirmadas

## Chat web y asistente administrativo

La cadena `ProviderChain` es compartida por el chatbot público, el bot de WhatsApp y el asistente del centro de conversaciones. La revisión de la Container App activa encontró vacías las cuatro variables de proveedor (`GEMINI_API_KEY`, `GEMINI_API_KEY_SECONDARY`, `GROQ_API_KEY` y `GROQ_API_KEY_SECONDARY`). `ChatbotService` comprueba `ProviderChain::configured()` y lanza `No hay claves de IA configuradas en el servidor.` cuando ninguna clave está disponible. El controlador convierte ese error de configuración en el mensaje de contingencia visible al cliente.

La misma falta de configuración impide al asistente administrativo generar respuestas. No se cambió el mensaje de contingencia para ocultar el error.

## WhatsApp

La configuración de producción no incluía token de Meta, identificadores de teléfono/WABA, verify token ni App Secret. Por ello el webhook no podía verificar el challenge ni aceptar peticiones POST firmadas; tampoco podía enviar mensajes autenticados. Además, el controlador procesaba el evento de forma síncrona antes del acuse, lo que aumentaba el riesgo de timeout de Meta.

## Actualizaciones de la bandeja

La app tenía `BROADCAST_CONNECTION=log` y no había un servidor Reverb en el entorno. Los eventos se persistían, pero no se publicaban mediante WebSocket.

## Precio e inventario

La herramienta del chatbot leía el precio base y la columna de stock de la variante, mientras que la tienda calcula el precio vigente mediante `VariantPricing` y el inventario disponible en el almacén configurado para ecommerce, descontando reservas. También faltaban marca, categoría, especificaciones y enlace de producto en el resultado entregado al modelo.

## Evidencia inicial

Las capturas previas a la corrección están en `01-diagnostico-inicial`. No se detectaron errores de JavaScript al reproducir el fallback; el fallo se producía en la configuración de proveedor del backend.
