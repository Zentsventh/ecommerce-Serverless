# Pruebas de rendimiento

Instalar k6. Ejecutar desde un equipo autorizado, con `TARGET_URL` apuntando al dominio HTTPS directo de Container Apps:

```bash
TARGET_URL=https://<web>.azurecontainerapps.io K6_VUS=5 k6 run scripts/azure/load-demo.js --summary-export evidencias-5.json
TARGET_URL=https://<web>.azurecontainerapps.io K6_VUS=10 k6 run scripts/azure/load-demo.js --summary-export evidencias-10.json
TARGET_URL=https://<web>.azurecontainerapps.io K6_VUS=20 k6 run scripts/azure/load-demo.js --summary-export evidencias-20.json
```

Ejecutar 50 VU solo si las anteriores son estables. El script exige HTTPS, limita los VU a 5/10/20/50 y falla si hay más de 5 % de errores o p95 supera 5 s. Guardar tiempo de respuesta, solicitudes por segundo, p95, CPU, memoria, réplicas activas, tiempo hasta primera respuesta desde cero y tiempo de reducción. Obtener series de tiempo con Azure Monitor; no inferir escalamiento únicamente del resumen de k6. Los archivos de evidencia pueden contener URLs y datos operativos; revisar antes de compartir.
