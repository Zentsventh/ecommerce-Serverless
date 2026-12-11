# API Management

`infra/academic-services.bicep` declara APIM Consumption, API versionada `v1`, producto `KIMORA API`, suscripción con clave generada por Azure y política `rate-limit` de 30 solicitudes/60 s por suscripción. Consumption admite `rate-limit`, pero no `rate-limit-by-key`. CORS permite solo el origen de la tienda. Se importan las seis operaciones de [OpenAPI](../../openapi/kimora-v1.yaml); la colección Postman usa una variable local de clave.

El backend es público por HTTPS. Un cliente que evite APIM aún puede llamar directamente a Laravel; el middleware `throttle:30,1` y los controles Laravel permanecen activos. APIM no debe considerarse una barrera para el backend directo. La clave de suscripción es exclusivamente para clientes servidor o Postman; no colocarla en React/Inertia, `.env.example` ni GitHub. Consultar la clave en Azure solo durante las pruebas, sin imprimirla en logs. Las rutas no incluyen administración, inventario, clientes ni proveedores.
