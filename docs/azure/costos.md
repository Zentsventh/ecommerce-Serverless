# Costos estimados para 14 días

No son importes facturados ni garantizados; dependen de East US 2, Mexico Central, oferta Azure for Students, tráfico, almacenamiento y cuota. Consultar Cost Management y la calculadora oficial antes de crear recursos.

| Recurso | Estimación 14 días USD | Estado |
|---|---:|---|
| MySQL Flexible Server B1ms + 20 GiB | 7–13 | existente |
| ACR Basic | ~2.5 | existente |
| Container Apps web + jobs | 0–8 | existente |
| Blob, Key Vault, logs y red | 1–8 | existente |
| Functions Flex Consumption (sin always ready) | 0–2 con bajo uso y franquicia aplicable | propuesto |
| Event Grid | 0–1 con <100 000 operaciones/mes | propuesto |
| API Management Consumption | 0–2 con <1 millón operaciones/mes y franquicia aplicable | propuesto |
| **Total orientativo** | **10.5–36.5** | revisar en suscripción |

La [tarifa de Functions](https://azure.microsoft.com/en-us/pricing/details/functions/) indica 250 000 ejecuciones y 100 000 GB-s gratuitos mensuales para Flex Consumption en pago por uso; [Event Grid](https://azure.microsoft.com/en-us/pricing/details/event-grid/) indica 100 000 operaciones gratuitas; [API Management](https://azure.microsoft.com/en-us/pricing/details/api-management/) muestra un primer millón de operaciones incluido en Consumption. La oferta educativa y otros recursos de la suscripción pueden compartir o alterar estos beneficios. API Management Consumption no tiene cargo fijo según [Microsoft Learn](https://learn.microsoft.com/en-us/azure/api-management/plan-manage-costs). El gasto real se debe medir; no se ha validado la disponibilidad de SKU en la suscripción actual.
