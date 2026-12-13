# VPS y servicios administrados

| Aspecto | VPS/cPanel original | Azure académico |
|---|---|---|
| Servidor web | Proceso fijo administrado por operador | Container Apps Consumption, 0–3 réplicas |
| Base de datos | Instancia asociada al servidor | MySQL Flexible Server privado, cargo continuo |
| Archivos | Disco del servidor | Blob público y privado |
| Imágenes | Procesamiento Laravel | Laravel más Function asíncrona propuesta |
| API | Laravel directo | Laravel directo y gateway APIM para clientes con clave |
| Operación | Parches y escalado manuales | Servicios administrados, IaC y costos por uso/instancia |

La tienda original en VPS/cPanel no se modifica. Azure añade resiliencia de archivos y escalado web, pero MySQL y ACR mantienen costos aunque la web escale a cero. El inicio en frío y los límites de cuota deben medirse.
