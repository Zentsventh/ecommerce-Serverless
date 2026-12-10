# Auditoría funcional y técnica de KIMORA

**Fecha de corte:** 9 de diciembre de 2026 (America/Lima)  
**Repositorio:** Zentsventh/ferreteria-kimora  
**Directorio auditado:** raíz del proyecto KIMORA  
**Rama:** main  
**Commit HEAD y origin/main:** 7f8f6b7f1348e7bd74ecd7d40c1f693f24ed89f4  
**Alcance:** inventario verificable del código presente, rutas registradas, permisos, migraciones, dependencias, pruebas y cambios Git. No es certificación de seguridad ni aceptación comercial.

## Resumen ejecutivo

El sistema es una aplicación Laravel 12 con tienda React/Inertia y panel administrativo integrado. En el corte se identifican **30 módulos** y **87 submódulos** según el criterio de inventario explicado en 01. De ellos, **21 módulos tienen rutas y flujos de usuario actuales**, tres son capacidades transversales (integraciones, automatización y operación), y seis corresponden a administración retirada/oculta o código y migraciones residuales. Varios módulos accesibles dependen de credenciales, configuración de base de datos o tareas de despliegue que no se verificaron en producción.

La suite local ejecutada pasó: **184 pruebas PHPUnit/Laravel con 1,623 aserciones y 15 pruebas Node**. PHPStan no encontró errores; Composer validó el manifiesto y los requisitos de plataforma; Vite compiló en una carpeta temporal. El análisis de assets del directorio público **falló**: el manifiesto local refiere 181 archivos, físicamente presentes, pero 137 referencias no están incluidas en Git. El build temporal sí tuvo 170 entradas de manifest, 181 referencias y cero archivos ausentes.

| Indicador | Resultado observado |
|---|---:|
| Módulos identificados | 30 |
| Submódulos inventariados | 87 |
| Módulos de usuario con rutas actuales | 21 |
| Integraciones/automatización/operación transversales | 3 |
| Módulos ocultos, retirados o solo residuales | 6 |
| Requerimientos funcionales auditados | 48 (36 con alias legado y 12 nuevos; 31 verificados localmente, 5 sin prueba específica, 7 parciales, 5 deshabilitados/pendientes) |
| Requerimientos no funcionales auditados | 20 (14 con alias legado y 6 nuevos; 8 verificados localmente, 5 sin medición, 4 parciales, 3 pendientes) |
| Reglas de negocio documentadas | 18 (IDs RN01–RN18 conservados) |
| Roles predefinidos del seeder | 6; roles personalizados no cuantificables sin leer la base |
| Rutas registradas | 173: 95 admin, 13 bajo /api, 18 rutas omnicanal bajo /admin/api |
| PHPUnit/Laravel | 184 aprobadas, 1,623 aserciones |
| Node frontend | 15 aprobadas |
| MySQL crítico | No ejecutado: el perfil apunta a una base persistente y sus pruebas refrescan el esquema |
| Integración real de proveedores | No se simuló ni se ejecutó transacción externa |
| Check de assets versionados | Fallido: 137 referencias no están en Git |

Los totales cuentan cada capacidad una sola vez en la matriz de módulos. “Submódulo” significa una capacidad o flujo que aparece en esa columna, separado por punto y coma; no es una unidad de tamaño ni una certificación de completitud. Los estados describen evidencia de código y pruebas locales; no implican disponibilidad en producción.

## Hallazgos principales

