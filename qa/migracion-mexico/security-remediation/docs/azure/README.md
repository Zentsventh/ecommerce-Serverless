# KIMORA: demostración serverless de 14 días

Esta ampliación usa el repositorio `Zentsventh/ecommerce-Serverless`. La tienda existente de Laravel/Inertia sigue en Azure Container Apps. [La guía de despliegue base](../azure-deployment.md) explica MySQL, Docker, `azd`, secretos y recuperación.

## Estado verificable

La [ejecución de GitHub Actions 48538016380](https://github.com/Zentsventh/ecommerce-Serverless/actions/runs/48538016380) concluyó correctamente para la infraestructura base. El código de Functions, Event Grid y API Management de esta ampliación está preparado localmente; **no se ha desplegado ni verificado en Azure**. La región y el runtime Flex, los contenedores Blob y el análisis `what-if` ya se comprobaron con Azure CLI; cuota específica y costo real de la oferta educativa aún requieren revisión. El archivo [evidencias.md](evidencias.md) distingue resultados reales y pendientes.

## Secuencia de despliegue

1. Ejecutar `az login`, `az account show`, `az functionapp list-flexconsumption-locations` y revisar que `eastus2` permita Python 3.11 Flex Consumption. Confirmar la oferta educativa, cuota de API Management Consumption y gasto actual.
2. Ejecutar `az deployment group what-if --resource-group rg-production --template-file infra/academic.bicep --parameters publisherEmail=<CORREO_REAL> allowedOrigin=<URL_WEB_HTTPS>`. Revisar que no se recreen ni eliminen los recursos base.
3. Obtener autorización de gasto del propietario. El workflow manual de GitHub debe estar protegido por el Environment `production` y OIDC.
4. Desplegar `infra/academic.bicep`, publicar `functions/` con Core Tools y, después de obtener la clave interna `blobs_extension` sin imprimirla, desplegar `infra/event-grid.bicep`.
5. Ejecutar las pruebas de [pruebas-funcionales.md](pruebas-funcionales.md) y [pruebas-rendimiento.md](pruebas-rendimiento.md). Guardar resultados reales en [evidencias.md](evidencias.md).
6. Al acabar, seguir [limpieza-recursos.md](limpieza-recursos.md). No borrar datos ni recursos base automáticamente.

La colección [Postman](../../postman/kimora-api.postman_collection.json) y la especificación [OpenAPI](../../openapi/kimora-v1.yaml) describen la API de lectura. La clave de APIM se obtiene de Azure y nunca se incorpora a Git ni a la aplicación web.
