# 09. Validación y brechas

## Verificaciones no destructivas

| Verificación | Resultado observado | Alcance |
|---|---|---|
| composer validate --strict | Aprobado | composer.json válido en el entorno local. |
| composer check-platform-reqs | Aprobado | PHP 8.3.33 y requisitos instalados disponibles. |
| php artisan route:list --except-vendor --json | Aprobado | 173 rutas registradas: 95 con prefijo admin, 13 bajo api y 18 rutas omnicanal bajo admin/api. |
| php artisan test | Aprobado | 184 tests, 1,623 assertions; configuración phpunit.xml fuerza SQLite :memory:. |
| node --test tests/Frontend/*.test.js | Aprobado | 15 tests frontend aprobados. |
| php vendor/bin/phpstan analyse --memory-limit=1G --no-progress | Aprobado | PHPStan 2.2.17 informó “No errors”. |
| npm run build en outDir temporal | Aprobado | Vite 7.3.8 transformó 3,624 módulos y terminó con salida temporal; no reemplazó public/build. |
| Manifest temporal | Aprobado | 170 entradas, 181 archivos referidos, cero ausentes. |
| node scripts/check-build-assets.mjs | Fallido | 137 rutas del manifest público no están en git ls-files. Todos los recursos referidos estaban presentes localmente. |
| Pruebas MySQL con phpunit.mysql.xml | No ejecutadas | Config apunta a una base de nombre persistente y suite incluye RefreshDatabase; correrla podría borrar/recrear esquema compartido. CI usa contenedor mysql:8.4 efímero. |
| npm ci | No ejecutado | node_modules ya instalado; npm ci borra y reinstala ese directorio. El build/test usó los paquetes instalados. |
| migrate:status / migrate / rollback / migrate:fresh | No ejecutado | No se conectó a una base local/producción para preservar datos. |
| Niubiz, Meta, Google, IA, APIs DNI/RUC | No llamados | No se ejecutaron transacciones ni solicitudes externas reales. |
| Interfaz/flujo manual en navegador y cPanel | No verificado | No se inició servidor ni se desplegó. |

## Detalle de cobertura automatizada observada

La suite Laravel pasó las pruebas de comercio, integridad, roles, pedidos, inventario, manuales, omnicanal, imágenes, errores y módulos retirados. En particular, los nombres ejecutados incluyeron:
- CommerceLogicTest: disponibilidad/reservas, callback con compra persistida, recuperación, precio de carrito, conciliación.
- DatabaseHardeningTest: stock disponible, reservas, locks/idempotencia, diario, filtros/Kardex.
- StorefrontIntegrityTest y StorefrontOperationsTest: firma de callbacks, no inventar pedido pagado, permisos de propiedad, delivery, puntos, notificaciones y devoluciones.
- WhatsAppInboxWebhookTest: callback Meta simulado con firma válida/inválida.
- StaffRoleAuthorizationTest, PanelModulesTest y ManualLibraryTest: límites de autorización y guías.
- MarketingRoutesTest y PanelAuditRemediationTest: rutas administrativas antiguas responden 404.

Los tests con fakes no comprueban autenticación ni disponibilidad live de proveedores. Las pruebas locales de SQLite no equivalen a MySQL 8.4.

## Hallazgos y brechas priorizadas

| Prioridad | Brecha/riesgo | Evidencia | Impacto | Siguiente validación segura |
|---|---|---|---|---|
| Alta | Assets frontend no están completos en el índice Git: 137 de 181 referencias del manifest quedan fuera de git ls-files. | scripts/check-build-assets.mjs falla; build local genera recursos temporalmente con cero faltantes. | Deploy desde HEAD puede dejar recursos referidos sin empaquetar. | Regenerar artefactos en pipeline/control de versión según política del repo y volver a ejecutar ambos asset checks antes de publicación. No alterar los cambios locales sin revisión. |
| Alta | No se validó autenticación/operación real de Niubiz. | Tests usan fakes; contexto previo mostró checkout no disponible, no replicado en esta auditoría. | No se puede afirmar que clientes puedan pagar. | Prueba controlada en sandbox oficial con credenciales autorizadas, sin captura real; verificar endpoint/autenticación y respuesta de sesión. |
| Alta | Estado de migraciones y versión DB desplegada son desconocidos; hay migraciones con drops. | 162 migraciones; drop_excluded_modules y finalize clean schema contienen eliminaciones. | Aplicar una migración no revisada podría eliminar datos o romper tablas. | Consultar estado aplicado en solo lectura; ensayar actualización/restauración en clon descartable antes de aprobar despliegue. |
| Alta | Banderas vigentes de DB y permisos actuales no fueron consultados. | FeatureFlags puede superponer filas DB sobre config; las asignaciones rol_permiso son datos. | Visibilidad/acceso en una instancia puede diferir del default/código. | Consulta de solo lectura y redacción de datos sensibles sobre instancia autorizada. |
| Media | Cron, workers, backups y restauración en cPanel no verificados. | Scheduler/workers aparecen declarados, pero no se ejecutó infraestructura. | Mensajes/tareas podrían quedarse pendientes; RPO/RTO no conocidos. | Revisar cron/worker del host, logs de ejecución y restauración en ambiente aislado. |
| Media | Varias interfaces antiguas están retiradas; permisos/configuración heredados pueden confundir al personal. | Pruebas esperan 404 para CMS admin, campañas/cupones, CRM y feature-flags. | Manuales anteriores pueden instruir pasos inexistentes. | Mantener documentación por rol sincronizada con rutas activas y capturas actuales. |
| Media | Reseñas tienen envío, pero no se identificó cola de moderación administrativa. | POST de cliente existe; tests validan elegibilidad; módulo de reviews admin es 404. | No debe prometerse moderación desde panel. | Decidir política de publicación y, si se requiere moderación, aprobar requerimiento separado. |
| Media | Alta de tarjeta no implementa tokenización. | ProfileController@storeTarjeta informa indisponibilidad aunque exista ruta. | La UI/manual no debe asegurar tarjetas guardadas. | Mantener explícito el estado no disponible o definir integración tokenizada con proveedor y alcance PCI. |
| Media | Acceso del chatbot a pedido necesita revisar autorización de OrderStatusTool. | Tool existe; no se ejecutó prueba específica de aislamiento de pedidos por identidad. | Riesgo de exposición de información si el control no exige propiedad. | Verificar pedido ajeno antes de habilitar consulta de pedidos desde bot. |
| Baja | Accesibilidad, rendimiento, disponibilidad, carga y calidad IA no están medidos. | No hay resultados de pruebas WCAG, load, SLO o evaluación de corpus. | No se pueden afirmar niveles ISO, tiempo o capacidad. | Acordar objetivos y ejecutar mediciones separadas en datos/infraestructura representativos. |
| Baja | Messenger/Instagram y panel de CMS/CRM permanecen pendientes/retirados. | Feature flags y pruebas de rutas. | Documentación que los presenta como operativos sería engañosa. | Activar solo tras rutas, permisos, credenciales y pruebas completas. |

## Migraciones

Hay 162 archivos de migración en el repositorio. La suite Laravel usó la configuración SQLite de pruebas y pasó, lo que valida los esquemas y consultas que ejercitó bajo SQLite. No se utilizó migrate:status en la base configurada por .env y no se afirmó qué migraciones están aplicadas en esa base.

No ejecutar ciegamente migraciones históricas en producción: 2026_11_29_000000_drop_excluded_modules.php y 2026_11_29_030000_finalize_kimora_clean_schema_and_bootstrap.php contienen operaciones de eliminación. Confirmar historial, respaldo, datos y rollback en clon aislado antes de cualquier cambio productivo. Esta recomendación es una brecha de verificación, no una acción realizada.

## Resumen de calidad cuantitativa

- Módulos: 30; submódulos: 87 (criterio 01).
- Módulos de usuario con rutas actuales: 21; capacidades transversales: 3; ocultos/retirados/residuales: 6.
- RF: 48; se conservan alias de 36 RF históricos y se añaden 12. Estados: 31 verificados localmente (incluye fakes), 5 implementados sin prueba específica, 7 parciales y 5 deshabilitados/pendientes.
- RNF: 20; se conservan alias de 14 RNF históricos y se añaden 6. Estados: 8 verificados localmente, 5 implementados sin medición suficiente, 4 parciales y 3 pendientes.
- Conteo combinado RF+RNF: 39 verificados localmente, 10 implementados sin verificación/medición, 11 parciales y 8 pendientes/retirados. No incluye las 18 reglas RN.
- RN: 18; se conservan los 18 IDs históricos con evidencia revisada.
- Roles base: 6 definidos por seeder; actores humanos incluyen visitante y cliente; roles personalizados/usuarios no se contaron.
- Rutas: 173 totales en route:list; 95 admin, 13 /api y 18 bajo /admin/api omnicanal.
- Integraciones externas identificadas por adapter/config: 10 (Niubiz, WhatsApp, Messenger, Instagram, Gemini, Groq, Google OAuth, Google Maps, APIs de documentos API Perú/APIsNet y Nominatim).
- Tests aprobados: 199 (184 Laravel + 15 Node); MySQL suite no ejecutada.
- PHPStan: aprobado, sin errores.
- Composer validate/platform: ambos aprobados.
- Vite build temporal: aprobado; manifest temporal consistente.
- Asset check de public/build: falló con 137 referencias no versionadas.

No se calcula porcentaje global de “completitud”: estados y prioridades mezclan funciones, integraciones y límites operativos, y no hay pesos aprobados por negocio. “Verificado” significa prueba automatizada local del comportamiento concreto indicado, no disponibilidad de producción.

