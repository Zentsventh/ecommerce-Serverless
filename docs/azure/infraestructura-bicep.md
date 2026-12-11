# Infraestructura Bicep

`infra/main.bicep` y `infra/resources.bicep` representan la infraestructura base ya desplegada. La ampliación se separó en `infra/academic.bicep` y `infra/academic-services.bicep` para revisar el costo sin que un `azd provision` normal cree Functions/APIM. `infra/event-grid.bicep` declara la suscripción después de publicar Functions. Todos usan nombres deterministas para redeploy idempotente.

Validar localmente con `bicep build infra/academic.bicep` y `bicep build infra/event-grid.bicep`. Con sesión Azure, ejecutar `az deployment group validate` y `az deployment group what-if` con parámetros reales y revisar la lista de cambios. La compilación Bicep no prueba cuotas, disponibilidad ni permisos de la suscripción. No aplicar un cambio que muestre eliminación de recursos existentes.
