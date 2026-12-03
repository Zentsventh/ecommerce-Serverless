# Actualizar las imágenes del manual

Las capturas se guardan en `resources/manuals/images` y se sirven desde la ruta
autenticada del manual. No se deben copiar capturas con datos del panel a
`public/images/manuals`.

Para regenerarlas con los datos de la base local configurada en Laravel:

```powershell
php scripts/manuals/export-real-data.php
$env:MANUAL_REAL_DATA = '1'
node scripts/manuals/capture.mjs
```

El exportador solo lee la base. No utiliza pasarelas ni registra ventas. Elimina
identidades, comentarios e información de conexión en las secciones sensibles;
los flujos de acceso, pago y seguimiento emplean ejemplos. Los paneles con
indicadores financieros usan cifras de ejemplo. El manifiesto registra el
origen y la fecha de cada imagen para mostrarlos en el manual. Las cifras son
una instantánea: conviene actualizarla cuando cambien la interfaz o los datos.

Para actualizar solo algunas pantallas, defina por ejemplo
`$env:MANUAL_SCENES = 'inventario,kardex,campanas'` antes de ejecutar la captura.
Revise los puntos correspondientes en `ScreenGuide.jsx` y
`resources/manuals/screen-annotations.php` cuando cambie una pantalla; ambos
conjuntos se usan para la vista web y el PDF, respectivamente.
