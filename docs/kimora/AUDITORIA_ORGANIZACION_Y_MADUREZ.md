# Auditoría de organización y madurez técnica

**Fecha:** 13 de diciembre de 2026  
**Alcance:** revisión estática del repositorio local.  
**Propósito:** valorar el proyecto como ejercicio educativo que busca parecerse a un sistema real, sin exigir preparación para producción al 100 %.

## Dictamen

La aplicación tiene una base educativa sólida y varios elementos que reflejan prácticas reales: Laravel organizado por capas, dependencias bloqueadas, pruebas separadas por tipo, análisis estático y CI con SQLite y MySQL 8.4. La estructura principal de Laravel es reconocible y razonable.

**La organización general es aceptable, pero el repositorio necesita separar mejor la aplicación, su documentación vigente y los expedientes de experimentación cloud.** La puntuación orientativa es **7/10 para un proyecto educativo avanzado**. No es una certificación de seguridad, disponibilidad ni preparación de producción.

## Hallazgos

### 1. Base de aplicación — bien encaminada

- `app/` separa servicios, modelos, políticas, trabajos y controladores; `routes/`, `database/`, `resources/` y `tests/` mantienen límites familiares para Laravel.
- `composer.lock` y `package-lock.json` fijan las versiones resueltas.
- `phpunit.xml` configura pruebas aisladas con SQLite en memoria. `phpunit.mysql.xml` reserva un conjunto específico para MySQL.
- `tests/` tiene suites Unit, Feature, Frontend y MySQL, además de una carpeta Deployment.

**Mejora sugerida:** `routes/web.php` concentra alrededor de 23 KB de definiciones. Cuando sea pedagógicamente útil, separar rutas por dominio (por ejemplo, administración, catálogo y checkout) y cargarlas desde el proveedor de rutas. Evitar dividir solo por tamaño: cada archivo debe representar un límite funcional claro.

### 2. Pruebas y CI — fortaleza clara

`.github/workflows/checks.yml` ejecuta compilación, pruebas frontend, pruebas Laravel y PHPStan; también define un servicio MySQL 8.4 para recorridos críticos. Esto se parece a un flujo de integración real y es una de las mejores partes del proyecto.

La matriz PHP actual tiene una sola versión (8.3), adecuada para acotar un proyecto educativo. Más adelante se puede añadir una versión adicional si el objetivo incluye compatibilidad.

**Límite de esta auditoría:** no ejecuté pruebas, compilaciones, PHPStan ni despliegues. La existencia del pipeline no demuestra que su última ejecución haya pasado.

### 3. Documentación — existe, pero está fragmentada y algunas piezas no entran a Git

Hay documentación general, manuales internos, documentación de pagos y un expediente de auditoría funcional dividido en varios archivos. Parte es útil, aunque hay solapamiento entre auditorías, matrices de trazabilidad, manuales y registros de cambios.

El `.gitignore` tiene reglas amplias en las líneas 56–57 (`docs/` y `*.md`) y excepciones puntuales. Como resultado comprobable, `docs/payments/CULQI_SETUP.md` está ignorado por la regla `*.md`, mientras que algunos archivos de `docs/kimora/` y `docs/auditoria-actualizada/` sí están versionados. Eso hace que el contenido visible localmente no coincida con lo que un colaborador recibiría al clonar el repositorio.

**Recomendación:** versionar explícitamente la documentación que se desea mantener. Eliminar las reglas globales `docs/` y `*.md`; si hay notas privadas o temporales, ignorar sus carpetas concretas (por ejemplo, `qa/local/`) o usar nombres explícitos. Mantener un índice pequeño en `docs/README.md` que indique qué documento es vigente, quién lo usa y a qué componente corresponde.

Una organización objetivo sencilla:

```text
docs/
  README.md
  arquitectura/
  desarrollo/
  operaciones/
  pagos/
  auditorias/
qa/
  performance/
  sql-viabilidad/
  cloud-labs/
```

No conviene mantener varias auditorías completas que repitan arquitectura, permisos y requerimientos. Conservar una auditoría vigente y mover historial o evidencia a anexos con fecha.

### 4. `qa/` — materiales útiles mezclados con una copia de aplicación

