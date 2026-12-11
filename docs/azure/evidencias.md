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

Añadir aquí IDs de despliegue, nombres/URLs públicos y enlaces a métricas una vez ejecutadas las pruebas. La existencia de un recurso no demuestra integración funcional.
