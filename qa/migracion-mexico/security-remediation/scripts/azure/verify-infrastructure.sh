#!/usr/bin/env bash
set -euo pipefail

group="${AZURE_RESOURCE_GROUP:-rg-production}"
az account show --query '{subscription:id,tenant:tenantId}' --output json
az resource list --resource-group "$group" \
  --query '[].{name:name,type:type,location:location}' --output table
az containerapp list --resource-group "$group" \
  --query '[].{name:name,min:properties.template.scale.minReplicas,max:properties.template.scale.maxReplicas,fqdn:properties.configuration.ingress.fqdn}' --output table
az functionapp list --resource-group "$group" \
  --query '[].{name:name,state:state,kind:kind}' --output table
az apim list --resource-group "$group" \
  --query '[].{name:name,sku:sku.name,gateway:gatewayUrl}' --output table
az eventgrid system-topic list --resource-group "$group" \
  --query '[].{name:name,source:source}' --output table