La carpeta contiene pruebas de rendimiento, viabilidad SQL y trabajo de migración Azure. Eso puede ser valioso para el aprendizaje, pero `qa/migracion-mexico/security-remediation/` parece incluir una segunda copia extensa del proyecto: repite carpetas como `app/`, `bootstrap/`, `config/`, `database/`, `resources/`, `routes/`, `tests/` y `vendor/`, e incluye su propio directorio `.git`.

Esto crea ambigüedad sobre cuál checkout es la fuente oficial, aumenta el tamaño y permite que los cambios de la copia secundaria queden fuera del historial normal del repositorio padre. Los documentos `.md` bajo `qa/` también quedan ignorados por la regla global `*.md`.

**Recomendación:** mantener bajo `qa/` solo experimentos reproducibles, scripts, resultados sintéticos y evidencia necesaria. Si se necesita conservar esa copia de seguridad o el historial cloud, moverla fuera del repositorio de la aplicación o a un repositorio educativo independiente. No borrar antes de identificar qué artefactos son necesarios para la clase o la evaluación.

### 5. Despliegue — realista como referencia, acoplado a un proveedor

`.cpanel.yml` contiene un flujo detallado de publicación y comprobaciones HTTP con rutas concretas de cPanel y un dominio definido. Es buen material didáctico para analizar un despliegue tradicional; también significa que no es una receta portable tal cual. El workflow de GitHub ejecuta validaciones, pero en los archivos revisados no hay un flujo de publicación a un entorno de demostración.

**Recomendación educativa:** documentar claramente que el despliegue cPanel es el perfil de referencia actual. Si se enseña una alternativa Azure, dejar sus plantillas y scripts en un laboratorio cloud separado y añadir pasos reproducibles de creación, validación y limpieza, sin presentar ambos caminos como una única configuración activa.

### 6. Seguridad e higiene del repositorio — atención preventiva

En el directorio local aparecen `.env` y `.env.production`, mientras las reglas de `.gitignore` los excluyen. No abrí su contenido ni afirmo que contengan credenciales válidas. Conviene confirmar que nunca se hayan agregado al historial Git; ignorar un archivo ahora no elimina secretos de commits anteriores.

La carpeta de migración incluye archivos de configuración protegidos por DPAPI y datos de infraestructura saneados. Aunque los nombres sugieren medidas de protección, su presencia junto al código aumenta el riesgo de distribuir material ligado a una máquina o cuenta concreta. Mantenerlos fuera del repositorio normal y documentar el procedimiento para regenerarlos es más claro para estudiantes.

`APP_DEBUG=true` aparece en la configuración de los dos trabajos de CI. Está limitado al entorno de pruebas del workflow y no equivale a configurar depuración en el despliegue. Aun así, se puede omitir o dejar explícito que es exclusivo del entorno de pruebas para evitar copiarlo a una configuración real.

## Prioridades recomendadas

1. **Alta:** corregir `.gitignore` para que la documentación elegida sea versionable y las exclusiones sean específicas.
2. **Alta:** decidir si `security-remediation/` es un laboratorio aparte; evitar el checkout Git completo dentro del árbol de la aplicación.
3. **Media:** reducir duplicación documental con un índice y una auditoría vigente.
4. **Media:** separar el despliegue cPanel de los experimentos Azure en documentación y rutas inequívocas.
5. **Baja:** dividir `routes/web.php` por dominios cuando ayude a enseñar límites funcionales.
6. **Baja:** añadir un workflow opcional de despliegue a un entorno de demostración con secretos de Actions y pasos de destrucción de recursos.

## Conclusión para el objetivo educativo

El proyecto sí se parece bastante a una aplicación real en su estructura, sus dependencias, sus suites de prueba y su CI. No hace falta convertirlo en una plataforma de alta disponibilidad para cumplir el objetivo. La distancia más visible no está en agregar más servicios, sino en hacer reproducible y comprensible el camino entre código, pruebas, documentación y despliegue.

Para una entrega académica, bastaría con que otro estudiante pudiera clonar el repositorio, seguir un único README, ejecutar pruebas sin tocar datos reales, entender qué despliegue se está demostrando y limpiar los recursos de laboratorio. La revisión actual no valida que esos pasos funcionen de extremo a extremo.