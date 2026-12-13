# 08. Arquitectura y especificaciones técnicas

## Arquitectura

KIMORA es una aplicación web monolítica Laravel. Las rutas web y algunos endpoints API entregan páginas React a través de Inertia. No se encontró arquitectura de microservicios ni API REST pública general.

| Capa | Tecnología/patrón | Evidencia |
|---|---|---|
| Backend | PHP 8.3, Laravel 12, controladores HTTP, servicios de negocio | composer.json, app/Http/Controllers, app/Services. |
| Presentación servidor | Inertia Laravel, Blade para plantillas de PDF/correo | routes/web.php, resources/views, ManualPdfService. |
| Frontend | React 19, JSX, Inertia React 3, Vite 7, Tailwind 4 | resources/js, package.json, vite.config.js. |
| Datos | Eloquent/query builder, migraciones Laravel | database/migrations, app/Models. Base live no inspeccionada. |
| Segundo plano | Laravel Jobs, colas y scheduler | app/Jobs, app/Console/Commands, routes/console.php. |
| Tiempo real | Laravel Reverb/broadcasting | config/broadcasting.php y dependencias; no se inició servidor live. |
| PDF/exportación | DomPDF y servicios de exportación | ManualPdfService, vistas PDF, DashboardController/ExportOrderService. |
| Recursos | Imágenes, variantes optimizadas y Vite manifest | OptimizedImageService; check de assets de Git falla por 137 recursos. |
| Despliegue | GitHub Actions y cPanel | .github/workflows/checks.yml, .cpanel.yml; no se ejecutó deploy remoto. |

## Versiones verificables

| Componente | Versión |
|---|---|
| PHP runtime local | 8.3.33 |
| Composer local | 2.10.3 |
| Laravel Framework | 12.69.3 instalado/lock |
| Inertia Laravel | 3.5.1 instalado/lock |
| React | 19.2.6 |
| @inertiajs/react | 3.1.1 |
| Vite | 7.3.8 |
| Tailwind CSS | 4.3.0 |
| PHPUnit | 11.5.57 |
| PHPStan | 2.2.17 |
| Node.js / npm local | 24.19.0 / 11.17.0 |
| MySQL | CI declara imagen mysql:8.4; versión local/producción no verificada |
| SQLite | Disponible y usada por suite en memoria |

Las versiones de runtime local no implican las versiones instaladas en producción.

## Comunicación de componentes

1. El navegador solicita ruta Laravel web; middleware autentica/limita; controlador coordina servicios y modelos; respuesta vuelve como Inertia, JSON o Blade.
2. El frontend maneja interacción, pero servidor recalcula precio, descuentos, disponibilidad, envío y pago.
3. Endpoints API son puntuales: documento, logs de cliente, categorías, búsqueda y checkout; no existe API pública de catálogo autenticada/versionada general.
4. Niubiz: backend obtiene sesión; callback firmado autoriza y reconcilia contra importe/compra persistidos. Tests HTTP están simulados.
5. Omnicanal: mensajes web/WhatsApp pasan por conversaciones persistidas; WhatsApp requiere firma; Messenger/Instagram pendientes.
6. IA: ProviderChain puede usar Gemini/Groq y herramientas; evaluación de respuestas reales no ejecutada.
7. Jobs/colas: confirmación/outbox, chatbot, webhook y limpieza; scheduler/trabajadores externos deben estar activos.

## Entidades de datos principales en migraciones

- Seguridad: usuario, rol, permiso, rol_permiso.
- Catálogo: producto, variante, categoría, marca, imágenes, especificaciones e historial de precio.
- Comercio: carrito/carrito_item, pedido/pedido_item, pago, transacciones, payment_reconciliations, cupones, promociones y puntos.
- Inventario/POS: almacenes/stocks, reservas_stock, inventario_movimientos, venta_pos/detalle y caja.
- Cuenta: direcciones, tarjetas heredadas, listas de deseo, reseñas y notas.
- Atención: contactos, conversaciones, mensajes, canales, colas y respuestas guardadas.
- Operación: notificaciones, logs/eventos, tareas de tienda, outbox, feature_flags, backups/integridad.
- Módulos no activos conservan algunas migraciones históricas CRM/ERP/RMA/equipo; una migración no prueba una ruta funcional ni una tabla actualmente aplicada.

No se inspeccionaron tablas de una base real ni se reportan cardinalidades.

## Autenticación y seguridad de aplicaciones

- Guard web para tienda y guard admin para personal.
- Admin requiere cuenta activa y rol distinto de cliente.
- Permisos backend mediante CheckPermission; solo admin mediante EnsureAdministrator.
- CSRF web y rate limits; excepciones de CSRF están acotadas a callback de pago, documento, webhook y chatbot con controles propios.
- Callbacks y enlaces de pedido firmados temporalmente.
- Validación de propiedad sobre perfiles, pedidos, direcciones y conversaciones.
- Pruebas locales aprobadas: StaffRoleAuthorizationTest, StorefrontIntegrityTest, ManualLibraryTest, WhatsAppInboxWebhookTest, CommerceLogicTest.
- No se hizo pentest, revisión legal de privacidad, escaneo CVE, ni prueba contra infraestructura remota.

## Integraciones

| Sistema | Uso | Estado |
|---|---|---|
| Niubiz | Sesión, pago, callbacks/reconciliación | Código y fakes probados; live no comprobado. |
| WhatsApp Cloud API | Webhook/mensajes/media en bandeja | Default ACTIVE, firma probada localmente; Meta live no validado. |
| Facebook Messenger | Adaptador de salida/configuración | INTEGRATION_PENDING; sin webhook actual. |
| Instagram Direct | Adaptador de salida/configuración | INTEGRATION_PENDING. |
| Gemini y Groq | Chat/embedding/fallback IA | Casos simulados pasan; disponibilidad/calidad no medidas. |
| Google OAuth | Login social | Ruta y config presentes; no se hizo login live. |
| Google Maps | Mapa/lugar en frontend | Paquete/config presentes; API real no probada. |
| API Perú/APIsNet | DNI/RUC | Pruebas de proveedor simulado pasan; conexión live no validada. |
| Nominatim/OpenStreetMap | Geocodificación de navegador | Requests y mapeo local probados; servicio externo/cuota no evaluados. |

Configuración OpenWA y servicio legado también aparecen en código, pero no se confirmó uso desde rutas actuales; no se cuenta como integración activa.

## CI, cPanel y assets

- GitHub Actions usa PHP 8.3, SQLite en memoria para aplicación y MySQL 8.4 efímero para pruebas estrictas.
- Ambos trabajos mantienen BROADCAST_CONNECTION=log.
- CI ejecuta asset check, composer, npm ci, tests frontend, Vite, tests Laravel y PHPStan; job MySQL llama phpunit.mysql.xml.
- cPanel usa PHP EA-PHP 8.3 y requiere assets/imágenes versionadas en HEAD antes de copiar código.
- npm run build temporal aprobó, pero scripts/check-build-assets.mjs encontró 137 referencias de public/build no versionadas. Esto impide afirmar que el artefacto desplegado desde HEAD esté completo.
- composer validate --strict y check-platform-reqs aprobaron.
- No se ejecutó npm ci para no reemplazar node_modules ya instalado; la compilación utilizó las dependencias instaladas.
