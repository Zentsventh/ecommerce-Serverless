# 07. Historial de cambios

## Referencia Git

- Rama actual: main.
- HEAD: 7f8f6b7f1348e7bd74ecd7d40c1f693f24ed89f4, 2026-12-09 16:27:20 -05:00.
- origin/main apunta al mismo commit; no hay commits pendientes de sincronización entre esas referencias.
- feature/kimora-restructure y deploy/kimora-mail-design tienen HEADs d939ad84 y 90097686. No comparten merge-base con la referencia main actual; por ello no se usa un diff entre esas ramas para afirmar cambios funcionales previos.
- La auditoría se realizó sobre un worktree con cambios existentes; los archivos locales no son atribuibles automáticamente a los commits indicados.

## Commits recientes observados

| Commit | Fecha | Mensaje/resumen | Elementos verificables | Impacto de auditoría |
|---|---|---|---|---|
| 7f8f6b7f | 2026-12-09 | fix: corregir inventario, Niubiz, conciliación y pruebas CI | Diff directo: checks.yml, AppServiceProvider, phpunit.xml, phpunit.mysql.xml, CommerceLogicTest.php | Ajustes de configuración de pruebas y comportamiento HTTP/TLS; no añadió módulo nuevo. Tests actuales de comercio pasan. |
| 2830e90d | 2026-12-09 | fix: corregir configuración de GitHub Actions y Reverb | Commit anterior según log de main | Cambios recientes en pipeline/broadcasting; verificaciones CI actuales en 09. |
| 34b17cb7 | 2026-12-09 | Actualización general del sistema Kimora | Commit anterior según log de main | Actualización amplia del producto; no se declara un inventario archivo por archivo como requerimiento sin comparación temática. |
| 7236fc1a | 2026-12-03 | Remove technical PDF labels from manual interface | Commit en historial main | Cambio previo de interfaz manual/PDF. |
| 8842a686 | 2026-12-03 | Fix case-sensitive dashboard CSS path in production | Commit en historial main | Corrección de ruta sensible a mayúsculas. |
| 2c8d9686 | 2026-12-03 | Add role-aware manuals and tighten staff permissions | Commit en historial main | Manuales por rol y permisos de personal. La suite ManualLibraryTest valida el alcance actual. |

Para obtener la fecha exacta o el diff íntegro de cualquier commit: git show --stat <commit> y git show <commit>. El historial no es una especificación formal del producto.

## Cambios locales existentes al inicio del trabajo

La inspección inicial mostró cambios sin commit, incluidos controladores/servicios/UI/CSS/tests de manuales, recursos e imágenes de manuales, package.json/package-lock.json y una gran cantidad de archivos en public/build. El conteo de estado observado durante esta revisión fue 598 entradas de status: 384 modificadas/eliminadas/renombradas y 214 sin seguimiento; la mayoría de artefactos de build. Se incluyen eliminaciones de imágenes manuales antiguas y recursos nuevos.

Estos cambios se consideran del worktree compartido y no se sobrescribieron. La modificación local del módulo de manuales queda clasificada como MOD-021 modificado; ManualLibraryTest pasó. Los nuevos informes de esta auditoría se agregan bajo docs/auditoria-actualizada/ y no cambian código ni borran documentación previa.

## Comparación contra documentación anterior

El material docs/kimora fue escrito durante una auditoría inicial de 2026-11-27. Conserva 36 RF, 14 RNF y 18 RN; esta auditoría conserva esos identificadores cuando el alcance coincide y añade 12 RF y 6 RNF. El archivo antiguo da muchos estados “Requiere adaptación/Pendiente de prueba” y contiene una matriz inicial, no la configuración vigente.

Divergencias confirmadas contra el código/pruebas actuales:

| Elemento | Documentación anterior | Estado actual comprobado | Tipo/impacto | Evidencia |
|---|---|---|---|---|
| WhatsApp | INTEGRATION_PENDING | config default ACTIVE; webhook autenticado probado con fakes; conexión real no validada | Estado configurado modificado, no aceptación de proveedor | config/feature_flags.php; WhatsAppInboxWebhookTest |
| /admin/feature-flags | Documentación dice pantalla/API de administración | Rutas actuales no la incluyen; PanelModulesTest espera 404 | Retirado; documentación anterior obsoleta | routes/web.php; PanelModulesTest |
| CRM/campañas/CMS editor | Documentación lista módulos conservados en HIDDEN y recomienda activación en panel | Varias rutas de esos módulos están retiradas; funciones administrativas responden 404 | Rutas/módulos retirados; conservar tablas no los hace accesibles | PanelModulesTest, MarketingRoutesTest, PanelAuditRemediationTest |
| Estado de prueba | Documentación reporta T01–T28 pendientes y 52 migraciones pendientes | Suite SQLite actual ejecutó 184 tests; no se leyó el contador de migraciones de una DB persistente | Evidencia actualizada solo para pruebas corridas; estado live desconocido | Resultado de php artisan test; no se ejecutó migrate:status |
| DB local 10.4 / objetivo 8.4 | Documentación antigua afirma MariaDB 10.4 local y MySQL 8.4 objetivo | Versión real de DB actual no consultada | No se puede afirmar que siga vigente | No se conectó a la base |

## Módulos nuevos, modificados, eliminados y ocultos

- **Nuevos en el último commit:** ninguno identificado por rutas/menú.
- **Modificados en commit reciente:** configuración de CI, entorno de broadcasting/HTTP y tests; el título refiere inventario, Niubiz y conciliación.
- **Modificados en el worktree:** Manuales y assets/código relacionados; cambio no comprometido al inicio.
- **Retirados como interfaces administrativas:** páginas/rutas de feature flags, marketing/cupones/banners/promociones, CRM y CMS editor comprobadas por tests de 404.
- **Eliminados de la referencia actual:** no se interpreta un componente ausente de main como eliminación histórica salvo que el diff tenga base comparable. Las ramas laterales no tienen merge-base con HEAD.
- **Cambios de base de datos:** 162 migraciones actuales; varias incorporan/deshacen módulos; no se ejecutaron. No hay estado live de migración en esta auditoría.
