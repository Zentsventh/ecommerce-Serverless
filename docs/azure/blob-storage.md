# Azure Blob Storage

La cuenta existente `st...` tiene `media` con acceso de lectura pública por Blob y `private` sin acceso público. El adaptador Laravel usa la clave de cuenta custodiada en Key Vault; Functions usa la identidad administrada. `OptimizedImageService` valida tipo real, dimensiones y 5 MB, conserva originales en `private/image-originals/` y publica versiones de Laravel en `media/productos/`. La nueva función publica en `media/serverless/productos/`.

Para migrar archivos existentes, utilizar `php artisan cloud:migrate-local-to-azure` conforme a [la guía base](../azure-deployment.md). Verificar SHA-256, conteos y URLs antes de cambiar referencias. Conservar los originales locales hasta terminar la verificación. La migración base documentó cuatro archivos públicos y siete privados; nuevas imágenes deben probarse con carga, actualización, borrado y reemplazo de réplica. Una consulta anónima a un Blob de `private` debe devolver 403/404.
