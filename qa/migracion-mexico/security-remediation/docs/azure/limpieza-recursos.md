# Limpieza tras 14 días

No ejecutar eliminación sin aprobación expresa. Exportar primero evidencias, respaldo MySQL, objetos Blob necesarios y `APP_KEY` guardado fuera de Azure. Registrar el inventario con `scripts/azure/verify-infrastructure.sh`.

Si únicamente se retira la ampliación académica, eliminar primero la suscripción de Event Grid, después APIM y Function App/plan/Application Insights/contenedor de despliegue. Revisar dependencias e impacto con `az deployment group what-if` o `az resource delete --ids ...` para cada recurso explícito. Conservar `media`, `private`, MySQL, ACR, Key Vault y la tienda si aún se usan.

Eliminar el grupo `rg-production` solo cuando el propietario confirme que ninguna tienda, dato, respaldo o secreto requiere conservación. Comprobar después Cost Management y recursos eliminados pendientes de purga. Nunca ejecutar `az group delete` como parte automática del workflow.
