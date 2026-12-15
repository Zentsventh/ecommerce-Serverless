# Correcciones aplicadas en el código

- `ProductSearchTool` calcula el precio promocional con `VariantPricing`, consulta stock del almacén ecommerce, resta reservas vigentes y prioriza variantes disponibles.
- La búsqueda cubre nombre, marca, SKU, categoría y especificaciones; devuelve una variante por producto con precio, inventario, especificaciones y enlace directo.
- El prompt indica que las recomendaciones y comparaciones solo pueden apoyarse en datos devueltos por el catálogo.
- El webhook de WhatsApp verifica la firma de Meta y encola el evento durable antes de confirmar su recepción.
- La cola deja de depender de tres procesos `queue:work` lanzados por el scheduler; el despliegue agrega un worker persistente para las colas existentes.
- Reverb acepta solo el origen público configurado y la página entrega al cliente la clave pública y el host correctos.
- La comprobación de WebSocket del despliegue envía `Origin: APP_URL`, por lo que prueba el flujo real sin ampliar la lista de orígenes permitidos.
- El workflow conserva los recursos, dominio, DB y Blob existentes; crea únicamente el worker y Reverb necesarios en el entorno actual y publica la web como revisión candidata con verificación HTTPS y reversión de tráfico.
- Los parámetros secretos de Bicep se escriben con permisos `0600` en un archivo temporal del runner, se pasan como parámetros seguros y se eliminan al cerrar el paso.

No se añadieron migraciones ni se cambió el dominio.
