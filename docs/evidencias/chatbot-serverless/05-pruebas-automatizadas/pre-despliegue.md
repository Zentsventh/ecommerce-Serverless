# Pruebas previas al despliegue

## Código y frontend

- `php artisan test`: 206 pruebas aprobadas, 1,798 aserciones.
- Pruebas críticas de catálogo y WhatsApp: 34 pruebas aprobadas, 208 aserciones.
- `php vendor/bin/phpstan analyse --memory-limit=1G --no-progress`: sin errores.
- `node --test tests/Frontend/*.test.js`: 15 pruebas aprobadas.
- Verificación de manifiesto: 181 referencias de Vite válidas.
- Verificación de imágenes locales: 2,190 archivos válidos.
- `npm run build -- --outDir <directorio temporal>`: compilación de producción correcta sin sobrescribir `public/build` local.

## Infraestructura y contenedor

- `az bicep build` compila `infra/production-conversation-services.bicep`.
- El YAML de GitHub Actions parsea; sus 18 bloques `run` pasan `bash -n`.
- La reconstrucción final de Docker generó una imagen de 1,320,886,231 bytes (1.23 GiB). Artisan, `mysql` y `mysqldump` arrancan en el runtime.
- Se comprobó que `.env` y `.env.production` no están en el contenedor.

Ninguna prueba ejecutó compras, cobros ni migraciones de producción.