1. **Pago en línea:** existen sesión, autorización firmada, conciliación, idempotencia y aplicación de pagos. Las pruebas exitosas usan simulaciones HTTP. No se validó la comunicación real ni la vigencia de credenciales Niubiz; por tanto, el pago real queda sin verificar y cualquier fallo de autenticación del proveedor puede impedir completar compras.
2. **Inventario y pagos:** los tests SQLite cubren vencimiento de reservas, disponibilidad, locks, recuperación y callbacks sobre la compra persistida. Esto verifica lógica local, no concurrencia real bajo carga ni el proveedor financiero.
3. **Assets:** el build actual de public/build compila localmente, pero 137 archivos referidos no pertenecen al índice/commit Git. Un despliegue que dependa exclusivamente del repositorio puede servir un manifest sin sus archivos. Los cambios locales existentes incluyen muchos assets compilados.
4. **Feature flags y documentación anterior:** el valor predeterminado de WhatsApp es ACTIVE; Messenger e Instagram son INTEGRATION_PENDING; editor administrativo CMS es HIDDEN. El estado de base de datos puede sobreescribir dichos defaults. No se leyó la base configurada. Los documentos anteriores describen un panel de feature flags y módulos administrativos que las pruebas actuales confirman como retirados/404.
5. **Administración retirada:** rutas de CMS editor, promociones, cupones administrativos, banners, auditoría visual y feature flags devuelven 404 según pruebas; las funciones de cupones para compradores siguen en checkout. Reseñas de clientes pueden enviarse, pero no hay una ruta actual de moderación.
6. **Migraciones:** hay 162 archivos. Dos migraciones de noviembre contienen eliminación de tablas/columnas de módulos excluidos. No se consultó ni se alteró ninguna base. Verificar backups, estado aplicado y compatibilidad antes de una migración productiva.
7. **Git y archivos locales:** la rama actual coincide con origin/main. El árbol ya tenía cambios sin commit al inicio: modificaciones extensas de manuales y assets, incluyendo public/build. La auditoría no los sobrescribió ni los atribuye a un commit. Las ramas feature/kimora-restructure y deploy/kimora-mail-design no tienen base común con HEAD; no sirven como comparación histórica directa.
8. **Base de datos y disponibilidad:** las pruebas ejecutadas usaron SQLite en memoria. No se comprobó la versión ni el estado de una base real, el cron de cPanel, workers en ejecución, SLA, concurrencia o restauración real.

## Verificaciones ejecutadas

| Verificación | Resultado |
|---|---|
| composer validate --strict | Aprobado |
| composer check-platform-reqs | Aprobado; PHP 8.3.33 y extensiones requeridas disponibles |
| php artisan route:list --except-vendor --json | Aprobado; 173 rutas registradas |
| php artisan test | Aprobado; 184 pruebas, 1,623 aserciones |
| node --test tests/Frontend/*.test.js | Aprobado; 15 pruebas |
| php vendor/bin/phpstan analyse --memory-limit=1G --no-progress | Aprobado; sin errores |
| npm run build -- --outDir carpeta temporal | Aprobado; Vite 7.3.8, salida aislada |
| Manifest del build temporal | Aprobado; 170 entradas, 181 recursos, ninguno ausente |
| node scripts/check-build-assets.mjs | Fallido; 137 recursos requeridos por public/build/manifest.json no están versionados |
| phpunit.mysql.xml | No ejecutado para evitar que RefreshDatabase altere la base persistente configurada |
| npm ci | No ejecutado; node_modules ya estaba instalado y npm ci lo elimina/reinstala |
| Migraciones contra base local/producción | No ejecutadas; no se modificó ninguna base |

## Entregables

- [01 Módulos y submódulos](01_MODULOS_Y_SUBMODULOS.md)
- [02 Requerimientos funcionales](02_REQUERIMIENTOS_FUNCIONALES.md)
- [03 Requerimientos no funcionales](03_REQUERIMIENTOS_NO_FUNCIONALES.md)
- [04 Matriz de trazabilidad](04_MATRIZ_DE_TRAZABILIDAD.md)
- [05 Actores, roles y permisos](05_ACTORES_ROLES_PERMISOS.md)
- [06 Reglas de negocio](06_REGLAS_DE_NEGOCIO.md)
- [07 Historial de cambios](07_HISTORIAL_DE_CAMBIOS.md)
- [08 Arquitectura y especificaciones](08_ARQUITECTURA_Y_ESPECIFICACIONES.md)
- [09 Validación y brechas](09_VALIDACION_Y_BRECHAS.md)

## Límites de la auditoría

La auditoría no consultó la base configurada por .env, no inspeccionó valores secretos, no ejecutó migraciones, no hizo compras ni reembolsos, no llamó a proveedores externos y no validó despliegue remoto. Las pruebas no MySQL fueron ejecutadas con la configuración SQLite en memoria declarada en phpunit.xml. La revisión de datos, permisos efectivos y feature flags vigentes en una instancia concreta requiere una consulta de solo lectura autorizada y aislada.

Las cifras de disponibilidad, rendimiento, usuarios concurrentes, recuperación y seguridad operacional no se inventaron: donde no existe medición, se consigna “No medido”.

