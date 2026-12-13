# 04. Matriz de trazabilidad

Cada fila relaciona un RF de 02 con actor, regla RN de 06, endpoint, lógica/datos y evidencia de test. “Sin test específico” no significa que la ruta sea inexistente. Las pruebas enumeradas se ejecutaron en el corte local indicado en 09; los tests con fakes no validan servicio externo real.

| Módulo | Requerimiento | Actor | Regla | Ruta o pantalla | Controlador/servicio | Entidades/datos | Prueba asociada | Estado |
|---|---|---|---|---|---|---|---|---|
| MOD-014 | RF-001 | Personal con permiso producto | RN-001 | /admin/products | ProductController, ProductManagementService | producto, variante, marca, categoría, imágenes | PanelCorrectionsTest, OptimizedImagesTest | Verificado local |
| MOD-002 | RF-002 | Visitante/cliente | RN-002 | /catalogo, /producto/{slug} | HomeController, CatalogQueryService | producto, variante, reservas_stock | CommerceLogicTest, StorefrontIntegrityTest | Verificado local |
| MOD-002 | RF-003 | Visitante/cliente | RN-001 | /catalogo, /api/search/live | HomeController, CatalogQueryService | producto, marca, categoría, search_logs | StorefrontIntegrityTest | Verificado local |
| MOD-002 | RF-004 | Visitante/cliente | RN-001/RN-002 | /producto/{slug} | HomeController, StorefrontService | producto, variante, producto_imagen | StorefrontIntegrityTest | Verificado local |
| MOD-004 | RF-005 | Visitante/cliente | RN-001 | /cart/*, /carrito | CartController, CartService | carrito, carrito_item, variante | CommerceLogicTest, StorefrontIntegrityTest | Verificado local |
| MOD-006/007 | RF-006 | Visitante/cliente | RN-004/RN-010 | /checkout, /api/checkout/niubiz/session | CheckoutController, CheckoutService, NiubizController | pedido, pedido_item, payment_reconciliations | CommerceLogicTest, StorefrontIntegrityTest | Test simulado aprobado; Niubiz live no verificado |
| MOD-015 | RF-007 | Cliente/personal | RN-002 | /admin/inventario, /catalogo | InventarioController, StockAvailability | variante, almacen_stocks, reservas_stock | DatabaseHardeningTest, CommerceLogicTest | Verificado local |
| MOD-015 | RF-008 | Sistema/cliente | RN-003 | /api/checkout/niubiz/session; expiración programada | InventoryService, ClearExpiredReservations | reservas_stock, inventario_movimientos | DatabaseHardeningTest, CommerceLogicTest | SQLite aprobado; MySQL no ejecutado |
| MOD-015 | RF-009 | Personal con inventario.gestionar | RN-006 | POST /admin/inventario/movimientos | InventarioController@ajustarStock, InventoryService | inventario_movimientos, almacen_stocks | DatabaseHardeningTest | Verificado local |
| MOD-017/029 | RF-010 | Personal con editar_pedido | RN-007 | /admin/pedidos/{id}/reembolsar; páginas de política | OrderController, RefundOrderService | pedido, pago, refund_requests, transacciones_pago | StorefrontOperationsTest | Parcial; RMA no accesible |
| MOD-016 | RF-011 | Cajero con pos.vender | RN-005 | /admin/pos/venta | PosController, PosService | venta_pos, venta_pos_items, movimientos | PosHeldSalesTest, PosClientDetailsTest | Verificado local |
| MOD-007 | RF-012 | Proveedor/sistema | RN-009 | POST /api/checkout/niubiz/authorize (signed) | NiubizController@authorizeTransaction | payment_reconciliations, transacciones_pago, pedido | CommerceLogicTest, StorefrontIntegrityTest | Simulación aprobada; proveedor real no verificado |
| MOD-007/015 | RF-013 | Sistema | RN-003/RN-009 | callback firmado Niubiz | ApprovedPaymentCompletion, CheckoutService | pedido, pago, inventario_movimientos, reconciliación | CommerceLogicTest, StorefrontOperationsTest | Simulado aprobado |
| MOD-008/017 | RF-014 | Cliente/personal con permisos | RN-008/RN-012 | /perfil/compras/{codigo}; /admin/pedidos/{id}/estado | ProfileController, OrderController, OrderTransitions | pedido, pedido_item, actividad/eventos | StorefrontIntegrityTest, StorefrontOperationsTest | Verificado local |
| MOD-003/006 | RF-015 | Cliente/visitante | RN-012 | /checkout; /perfil/direccion | CheckoutService, ProfileController, DireccionService | usuario, direccion_usuario, pedido snapshot | StorefrontIntegrityTest | Verificado local |
| MOD-023 | RF-016 | Sistema | RN-016 | Outbox y jobs, sin pantalla de cliente | OrderNotificationOutbox, DeliverOrderNotificationJob | order_notification_outbox, pedido | StorefrontOperationsTest | Verificado con fake/cola |
| MOD-012 | RF-017 | Personal activo | RN-011 | GET /admin | DashboardController, AnalyticsService | pedido, producto, almacén, conteos | OperationalHomeTest, AdminDashboardReportingTest | Verificado local |
| MOD-023/024 | RF-018 | Sistema/personal | RN-011 | Schedule stock:check-alerts | CheckStockAlerts, AnalyticsService | variante, existencias, umbrales | AdminDashboardReportingTest; no ejecución scheduler | Parcial |
| MOD-013 | RF-019 | Personal con ver_analiticas | RN-011 | /admin/analiticas, exportaciones | AnaliticasController, ExportOrderService | pedido, pago, ventas POS | AdminExportScopeTest, AdminDashboardReportingTest | Verificado local |
| MOD-003 | RF-020 | Visitante/cliente | RN-012 | /login, /registro, /recuperar-contrasena | AuthController, StorePasswordController | usuario, password_reset_tokens, sesiones | StorefrontIntegrityTest | Verificado local |
| MOD-020 | RF-021 | Personal/admin | RN-012 | Grupo /admin y /admin/roles | CheckPermission, EnsureAdministrator, RoleController | usuario, rol, permiso, rol_permiso | StaffRoleAuthorizationTest, PanelModulesTest | Verificado local |
| MOD-024 | RF-022 | Admin/sistema | RN-006/RN-012 | Eventos de operación; no hay /admin/audit-logs | OperationEvents | operation_events, audits | PanelModulesTest confirma ruta retirada | Parcial |
| MOD-011 | RF-023 | Cliente/agente | RN-013 | chat web; admin knowledge 404 | KnowledgeService, ChatbotService | chatbot_knowledge_sources/chunks | ChatbotKnowledgeTest | Parcial; administración retirada |
| MOD-011 | RF-024 | Cliente | RN-013/RN-016 | POST /chatbot/message | ChatbotController, ChatbotWorkflow, ProviderChain | conversación/mensajes, fuentes activas | AiProviderChainTest, ChatbotKnowledgeTest, GeminiChatServiceTest | Simulado aprobado |
| MOD-022 | RF-025 | Integrador | RN-016 | No hay endpoint general de catálogo | CatalogQueryService es servicio interno | producto, variante, existencias | No test endpoint; routes/api.php revisada | Deshabilitado/no identificado |
| MOD-011 | RF-026 | Cliente | RN-012/RN-018 | Herramienta OrderStatusTool invocada por chatbot | OrderStatusTool, ChatbotService | pedido, usuario, conversaciones | Sin test específico de aislamiento de pedido por bot | Parcial |
| MOD-011 | RF-027 | Visitante/cliente/agente | RN-014/RN-018 | /chatbot/message, /history, /poll, /handoff | ChatbotController, ConversationAccess | contactos, conversaciones, mensajes | StorefrontIntegrityTest, AuditCorrectionsTest | Verificado local |
| MOD-019/022 | RF-028 | Meta/sistema/agente | RN-015/RN-016 | GET/POST /api/webhooks/whatsapp | WhatsAppWebhookController | omnichannel_contacts/conversations/messages | WhatsAppInboxWebhookTest | Firma fake aprobada; Meta live no verificado |
| MOD-022 | RF-029 | Meta | RN-015 | Sin ruta Messenger vigente | MessengerService | channel config | FeatureFlagsTest comprueba pendiente; no live | Pendiente externo |
| MOD-019 | RF-030 | Agente | RN-018 | /admin/inbox, /admin/api/omnichannel/conversations | InboxController, ConversationApiController | omnichannel_conversations/messages/contacts | OmnichannelWorkspaceTest | Verificado local |
| MOD-019 | RF-031 | Agente/supervisor | RN-014/RN-018 | Endpoints assign/send/resolve/reopen/transfer | ConversationApiController, TicketAssignmentService | conversaciones, colas, auditoría | OmnichannelWorkspaceTest, AuditCorrectionsTest | Verificado local |
| MOD-022/011 | RF-032 | Sistema/proveedor IA | RN-016 | ProviderChain y herramientas del chatbot | ProviderChain, KnowledgeService | chatbot sources/chunks/settings | AiProviderChainTest, ChatbotKnowledgeTest | Simulado; calidad real no medida |
| MOD-019 | RF-033 | Supervisor | RN-011/RN-014 | /admin/api/omnichannel/supervisor/dashboard | ConversationApiController | conversaciones/asignaciones/agentes | OmnichannelWorkspaceTest | Verificado local |
| MOD-026 | RF-034 | Administrador | RN-015 | Ruta de settings no registrada | Sin controlador actual | Configuración heredada | PanelModulesTest | Retirado/404 |
| MOD-027 | RF-035 | Personal de ventas | RN-004 | Ruta CRM de cotizaciones no registrada | Servicios/modelos residuales | deals/pipeline históricos, no verificados | No hay prueba de cotización actual | No accesible |
| MOD-026 | RF-036 | Administrador comercial | RN-017 | /admin/promociones, /admin/cupones no registradas | MarketingService residual; CheckoutService cliente | promociones/cupones si esquema existe | MarketingRoutesTest, PanelAuditRemediationTest | Administración retirada |
| MOD-005 | RF-037 | Cliente autenticado | RN-012 | /wishlist, /perfil/listas | ListaDeseoController, WishlistService | usuario_listas, usuario_lista_items | Sin test específico completo | Implementado sin prueba específica |
| MOD-005 | RF-038 | Visitante/cliente | RN-001 | /comparador | CompareController, CompareService | Sesión/carrito de comparación | Sin test específico dedicado | Implementado sin prueba específica |
| MOD-006 | RF-039 | Visitante/cliente | RN-010 | POST /api/shipping/calculate, validate-address | ShippingController, ShippingCalculationService | cotización/dirección/envío | StorefrontIntegrityTest, limaDistricts.test.js | Verificado local |
| MOD-006 | RF-040 | Cliente | RN-010 | Checkout con delivery/pickup | PickupService, CheckoutService | sucursales, pedido snapshot | CommerceLogicTest, StorefrontIntegrityTest | Verificado local |
| MOD-003 | RF-041 | Cliente autenticado | RN-012 | /perfil/update, /perfil/direccion, OTP | ProfileController, DireccionService | usuario, direccion_usuario, sesiones | StorefrontIntegrityTest cubre propiedad/direcciones | Sin verificación integral |
| MOD-008 | RF-042 | Invitado | RN-004/RN-012 | /mi-compra/{codigo}; /continuar, signed | GuestOrderController | pedido, firma URL | CommerceLogicTest, StorefrontIntegrityTest | Verificado local |
| MOD-008 | RF-043 | Cliente/invitado autorizado | RN-010 | /seguimiento, /perfil/seguimiento | ShippingController | pedido/envío, estado tracking | StorefrontOperationsTest | Verificado local |
| MOD-010 | RF-044 | Cliente comprador | RN-007/RN-012 | POST /producto/{product}/resenas | ReviewController | resenas, pedido/pedido_item | StorefrontOperationsTest | Verificado local; moderación retirada |
| MOD-018 | RF-045 | Personal con usuarios.gestionar | RN-012 | /admin/clientes/importar/*, export | CustomerImportController, CustomerController | usuario/clientes | Rutas protegidas; sin test específico de importación reportado | Implementado sin prueba integral |
| MOD-003 | RF-046 | Cliente autenticado | RN-012 | /perfil/sesiones, /perfil/cuenta, /perfil/tarjetas | ProfileController | sesiones, usuario, usuario_tarjetas | StorefrontIntegrityTest; storeTarjeta no disponible | Parcial |
| MOD-021 | RF-047 | Personal con guía | RN-012 | /admin/manuales/{manual}/pdf | ManualController, ManualPdfService | library JSON/roles/permisos | ManualLibraryTest | Verificado local |
| MOD-012 | RF-048 | Personal activo | RN-012 | /admin/notificaciones, read/read-all | NotificationController | admin_notifications | Sin test específico dedicado | Implementado sin prueba específica |

## Elementos sin trazabilidad de necesidad vigente

- Migraciones de CRM/ERP/RMA y colaboración de equipo no se asocian a una ruta activa actual.
- Servicio/configuración de OpenWA parece legado y no se relaciona con el webhook vigente de WhatsApp Cloud API.
- Servicios de campaña, ajustes de tienda y panel assistant conservan referencias históricas sin módulo activo comprobado.
- Los endpoints API no conforman una API pública de catálogo autenticada; no se debe usar una tabla o servicio interno para dar por cumplido ese requerimiento.
- El enrutamiento de manuales se valida en el controller y sus tests; la ruta genérica no sustituye los permisos de capítulo/PDF.
