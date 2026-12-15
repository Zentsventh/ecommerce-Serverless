# Rendimiento y costo de Container Apps

## Cambio arquitectónico

La respuesta del webhook deja de esperar la operación completa de IA y escritura de mensajes; espera únicamente la validación y el guardado durable en MySQL. El worker persistente elimina la espera del ciclo de scheduler de un minuto. Reverb elimina la dependencia de polling para la bandeja mientras el cliente mantenga WSS.

Las mediciones reales de webhook, chat, WebSocket y carga de imagen se agregarán después del despliegue. No se infieren latencias de pruebas unitarias.

## Estimación de tarifa publicada

Consulta del 15-12-2026 al API oficial Retail Prices de Azure para `mexicocentral`: vCPU Consumption activa US$0.000026/segundo, vCPU inactiva US$0.000003/segundo y memoria US$0.000003/GiB-segundo. Para 730 horas al mes, y suponiendo una réplica mínima por servicio:

| Servicio | Recursos mínimos | Inactivo todo el mes | Activo todo el mes |
|---|---:|---:|---:|
| Worker | 0.5 vCPU, 1 GiB | US$11.83 | US$42.05 |
| Reverb | 0.25 vCPU, 0.5 GiB | US$5.91 | US$21.02 |
| Total | 0.75 vCPU, 1.5 GiB | **US$17.74** | **US$63.07** |

El mínimo corresponde a tarifa idle solo mientras Azure considere la réplica inactiva; el worker genera actividad al consultar la cola. La estimación excluye transferencia de datos, solicitudes que excedan el beneficio mensual de la suscripción, impuestos y descuentos del contrato. La tarifa real depende del uso medido por Azure.

Fuentes: [facturación de Azure Container Apps](https://learn.microsoft.com/azure/container-apps/billing), [precios de Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/) y [API oficial Retail Prices](https://prices.azure.com/api/retail/prices?%24filter=serviceName%20eq%20%27Azure%20Container%20Apps%27%20and%20armRegionName%20eq%20%27mexicocentral%27).
