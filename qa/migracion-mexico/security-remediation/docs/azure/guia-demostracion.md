# Guion para el docente

1. Mostrar el diagrama de [arquitectura.md](arquitectura.md), `az resource list` y el historial de GitHub Actions.
2. Abrir la tienda HTTPS, iniciar sesión con cuenta académica ficticia y cargar una imagen de prueba. Mostrar el original privado y la salida pública, más logs de Event Grid y Functions.
3. Consultar `/api/v1/products` por el gateway con clave desde Postman; repetir sin clave y mostrar rechazo. Ejecutar el script de 429.
4. Mostrar Container Apps en cero antes de la carga, lanzar k6 a 5, 10 y 20 VU y capturar réplicas y métricas. Solo probar 50 VU si los resultados anteriores son estables.
5. Abrir una imagen procesada desde el catálogo/API, reiniciar una réplica y comprobar persistencia.
6. Mostrar costos reales en Cost Management, limitaciones del backend directo y plan de limpieza. No exponer claves ni información de clientes.
