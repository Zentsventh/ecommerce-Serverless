# Evidencias y estado

Fecha de revisión: 2026-12-11. No incluir secretos ni datos reales de clientes.

| Prueba | Resultado conocido | Evidencia |
|---|---|---|
| Despliegue base Container Apps | Correcto en ejecución anterior | [GitHub Actions 48538016380](https://github.com/Zentsventh/ecommerce-Serverless/actions/runs/48538016380) |
| Infraestructura base y migración Blob | Documentada en ejecución anterior; requiere nueva comprobación extremo a extremo | [Guía base](../azure-deployment.md) |
| Bicep académico y Event Grid | Compila localmente; no validado con Azure CLI | Salida local de `bicep build` |
| Unit tests Functions | 3/3 pasan localmente | `python -m unittest discover -s functions/tests -v` |
| Tests API Laravel | 2/2 pasan, 13 aserciones | `php artisan test --filter=PublicCatalogApiTest` |
| Nuevas rutas en Azure | Pendiente; URL actual devolvió 404 antes del despliegue | `GET /api/v1/health` |
| Functions + Event Grid reales | Pendiente | Sin ejecución de Azure |
| APIM, clave y 429 reales | Pendiente | Sin gateway creado |
| Escalamiento 0→N→0 | Pendiente | Sin series de réplicas ni k6 |

## Comprobaciones de la suscripción actual

La suscripción `Azure for Students` está habilitada. `az functionapp list-flexconsumption-locations` incluyó `eastus2` y `az functionapp list-flexconsumption-runtimes --location eastus2 --runtime python` incluyó Python 3.11/FC1. El proveedor `Microsoft.ApiManagement` enumera East US 2 y `az apim list --resource-group rg-production` no encontró instancia actual. `az storage container list --auth-mode login` devolvió `media` con acceso público a blobs y `private` sin acceso público. `az containerapp show` devolvió web con mínimo 0, máximo 3 y umbral 20 actualmente desplegado.

`az deployment group validate` para `infra/academic.bicep` devolvió `Succeeded`. `az deployment group what-if` mostró **15 creaciones, 19 recursos existentes ignorados y 0 eliminaciones**. La validación no comprueba que las APIs o la función procesen datos reales. Las dos ejecuciones de CI de la rama terminaron en éxito: [48732116393](https://github.com/Zentsventh/ecommerce-Serverless/actions/runs/48732116393) y [48732155283](https://github.com/Zentsventh/ecommerce-Serverless/actions/runs/48732155283). El [PR #1](https://github.com/Zentsventh/ecommerce-Serverless/pull/1) sigue como borrador.

El dominio actual `https://web-f2x63scvgkwrq.agreeableriver-89b4784c.eastus2.azurecontainerapps.io` respondió HTTP 200 en `/up` y `/` el 2026-12-11; tardó más de 20 segundos en la primera solicitud, coherente con un posible arranque en frío. No se ha medido aún una distribución de tiempos ni confirmado que ese retraso se deba exclusivamente al escalado a cero.

Añadir aquí IDs de despliegue, nombres/URLs públicos y enlaces a métricas una vez ejecutadas las pruebas. La existencia de un recurso no demuestra integración funcional.
