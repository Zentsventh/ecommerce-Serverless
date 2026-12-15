# Despliegue y reversión

El despliegue registra el nombre de la revisión que recibía el 100% del tráfico, la configuración web sin valores secretos y la configuración de los jobs scheduler/migrate como artefacto temporal de GitHub Actions. La revisión nueva se etiqueta y valida por su FQDN antes de mover tráfico. Si fallan `/up`, la página pública, WSS o el dominio tras el cambio, el workflow devuelve el tráfico a la revisión anterior.

Reversión manual de tráfico:

```bash
az containerapp ingress traffic set \
  --name web-kimora-mexico \
  --resource-group rg-production \
  --revision-weight '<REVISION_ANTERIOR>=100'
```

La revisión anterior conserva la imagen y las variables previas. Para revertir también la configuración de los jobs se restauran `scheduler-before.json` y `migrate-before.json` del artefacto de ese workflow. No se eliminan recursos ni se revierte información de la base de datos.

La reversión no repara las causas de configuración que ya existían antes de este despliegue; devuelve el tráfico a la versión web anterior.
