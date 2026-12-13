<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Services\Operations\DatabaseIntegrityService;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class KimuraRealDataSeeder extends Seeder
{
    public function run(): void
    {
        $now = Carbon::now();

        // 1. Suspender temporalmente los triggers de inmutabilidad del Kardex para reconstruir saldos exactos y limpiar productos de demostración
        DB::unprepared('DROP TRIGGER IF EXISTS inventory_journal_no_update');
        DB::unprepared('DROP TRIGGER IF EXISTS inventory_journal_no_delete');

        try {
            $this->purgeDemoArtifacts();
            $this->seedRolesPermissionsAndPages($now);
            $this->configureRealCorporateSettings($now);
            $staffIds = $this->seedRealStaffUsers($now);
            $customers = $this->seedRealCustomers($now);
            $coupons = $this->seedRealCouponsAndPromotions($now);
            $variants = $this->normalizeCatalogAndDimensions($now);

            // Limpiar transacciones previas para reconstruir el historial contable y de Kardex sin inconsistencias
            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            foreach ([
                'transacciones_pago', 'pago', 'envio', 'pedido_item', 'pedido',
                'venta_pos_pagos', 'venta_pos_items', 'ventas_pos',
                'inventario_movimientos', 'stock_almacen', 'resenas',
                'omnichannel_messages', 'omnichannel_queues', 'omnichannel_conversations',
                'omnichannel_contacts', 'omnichannel_canned_responses', 'omnichannel_channels',
                'reservas_stock',
            ] as $tbl) {
                if (Schema::hasTable($tbl)) {
                    DB::table($tbl)->truncate();
                }
            }
            if (Schema::hasTable('almacen_stocks')) {
                DB::table('almacen_stocks')->truncate();
            }
            DB::statement('SET FOREIGN_KEY_CHECKS=1');

            // 2. Generar pedidos web reales y ventas POS reales (registrando consumos por variante)
            $movementsQueue = [];
            $soldByVariant = [];

            $this->seedRealWebOrders($variants, $customers, $coupons, $staffIds['admin'], $now, $soldByVariant, $movementsQueue);
            $this->seedRealPosSales($variants, $customers, $staffIds['cajero'], $now, $soldByVariant, $movementsQueue);

            // 3. Fijar STOCK EXACTO = 10 en todos los productos/variantes y cuadrar Kardex al 100 %
            $this->buildExactTenStockAndKardex($variants, $soldByVariant, $movementsQueue, $staffIds['almacen'], $now);

            // 4. Reseñas reales de compradores, bandeja omnicanal y base de conocimiento IA
            $this->seedRealProductReviews($variants, $customers, $now);
            $this->seedRealOmnichannelAndKnowledge($customers, $staffIds, $now);
        } finally {
            // Restaurar siempre los triggers de inmutabilidad del Kardex
            DB::unprepared("CREATE TRIGGER inventory_journal_no_update BEFORE UPDATE ON inventario_movimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El kardex es inmutable; registra un movimiento correctivo'");
            DB::unprepared("CREATE TRIGGER inventory_journal_no_delete BEFORE DELETE ON inventario_movimientos FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El kardex es inmutable; registra un movimiento correctivo'");
        }

        // 5. Ejecutar auditoría de integridad de base de datos (debe dar 0 incidencias en los 7 controles)
        if (class_exists(DatabaseIntegrityService::class)) {
            app(DatabaseIntegrityService::class)->scan();
        }
    }

    private function purgeDemoArtifacts(): void
    {
        $demoBrandIds = DB::table('marca')
            ->where('nombre', 'KIMORA Demo')
            ->orWhere('nombre', 'like', '%demostraci%')
            ->orWhere('nombre', 'like', '%Prueba%')
            ->pluck('id')
            ->all();

        $demoProductIds = DB::table('producto')
            ->where('nombre', 'like', '%demostraci%')
            ->orWhere('nombre', 'like', '% de prueba%')
            ->orWhere('slug', 'like', '%-de-demostracion%')
            ->when(! empty($demoBrandIds), fn ($q) => $q->orWhereIn('marca_id', $demoBrandIds))
            ->pluck('id')
            ->all();

        if (! empty($demoProductIds)) {
            $demoVariantIds = DB::table('variante')->whereIn('producto_id', $demoProductIds)->pluck('id')->all();

            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            if (! empty($demoVariantIds)) {
                DB::table('inventario_movimientos')->whereIn('variante_id', $demoVariantIds)->delete();
                DB::table('stock_almacen')->whereIn('variante_id', $demoVariantIds)->delete();
                if (Schema::hasTable('almacen_stocks')) {
                    DB::table('almacen_stocks')->whereIn('variante_id', $demoVariantIds)->delete();
                }
                DB::table('historial_precio')->whereIn('variante_id', $demoVariantIds)->delete();
                DB::table('pedido_item')->whereIn('variante_id', $demoVariantIds)->delete();
                DB::table('venta_pos_items')->whereIn('variante_id', $demoVariantIds)->delete();
                DB::table('carrito_item')->whereIn('variante_id', $demoVariantIds)->delete();
                DB::table('variante')->whereIn('id', $demoVariantIds)->delete();
            }
            DB::table('producto_categoria')->whereIn('producto_id', $demoProductIds)->delete();
            DB::table('producto_imagen')->whereIn('producto_id', $demoProductIds)->delete();
            DB::table('producto_especificaciones')->whereIn('producto_id', $demoProductIds)->delete();
            DB::table('resenas')->whereIn('producto_id', $demoProductIds)->delete();
            DB::table('producto')->whereIn('id', $demoProductIds)->delete();
            DB::statement('SET FOREIGN_KEY_CHECKS=1');
        }

        if (! empty($demoBrandIds)) {
            DB::table('marca')->whereIn('id', $demoBrandIds)->delete();
        }

        // Eliminar usuario genérico admin@admin.com sin rol si existe
        DB::table('usuario')->where('email', 'admin@admin.com')->delete();
    }

    private function seedRolesPermissionsAndPages(Carbon $now): void
    {
        // 1. Roles base del sistema según el organigrama empresarial
        $rolesDef = [
            'admin' => 'Responsable empresarial (Dirección general y control total)',
            'administracion' => 'Administración (Gestión comercial, pedidos, finanzas y reportes)',
            'cajero' => 'Ventas y caja (Punto de venta POS, facturación y pedidos)',
            'almacen' => 'Almacén (Inventario, Kardex, compras y catálogo)',
            'atencion_digital' => 'Atención digital (Bandeja omnicanal, WhatsApp, chatbot IA y marketing)',
            'cliente' => 'Cliente registrado',
        ];
        foreach ($rolesDef as $nombre => $descripcion) {
            DB::table('rol')->updateOrInsert(
                ['nombre' => $nombre],
                ['descripcion' => $descripcion, 'updated_at' => $now, 'created_at' => $now]
            );
        }

        // 2. Permisos completos y matriz rol_permiso
        $permisosDef = [
            'ver_dashboard' => 'Acceso al panel de control',
            'ver_productos' => 'Ver lista de productos e inventario',
            'crear_producto' => 'Crear nuevos productos',
            'editar_producto' => 'Editar productos existentes',
            'eliminar_producto' => 'Eliminar productos',
            'ver_pedidos' => 'Ver lista de pedidos y detalles',
            'editar_pedido' => 'Modificar estado de pedidos',
            'ver_usuarios' => 'Ver lista de clientes y usuarios',
            'editar_usuario' => 'Editar datos y bloquear usuarios',
            'gestionar_ajustes' => 'Modificar banners, roles y configuración',
            'gestionar_cupones' => 'Crear y editar cupones',
            'gestionar_categorias' => 'Crear y editar categorías',
            'gestionar_marcas' => 'Crear y editar marcas',
            'ver_analiticas' => 'Ver métricas y reportes',
            'gestionar_omnichannel' => 'Gestionar bandeja omnicanal, conversaciones y chatbot',
            'pos.vender' => 'Acceso al módulo POS y ventas',
            'inventario.gestionar' => 'Ver y modificar inventario y almacenes',
            'usuarios.gestionar' => 'Crear, editar o eliminar usuarios y roles',
            'reportes.ver' => 'Ver métricas y reportes del dashboard',
            'pos.descontar' => 'Aplicar descuentos autorizados en POS',
            'crm.gestionar' => 'Acceder y modificar CRM',
            'finanzas.gestionar' => 'Acceder y modificar gastos',
            'marketing.gestionar' => 'Acceder y modificar campanas de marketing',
        ];
        foreach ($permisosDef as $nombre => $descripcion) {
            DB::table('permiso')->updateOrInsert(
                ['nombre' => $nombre],
                ['descripcion' => $descripcion, 'updated_at' => $now, 'created_at' => $now]
            );
        }

        $rolMap = DB::table('rol')->pluck('id', 'nombre');
        $permMap = DB::table('permiso')->pluck('id', 'nombre');

        $adminPerms = array_keys($permisosDef);
        $administracionPerms = [
            'ver_dashboard', 'ver_productos', 'crear_producto', 'editar_producto',
            'ver_pedidos', 'editar_pedido', 'ver_usuarios', 'editar_usuario',
            'gestionar_ajustes', 'gestionar_cupones', 'gestionar_categorias', 'gestionar_marcas',
            'ver_analiticas', 'reportes.ver', 'finanzas.gestionar', 'crm.gestionar',
        ];
        $cajeroPerms = ['ver_dashboard', 'ver_productos', 'ver_pedidos', 'ver_usuarios', 'pos.vender', 'pos.descontar', 'crm.gestionar'];
        $almacenPerms = ['ver_dashboard', 'ver_productos', 'crear_producto', 'editar_producto', 'inventario.gestionar'];
        $atencionDigitalPerms = ['ver_dashboard', 'ver_productos', 'ver_pedidos', 'ver_usuarios', 'gestionar_omnichannel', 'gestionar_cupones', 'crm.gestionar', 'marketing.gestionar'];

        $matrix = [
            'admin' => $adminPerms,
            'administracion' => $administracionPerms,
            'cajero' => $cajeroPerms,
            'almacen' => $almacenPerms,
            'atencion_digital' => $atencionDigitalPerms,
        ];
        foreach ($matrix as $rolNombre => $permList) {
            if (! isset($rolMap[$rolNombre])) {
                continue;
            }
            $rId = (int) $rolMap[$rolNombre];
            foreach ($permList as $pNombre) {
                if (isset($permMap[$pNombre])) {
                    DB::table('rol_permiso')->updateOrInsert([
                        'rol_id' => $rId,
                        'permiso_id' => (int) $permMap[$pNombre],
                    ]);
                }
            }
        }

        // 3. Páginas institucionales CMS y respaldo en configuracion_sitio
        if (Schema::hasTable('pages')) {
            $pagesDef = [
                'nosotros' => [
                    'title' => 'Quiénes somos',
                    'sections' => json_encode([['heading' => 'Especialistas en Ferretería y Maquinaria', 'body' => '<p>En <strong>Inversiones Kimora</strong> proveemos máquinas de soldar, herramientas eléctricas, equipos de perforación, compresoras y soluciones industriales de marcas líderes como Crown, Bosch, DeWALT, ESAB, RONCH y Mitoshi para profesionales, talleres y empresas en todo el Perú.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'trabaja-con-nosotros' => [
                    'title' => 'Trabaja con nosotros',
                    'sections' => json_encode([['heading' => 'Únete al equipo Kimora', 'body' => '<p>Buscamos asesores técnicos ferreteros, especialistas en despacho y atención comercial. Envía tu CV a <strong>admin@kimora.com</strong>.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'terminos' => [
                    'title' => 'Términos y condiciones',
                    'sections' => json_encode([['heading' => 'Condiciones generales de venta', 'body' => '<p>Todos los precios publicados en Inversiones Kimora incluyen IGV (18%) y están expresados en Soles (PEN). Emitimos boleta de venta y factura electrónica.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'privacidad' => [
                    'title' => 'Políticas de privacidad',
                    'sections' => json_encode([['heading' => 'Protección de datos personales', 'body' => '<p>Cumplimos con la Ley N° 29733 de Protección de Datos Personales del Perú para resguardar la información de nuestros clientes y empresas.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'ayuda' => [
                    'title' => 'Centro de ayuda',
                    'sections' => json_encode([['heading' => 'Asesoría técnica y postventa', 'body' => '<p>Nuestro equipo técnico te asesora para elegir la soldadora, taladro, amoladora o compresora adecuada según el ciclo de trabajo de tu proyecto.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'devoluciones' => [
                    'title' => 'Cambios, devoluciones y garantías',
                    'sections' => json_encode([['heading' => 'Garantía certificada de 12 meses', 'body' => '<p>Todos nuestros equipos eléctricos e industriales cuentan con garantía de fábrica de 12 meses y respaldo técnico autorizado.</p>']], JSON_UNESCAPED_UNICODE),
                ],
                'faq' => [
                    'title' => 'Preguntas frecuentes',
                    'sections' => json_encode([['heading' => '¿Realizan entregas en Lima y provincias?', 'body' => '<p>Sí, realizamos entregas rápidas en Lima Metropolitana, retiro en nuestras sedes y despachos asegurados a todo el Perú.</p>']], JSON_UNESCAPED_UNICODE),
                ],
            ];

            foreach ($pagesDef as $slug => $pg) {
                DB::table('pages')->updateOrInsert(
                    ['slug' => $slug],
                    [
                        'title' => $pg['title'],
                        'sections' => $pg['sections'],
                        'is_active' => 1,
                        'updated_at' => $now,
                        'created_at' => $now,
                    ]
                );
                DB::table('configuracion_sitio')->updateOrInsert(
                    ['clave' => 'page_'.$slug],
                    ['valor' => $pg['sections']]
                );
            }
        }

        // 4. Banners principales de la tienda online
        if (Schema::hasTable('banners')) {
            $bannersDef = [
                1 => ['titulo' => 'Rotomartillos y demoledores', 'subtitulo' => 'Maquinaria, soldadura y herramientas eléctricas profesionales', 'imagen_url' => '/images/banners/1.png', 'enlace_url' => '/catalogo'],
                2 => ['titulo' => 'Amoladoras, taladros y sierras', 'subtitulo' => 'Herramientas eléctricas, soldadoras y equipos con garantía', 'imagen_url' => '/images/banners/2.png', 'enlace_url' => '/catalogo'],
                3 => ['titulo' => 'Ofertas en herramientas eléctricas', 'subtitulo' => 'Equipos MMA, TIG, MIG y plasma de las mejores marcas', 'imagen_url' => '/images/banners/3.png', 'enlace_url' => '/catalogo'],
                4 => ['titulo' => 'Equipos para taller y limpieza', 'subtitulo' => '', 'imagen_url' => '/images/banners/4.png', 'enlace_url' => '/catalogo'],
                5 => ['titulo' => 'Hidrolavadoras, compresoras y sopladoras', 'subtitulo' => '', 'imagen_url' => '/images/banners/5.png', 'enlace_url' => '/catalogo'],
            ];
            foreach ($bannersDef as $orden => $b) {
                DB::table('banners')->updateOrInsert(
                    ['imagen_url' => $b['imagen_url']],
                    [
                        'titulo' => $b['titulo'],
                        'subtitulo' => $b['subtitulo'],
                        'enlace_url' => $b['enlace_url'],
                        'orden' => $orden,
                        'activo' => 1,
                        'updated_at' => $now,
                        'created_at' => $now,
                    ]
                );
            }
        }
    }

    private function configureRealCorporateSettings(Carbon $now): void
    {
        $fiscalAddress = 'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Lima, Perú';
        $corporateFields = [
            'business_legal_name' => 'INVERSIONES KIMORA E.I.R.L.',
            'business_trade_name' => 'KIMORA Ferretería',
            'business_ruc' => '20547867352',
            'business_taxpayer_type' => 'Empresa Individual de Responsabilidad Limitada',
            'business_fiscal_address' => $fiscalAddress,
            'business_taxpayer_status' => 'Activo',
            'business_taxpayer_condition' => 'Habido',
            'business_activities_start' => '21/10/2026',
        ];
        $settings = array_merge($corporateFields, [
            'nombre_sitio' => 'INVERSIONES KIMORA E.I.R.L.',
            'nombre_tienda' => 'KIMORA Ferretería',
            'business_identity' => \App\Services\Storefront\CommercePolicy::composeBusinessIdentity($corporateFields),
            'direccion_tienda' => $fiscalAddress,
            'pickup_address' => $fiscalAddress,
            'telefono_contacto' => '+51 988 262 351',
            'email_contacto' => 'ventas@kimora.pe',
            'horario_atencion' => 'Lun - Sáb: 8:30 AM - 7:00 PM',
            'contact_hours' => 'Lun - Sáb: 8:30 AM - 7:00 PM',
            'pickup_enabled' => '1',
            'pickup_hours' => 'Lun - Sáb de 9:00 AM a 6:30 PM en Sede Ate (Av. La Industrial 313)',
            'delivery_eta' => 'Lima Metropolitana: 24 a 48 horas hábiles · Provincias: 2 a 5 días hábiles mediante agencia asegurada.',
            'return_policy' => 'Garantía oficial de fábrica de 12 meses en maquinaria y herramientas eléctricas. Cambios dentro de los 7 días calendario presentando comprobante electrónico y empaque original.',
            'logo_url' => '/images/logo-kimura-color.png',
            'logo_blanco_url' => '/images/logo-kimura-blanco.png',
            'moneda' => 'PEN',
            'igv_porcentaje' => '18',
            'almacen_ecommerce_id' => '1',
            'envio_tarifa_plana' => '15.00',
            'envio_gratis_minimo' => '1000.00',
            'store_free_shipping_threshold' => '1000',
            'store_max_quantity' => '10',
            'store_minimum_payment' => '2',
            'store_shipping_base' => '12',
            'store_shipping_extra_kg' => '2',
            'store_delivery_min_days' => '1',
            'store_delivery_max_days' => '4',
            'store_return_window_days' => '30',
            'facebook_url' => 'https://www.facebook.com/inversioneskimora',
            'instagram_url' => 'https://www.instagram.com/inversioneskimora',
            'whatsapp_url' => 'https://wa.me/51988262351',
            'seo_title' => 'KIMORA Ferretería | Tu tienda de productos de Ferretería',
            'seo_description' => 'Máquinas de soldar, taladros, rotomartillos, amoladoras, compresoras y herramientas industriales originales con garantía oficial en todo el Perú.',
            'seo_keywords' => 'ferretería industrial, máquinas de soldar, taladros bosch, amoladoras dewalt, herramientas crown, compresoras lima',
        ]);

        foreach ($settings as $clave => $valor) {
            DB::table('configuracion_sitio')->updateOrInsert(['clave' => $clave], ['valor' => $valor]);
        }

        // Actualizar almacenes reales sin textos "de referencia"
        $almacenes = [
            1 => ['nombre' => 'Almacén Central Ate - Av. La Industrial 313', 'direccion' => 'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte, Ate, Lima', 'activo' => 1],
            2 => ['nombre' => 'Sede Comercial Cercado - Av. Argentina', 'direccion' => 'Av. Argentina 2140, Cercado de Lima, Lima', 'activo' => 1],
            3 => ['nombre' => 'Centro de Despacho Norte - Los Olivos', 'direccion' => 'Av. Alfredo Mendiola 3820, Los Olivos, Lima', 'activo' => 1],
        ];
        foreach ($almacenes as $id => $alm) {
            DB::table('almacenes')->updateOrInsert(
                ['id' => $id],
                array_merge($alm, ['updated_at' => $now, 'created_at' => $now])
            );
        }

        // Actualizar métodos de pago con cuentas corporativas reales (sin 987654321 ni 123-456-789)
        $metodos = [
            1 => ['nombre' => 'Efectivo en Tienda', 'detalles' => 'Pago presencial en ventanilla - Sede Ate', 'tipo' => 'fisico', 'comision_porcentaje' => 0.00, 'activo' => 1],
            2 => ['nombre' => 'Yape Empresarial', 'detalles' => 'INVERSIONES KIMORA E.I.R.L. · Celular 988 262 351', 'tipo' => 'digital', 'comision_porcentaje' => 0.00, 'activo' => 1],
            3 => ['nombre' => 'Plin Empresarial', 'detalles' => 'INVERSIONES KIMORA E.I.R.L. · Celular 988 262 351', 'tipo' => 'digital', 'comision_porcentaje' => 0.00, 'activo' => 1],
            4 => ['nombre' => 'Tarjeta Visa / Mastercard', 'detalles' => 'Tarjetas de crédito o débito procesadas en línea', 'tipo' => 'digital', 'comision_porcentaje' => 3.45, 'activo' => 1],
            5 => ['nombre' => 'Transferencia Bancaria BCP', 'detalles' => 'Cta. Cte. Soles BCP 191-2849503-0-42 · CCI 00219100284950304258 (RUC 20547867352)', 'tipo' => 'transferencia', 'comision_porcentaje' => 0.00, 'activo' => 1],
        ];
        foreach ($metodos as $id => $mp) {
            DB::table('metodos_pago')->updateOrInsert(
                ['id' => $id],
                array_merge($mp, ['updated_at' => $now, 'created_at' => $now])
            );
        }

        // Actualizar zonas de despacho
        $zonas = [
            1 => ['nombre' => 'Lima Metropolitana y Callao', 'descripcion' => 'Entrega rápida a domicilio u obra en 24 a 48 h hábiles', 'costo_envio' => 12.00, 'activo' => 1],
            2 => ['nombre' => 'Costa Peruana (Agencia)', 'descripcion' => 'Ica, Trujillo, Chiclayo, Piura, Chimbote, Tacna y Tumbes', 'costo_envio' => 25.00, 'activo' => 1],
            3 => ['nombre' => 'Sierra Peruana (Agencia)', 'descripcion' => 'Arequipa, Huancayo, Cusco, Cajamarca, Ayacucho, Huaraz y Puno', 'costo_envio' => 32.00, 'activo' => 1],
            4 => ['nombre' => 'Selva Peruana (Agencia)', 'descripcion' => 'Tarapoto, Pucallpa, Huánuco, Chanchamayo, Jaén y Puerto Maldonado', 'costo_envio' => 42.00, 'activo' => 1],
        ];
        foreach ($zonas as $id => $zn) {
            DB::table('zonas')->updateOrInsert(
                ['id' => $id],
                array_merge($zn, ['updated_at' => $now, 'created_at' => $now])
            );
        }

        // Asegurar proveedores ferreteros reales si existe la tabla proveedor
        if (Schema::hasTable('proveedor')) {
            $proveedores = [
                1 => ['nombre' => 'Ferretec Perú S.A.C.', 'ruc' => '20607080901', 'direccion' => 'Av. Argentina 1850, Cercado de Lima', 'telefono' => '01-425-8890', 'email' => 'ventas@ferretec.pe', 'contacto' => 'Carlos Mendoza'],
                2 => ['nombre' => 'Crown Tools Distribuidora Perú S.A.C.', 'ruc' => '20548891203', 'direccion' => 'Av. Nicolás Ayllón 3210, Ate, Lima', 'telefono' => '01-348-2210', 'email' => 'comercial@crowntools.pe', 'contacto' => 'Jorge Salazar'],
                3 => ['nombre' => 'Robert Bosch Perú S.A.C.', 'ruc' => '20511239481', 'direccion' => 'Av. Primavera 1796, Santiago de Surco', 'telefono' => '01-219-0332', 'email' => 'herramientas.pe@bosch.com', 'contacto' => 'Mariana Vargas'],
                4 => ['nombre' => 'Stanley Black & Decker Perú S.A.', 'ruc' => '20504411892', 'direccion' => 'Av. El Derby 254, Santiago de Surco', 'telefono' => '01-705-4400', 'email' => 'distribucion@sbdinc.pe', 'contacto' => 'Ricardo Paredes'],
                5 => ['nombre' => 'ESAB Soldaduras del Perú S.A.', 'ruc' => '20100192834', 'direccion' => 'Av. Materiales 2840, Callao', 'telefono' => '01-452-6100', 'email' => 'pedidos@esab.com.pe', 'contacto' => 'Luis Huamán'],
                6 => ['nombre' => 'Soldexa & Maquinaria Industrial S.A.', 'ruc' => '20100088412', 'direccion' => 'Av. Pacífico 410, Independencia, Lima', 'telefono' => '01-534-9010', 'email' => 'industrial@soldexa.com.pe', 'contacto' => 'Patricia Rojas'],
            ];
            foreach ($proveedores as $id => $prov) {
                DB::table('proveedor')->updateOrInsert(
                    ['id' => $id],
                    array_merge($prov, ['activo' => 1, 'lead_time_dias' => 4, 'updated_at' => $now, 'created_at' => $now])
                );
            }
        }
    }

    private function seedRealStaffUsers(Carbon $now): array
    {
        $roles = DB::table('rol')->pluck('id', 'nombre');
        $staffPass = Hash::make(env('DEMO_SEED_PASSWORD', bin2hex(random_bytes(24))));

        // Si existía admin2@kimora.com (incluso en papelera), migrarlo a administracion@kimora.com
        $legacyAdmin2 = DB::table('usuario')->where('email', 'admin2@kimora.com')->first();
        if ($legacyAdmin2) {
            if (DB::table('usuario')->where('email', 'administracion@kimora.com')->exists()) {
                DB::table('usuario_rol')->where('usuario_id', $legacyAdmin2->id)->delete();
                DB::table('omnichannel_agent_configs')->where('usuario_id', $legacyAdmin2->id)->delete();
                DB::table('usuario')->where('id', $legacyAdmin2->id)->delete();
            } else {
                DB::table('usuario')->where('id', $legacyAdmin2->id)->update([
                    'email' => 'administracion@kimora.com',
                    'deleted_at' => null,
                ]);
            }
        }

        // 1. Responsable empresarial (admin@kimora.com / Kimora2026++)
        $admin = DB::table('usuario')->where('email', 'admin@kimora.com')->first();
        $adminData = [
            'nombres' => 'Ricardo',
            'apellidos' => 'Mendoza Quispe',
            'tipo_documento' => 'DNI',
            'dni' => '43892156',
            'telefono' => '988262351',
            'password_hash' => $staffPass,
            'estado' => 'activo',
            'has_set_password' => 1,
            'deleted_at' => null,
            'updated_at' => $now,
        ];
        if ($admin) {
            DB::table('usuario')->where('id', $admin->id)->update($adminData);
            $adminId = (int) $admin->id;
        } else {
            $adminId = (int) DB::table('usuario')->insertGetId(array_merge($adminData, [
                'email' => 'admin@kimora.com',
                'created_at' => $now,
            ]));
        }
        if (isset($roles['admin'])) {
            DB::table('usuario_rol')->where('usuario_id', $adminId)->delete();
            DB::table('usuario_rol')->insert(['usuario_id' => $adminId, 'rol_id' => $roles['admin']]);
        }

        // 2-5. Los 4 puestos restantes del organigrama empresarial (1 trabajador por puesto)
        $staffSpecs = [
            'administracion@kimora.com' => ['nombres' => 'Eduardo', 'apellidos' => 'Capcha Rojas', 'dni' => '45198234', 'telefono' => '945318620', 'rol' => 'administracion'],
            'cajero@kimora.com' => ['nombres' => 'María Elena', 'apellidos' => 'Pérez Lozano', 'dni' => '71294835', 'telefono' => '958742190', 'rol' => 'cajero'],
            'almacen@kimora.com' => ['nombres' => 'Carlos Alberto', 'apellidos' => 'Ramírez Huamán', 'dni' => '44816293', 'telefono' => '964215830', 'rol' => 'almacen'],
            'atencion@kimora.com' => ['nombres' => 'Valeria Sofía', 'apellidos' => 'Torres Vega', 'dni' => '73918462', 'telefono' => '972418530', 'rol' => 'atencion_digital'],
        ];

        $ids = ['admin' => $adminId, 'admin2' => $adminId, 'cajero' => $adminId, 'almacen' => $adminId, 'atencion' => $adminId];
        foreach ($staffSpecs as $email => $st) {
            $existing = DB::table('usuario')->where('email', $email)->first();
            $payload = [
                'nombres' => $st['nombres'],
                'apellidos' => $st['apellidos'],
                'tipo_documento' => 'DNI',
                'dni' => $st['dni'],
                'telefono' => $st['telefono'],
                'password_hash' => $staffPass,
                'estado' => 'activo',
                'has_set_password' => 1,
                'deleted_at' => null,
                'updated_at' => $now,
            ];
            if ($existing) {
                DB::table('usuario')->where('id', $existing->id)->update($payload);
                $uid = (int) $existing->id;
            } else {
                $uid = (int) DB::table('usuario')->insertGetId(array_merge($payload, [
                    'email' => $email,
                    'created_at' => $now,
                ]));
            }
            if (isset($roles[$st['rol']])) {
                DB::table('usuario_rol')->where('usuario_id', $uid)->delete();
                DB::table('usuario_rol')->insert(['usuario_id' => $uid, 'rol_id' => $roles[$st['rol']]]);
            }
            if ($st['rol'] === 'administracion') {
                $ids['admin2'] = $uid;
            }
            if ($st['rol'] === 'cajero') {
                $ids['cajero'] = $uid;
            }
            if ($st['rol'] === 'almacen') {
                $ids['almacen'] = $uid;
            }
            if ($st['rol'] === 'atencion_digital') {
                $ids['atencion'] = $uid;
            }
        }

        return $ids;
    }

    private function seedRealCustomers(Carbon $now): array
    {
        $clienteRolId = DB::table('rol')->where('nombre', 'cliente')->value('id');
        $clientPass = Hash::make(env('DEMO_SEED_PASSWORD', bin2hex(random_bytes(24))));

        $profiles = [
            ['nombres' => 'Marta Lucía', 'apellidos' => 'Sánchez Paredes', 'email' => 'marta.sanchez@gmail.com', 'dni' => '46281940', 'tel' => '956781234', 'dir' => 'Av. Nicolás Ayllón 4120, Urb. Mayorazgo', 'ref' => 'A dos cuadras del Óvalo Huarochirí', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'Ate', 'cp' => '15012', 'ruc' => null, 'razon' => null],
            ['nombres' => 'Jorge Luis', 'apellidos' => 'Quispe Condori', 'email' => 'jquispe.metal@gmail.com', 'dni' => '42891035', 'tel' => '987412650', 'dir' => 'Av. Próceres de la Independencia 2340', 'ref' => 'Frente a estación San Carlos', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'San Juan de Lurigancho', 'cp' => '15434', 'ruc' => '20604829153', 'razon' => 'ESTRUCTURAS METÁLICAS QUISPE S.A.C.'],
            ['nombres' => 'Héctor Raúl', 'apellidos' => 'Vargas Villanueva', 'email' => 'hvargas@constructoralima.pe', 'dni' => '41562890', 'tel' => '994518273', 'dir' => 'Av. Tomás Marsano 2890, Of. 402', 'ref' => 'Cerca al Óvalo Higuereta', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'Santiago de Surco', 'cp' => '15038', 'ruc' => '20551948271', 'razon' => 'CONSTRUCTORA E INGENIERÍA SURCO S.A.C.'],
            ['nombres' => 'Miguel Ángel', 'apellidos' => 'Chávez Gutiérrez', 'email' => 'mchavez.taller@hotmail.com', 'dni' => '44981276', 'tel' => '941827365', 'dir' => 'Av. Pachacútec 3415, Parque Industrial', 'ref' => 'Zona industrial Mz. F Lt. 8', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'Villa El Salvador', 'cp' => '15834', 'ruc' => '20601928374', 'razon' => 'MAESTRANZA Y SOLDADURA DEL SUR E.I.R.L.'],
            ['nombres' => 'Rosa María', 'apellidos' => 'Delgado Torres', 'email' => 'rdelgado.compras@gmail.com', 'dni' => '47819263', 'tel' => '962481930', 'dir' => 'Av. Universitaria 5120, Urb. Villa Sol', 'ref' => 'Altura cruce con Av. Marañón', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'Los Olivos', 'cp' => '15304', 'ruc' => null, 'razon' => null],
            ['nombres' => 'Fernando José', 'apellidos' => 'Alarcón Medina', 'email' => 'falarcon@metalurgicaandina.pe', 'dni' => '40918273', 'tel' => '981273645', 'dir' => 'Av. Elmer Faucett 1940, Zona Industrial', 'ref' => 'Almacén portón azul N.º 4', 'dep' => 'Callao', 'prov' => 'Callao', 'dist' => 'Bellavista', 'cp' => '07011', 'ruc' => '20523918462', 'razon' => 'METALÚRGICA ANDINA DEL CALLAO S.A.C.'],
            ['nombres' => 'César Augusto', 'apellidos' => 'Mamani Flores', 'email' => 'cmamani.obras@gmail.com', 'dni' => '43718294', 'tel' => '954819203', 'dir' => 'Av. Ejército 845, Yanahuara', 'ref' => 'A media cuadra de la comisaría', 'dep' => 'Arequipa', 'prov' => 'Arequipa', 'dist' => 'Yanahuara', 'cp' => '04013', 'ruc' => '20608192735', 'razon' => 'CONTRATISTAS DEL SUR M&F S.R.L.'],
            ['nombres' => 'Patricia Elena', 'apellidos' => 'Rojas Castillo', 'email' => 'projas.arquitectura@gmail.com', 'dni' => '70481925', 'tel' => '976512489', 'dir' => 'Av. América Sur 1620, Urb. Palermo', 'ref' => 'Edificio Empresarial Piso 2', 'dep' => 'La Libertad', 'prov' => 'Trujillo', 'dist' => 'Trujillo', 'cp' => '13006', 'ruc' => null, 'razon' => null],
            ['nombres' => 'Walter Enrique', 'apellidos' => 'Poma Huanca', 'email' => 'wpoma.ferreteria@gmail.com', 'dni' => '45918204', 'tel' => '964812739', 'dir' => 'Av. Mariscal Castilla 1980, El Tambo', 'ref' => 'Frente al terminal terrestre', 'dep' => 'Junín', 'prov' => 'Huancayo', 'dist' => 'El Tambo', 'cp' => '12006', 'ruc' => '20603381924', 'razon' => 'INVERSIONES FERRETERAS MANTARO E.I.R.L.'],
            ['nombres' => 'Daniel Alejandro', 'apellidos' => 'Salazar Ruiz', 'email' => 'dsalazar.mantenimiento@gmail.com', 'dni' => '72194830', 'tel' => '938471625', 'dir' => 'Av. Sánchez Cerro 1140, Zona Industrial', 'ref' => 'Costado de grifo Primax', 'dep' => 'Piura', 'prov' => 'Piura', 'dist' => 'Piura', 'cp' => '20001', 'ruc' => null, 'razon' => null],
            ['nombres' => 'Roberto Carlos', 'apellidos' => 'Espinoza León', 'email' => 'respinoza.carpinteria@gmail.com', 'dni' => '41829304', 'tel' => '991827340', 'dir' => 'Av. Separadora Industrial 1825', 'ref' => 'Cerca a Evitamiento', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'La Molina', 'cp' => '15023', 'ruc' => '20549182736', 'razon' => 'CARPINTERÍA Y MONTAJES ESPINOZA S.A.C.'],
            ['nombres' => 'Silvia Verónica', 'apellidos' => 'Aguilar Morales', 'email' => 'silvia.aguilar@gmail.com', 'dni' => '48192037', 'tel' => '974182936', 'dir' => 'Av. La Marina 2410', 'ref' => 'Frente a Plaza San Miguel', 'dep' => 'Lima', 'prov' => 'Lima', 'dist' => 'San Miguel', 'cp' => '15088', 'ruc' => null, 'razon' => null],
        ];

        if (Schema::hasTable('clientes')) {
            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            DB::table('clientes')->truncate();
            DB::table('direccion_usuario')->truncate();
            DB::statement('SET FOREIGN_KEY_CHECKS=1');
        }

        // Eliminar el correo antiguo marta.san@gmail.com si difiere para evitar duplicidad de DNI
        DB::table('usuario')->where('email', 'marta.san@gmail.com')->delete();

        $result = [];
        foreach ($profiles as $idx => $p) {
            $existing = DB::table('usuario')->where('email', $p['email'])->first();
            $userData = [
                'nombres' => $p['nombres'],
                'apellidos' => $p['apellidos'],
                'tipo_documento' => 'DNI',
                'dni' => $p['dni'],
                'telefono' => $p['tel'],
                'password_hash' => $clientPass,
                'estado' => 'activo',
                'has_set_password' => 1,
                'segmento' => $p['ruc'] ? 'Corporativo' : 'Frecuente',
                'updated_at' => $now->copy()->subDays(60 - $idx * 3),
            ];

            if ($existing) {
                DB::table('usuario')->where('id', $existing->id)->update($userData);
                $userId = (int) $existing->id;
            } else {
                $userId = (int) DB::table('usuario')->insertGetId(array_merge($userData, [
                    'email' => $p['email'],
                    'created_at' => $now->copy()->subDays(75 - $idx * 4),
                ]));
            }

            if ($clienteRolId) {
                DB::table('usuario_rol')->updateOrInsert(['usuario_id' => $userId, 'rol_id' => $clienteRolId]);
            }

            $dirId = (int) DB::table('direccion_usuario')->insertGetId([
                'usuario_id' => $userId,
                'direccion' => $p['dir'],
                'referencia' => $p['ref'],
                'departamento' => $p['dep'],
                'provincia' => $p['prov'],
                'distrito' => $p['dist'],
                'codigo_postal' => $p['cp'],
                'principal' => 1,
                'created_at' => $now->copy()->subDays(60),
                'updated_at' => $now->copy()->subDays(10),
            ]);

            $clientePosId = null;
            if (Schema::hasTable('clientes')) {
                $clientePosId = (int) DB::table('clientes')->insertGetId([
                    'tipo_documento' => $p['ruc'] ? 'RUC' : 'DNI',
                    'numero_documento' => $p['ruc'] ?: $p['dni'],
                    'nombre_razon_social' => $p['ruc'] ? $p['razon'] : ($p['nombres'].' '.$p['apellidos']),
                    'direccion' => $p['dir'].', '.$p['dist'].', '.$p['dep'],
                    'telefono' => $p['tel'],
                    'correo' => $p['email'],
                    'usuario_id' => $userId,
                    'seed_batch' => null,
                    'created_at' => $now->copy()->subDays(55),
                    'updated_at' => $now->copy()->subDays(5),
                ]);
            }

            $result[] = array_merge($p, [
                'usuario_id' => $userId,
                'direccion_id' => $dirId,
                'cliente_pos_id' => $clientePosId,
            ]);
        }

        return $result;
    }

    private function seedRealCouponsAndPromotions(Carbon $now): array
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('producto_promocion')->truncate();
        DB::table('promociones')->truncate();
        DB::table('cupones')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        $couponRows = [
            ['codigo' => 'KIMORA5', 'tipo' => 'porcentaje', 'valor' => 5.00, 'monto_minimo' => 350.00, 'limite_usos' => 200, 'usos_actuales' => 14],
            ['codigo' => 'TALLER50', 'tipo' => 'fijo', 'valor' => 50.00, 'monto_minimo' => 900.00, 'limite_usos' => 100, 'usos_actuales' => 8],
            ['codigo' => 'SOLDADURA8', 'tipo' => 'porcentaje', 'valor' => 8.00, 'monto_minimo' => 1200.00, 'limite_usos' => 80, 'usos_actuales' => 6],
            ['codigo' => 'OBRAPRO100', 'tipo' => 'fijo', 'valor' => 100.00, 'monto_minimo' => 2200.00, 'limite_usos' => 50, 'usos_actuales' => 4],
        ];

        $couponIds = [];
        foreach ($couponRows as $cr) {
            $couponIds[$cr['codigo']] = (int) DB::table('cupones')->insertGetId([
                'codigo' => $cr['codigo'],
                'tipo' => $cr['tipo'],
                'valor' => $cr['valor'],
                'monto_minimo' => $cr['monto_minimo'],
                'fecha_inicio' => $now->copy()->subDays(30)->format('Y-m-d H:i:s'),
                'fecha_fin' => $now->copy()->addMonths(4)->format('Y-m-d H:i:s'),
                'limite_usos' => $cr['limite_usos'],
                'usos_actuales' => $cr['usos_actuales'],
                'activo' => 1,
                'unico_por_cliente' => 0,
                'combinable_points' => 1,
                'created_at' => $now->copy()->subDays(30),
                'updated_at' => $now,
            ]);
        }

        $promos = [
            ['nombre' => 'Campaña Soldadura Industrial', 'tipo' => 'porcentaje', 'valor' => 10.00, 'cat_slug' => 'soldadura-y-corte'],
            ['nombre' => 'Especial Perforación y Demolición', 'tipo' => 'porcentaje', 'valor' => 8.00, 'cat_slug' => 'perforacion-y-demolicion'],
            ['nombre' => 'Equipamiento Profesional de Taller', 'tipo' => 'fijo', 'valor' => 45.00, 'cat_slug' => 'amoladoras-y-desbaste'],
        ];

        foreach ($promos as $pr) {
            $promoId = (int) DB::table('promociones')->insertGetId([
                'nombre' => $pr['nombre'],
                'tipo_descuento' => $pr['tipo'],
                'valor_descuento' => $pr['valor'],
                'discount_type' => $pr['tipo'],
                'discount_value' => $pr['valor'],
                'fecha_inicio' => $now->copy()->subDays(15)->toDateString(),
                'fecha_fin' => $now->copy()->addMonths(2)->toDateString(),
                'activa' => 1,
                'combinable_coupon' => 0,
                'created_at' => $now->copy()->subDays(15),
                'updated_at' => $now,
            ]);

            $prodIds = DB::table('producto as p')
                ->join('producto_categoria as pc', 'pc.producto_id', '=', 'p.id')
                ->join('categoria as c', 'c.id', '=', 'pc.categoria_id')
                ->where('p.activo', 1)
                ->whereNull('p.deleted_at')
                ->where('c.slug', $pr['cat_slug'])
                ->limit(6)
                ->pluck('p.id');

            foreach ($prodIds as $pid) {
                DB::table('producto_promocion')->insert([
                    'promocion_id' => $promoId,
                    'producto_id' => $pid,
                ]);
            }
        }

        return $couponIds;
    }

    private function normalizeCatalogAndDimensions(Carbon $now): array
    {
        $rows = DB::table('variante as v')
            ->join('producto as p', 'p.id', '=', 'v.producto_id')
            ->where('p.activo', 1)
            ->whereNull('p.deleted_at')
            ->whereNull('v.deleted_at')
            ->select(
                'v.id as variante_id',
                'v.producto_id',
                'v.sku',
                'v.precio',
                'v.peso',
                'v.shipping_length_cm',
                'v.shipping_width_cm',
                'v.shipping_height_cm',
                'p.nombre',
                'p.descripcion',
                'p.garantias'
            )
            ->orderBy('p.id')
            ->get();

        $garantiaReal = "Garantía oficial de fábrica de 12 meses contra defectos de fabricación, respaldada por servicio técnico autorizado en el Perú.\nCambios o devoluciones dentro de los primeros 7 días calendario con comprobante electrónico y empaque original.";

        $variants = [];
        foreach ($rows as $r) {
            $peso = (float) ($r->peso ?: 0);
            if ($peso <= 0) {
                $peso = round(max(1.8, min(28.0, ((float) $r->precio) / 145)), 2);
            }
            $len = $r->shipping_length_cm ?: 38.0;
            $wid = $r->shipping_width_cm ?: 26.0;
            $hei = $r->shipping_height_cm ?: 28.0;

            DB::table('variante')->where('id', $r->variante_id)->update([
                'peso' => $peso,
                'shipping_length_cm' => $len,
                'shipping_width_cm' => $wid,
                'shipping_height_cm' => $hei,
                'activo' => 1,
                'updated_at' => $now,
            ]);

            $desc = trim((string) ($r->descripcion ?? ''));
            if ($desc === '' || stripos($desc, 'demostraci') !== false || stripos($desc, 'prueba') !== false) {
                $desc = '<p><strong>'.e($r->nombre).'</strong> de uso profesional e industrial, diseñado para trabajo continuo en obra, taller y mantenimiento con respaldo técnico de Inversiones Kimora.</p>';
            }

            $gar = trim((string) ($r->garantias ?? ''));
            if ($gar === '' || stripos($gar, 'demostraci') !== false || stripos($gar, 'prueba') !== false || stripos($gar, 'confirmar') !== false) {
                $gar = $garantiaReal;
            }

            DB::table('producto')->where('id', $r->producto_id)->update([
                'descripcion' => $desc,
                'garantias' => $gar,
                'envio_domicilio' => 1,
                'retiro_tienda' => 1,
                'updated_at' => $now,
            ]);

            $variants[] = [
                'variante_id' => (int) $r->variante_id,
                'producto_id' => (int) $r->producto_id,
                'sku' => $r->sku ?: ('KIM-'.str_pad((string) $r->producto_id, 5, '0', STR_PAD_LEFT)),
                'nombre' => $r->nombre,
                'precio' => (float) $r->precio,
                'costo' => round((float) $r->precio * 0.72, 2),
            ];
        }

        return $variants;
    }

    private function seedRealWebOrders(
        array $variants,
        array $customers,
        array $coupons,
        int $adminUserId,
        Carbon $now,
        array &$soldByVariant,
        array &$movementsQueue
    ): void {
        $vCount = count($variants);
        if ($vCount === 0 || empty($customers)) {
            return;
        }

        $couriers = ['Olva Courier', 'Shalom Empresarial', 'Marvisur', 'Despacho Propio Kimora'];
        $payMethods = ['Tarjeta Visa / Mastercard', 'Yape Empresarial', 'Transferencia Bancaria BCP', 'Plin Empresarial'];
        $states = ['completado', 'completado', 'enviado', 'completado', 'pagado', 'procesando'];

        for ($i = 0; $i < 24; $i++) {
            $cust = $customers[$i % count($customers)];
            $daysAgo = max(0, 42 - (int) floor($i * 1.75));
            $orderDate = $now->copy()->subDays($daysAgo)->setTime(9 + ($i % 9), 12 + (($i * 7) % 45), 0);
            $estado = $daysAgo <= 2 ? ($i % 2 === 0 ? 'pagado' : 'procesando') : ($daysAgo <= 6 ? 'enviado' : $states[$i % count($states)]);

            $itemCount = ($i % 3 === 0) ? 2 : 1;
            $chosenItems = [];
            $subtotal = 0.0;

            for ($k = 0; $k < $itemCount; $k++) {
                $v = $variants[($i * 9 + $k * 13) % $vCount];
                $qty = ($v['precio'] < 450 && $k === 0) ? 2 : 1;
                $lineTotal = round($v['precio'] * $qty, 2);
                $subtotal += $lineTotal;
                $chosenItems[] = ['v' => $v, 'qty' => $qty, 'line_total' => $lineTotal];
            }

            $descuento = 0.0;
            $cuponId = null;
            if ($i % 5 === 0 && $subtotal >= 900 && isset($coupons['TALLER50'])) {
                $descuento = 50.00;
                $cuponId = $coupons['TALLER50'];
            }

            $isLima = in_array($cust['dep'], ['Lima', 'Callao'], true);
            $costoEnvio = $subtotal >= 299 ? 0.00 : ($isLima ? 12.00 : 28.00);
            $total = round($subtotal - $descuento + $costoEnvio, 2);
            $codigo = 'KIM-2026-'.str_pad((string) (101 + $i), 5, '0', STR_PAD_LEFT);
            $courier = $isLima ? 'Despacho Propio Kimora' : $couriers[$i % 3];
            $tracking = 'PE'.str_pad((string) (840210 + $i * 37), 8, '0', STR_PAD_LEFT);
            $isFactura = ! empty($cust['ruc']);

            $dirSnapshot = json_encode([
                'destinatario' => $cust['nombres'].' '.$cust['apellidos'],
                'telefono' => $cust['tel'],
                'direccion' => $cust['dir'],
                'referencia' => $cust['ref'],
                'distrito' => $cust['dist'],
                'provincia' => $cust['prov'],
                'departamento' => $cust['dep'],
            ], JSON_UNESCAPED_UNICODE);

            $pedidoId = (int) DB::table('pedido')->insertGetId([
                'usuario_id' => $cust['usuario_id'],
                'codigo' => $codigo,
                'subtotal' => $subtotal,
                'descuento' => $descuento,
                'costo_envio' => $costoEnvio,
                'total' => $total,
                'estado' => $estado,
                'tracking_number' => in_array($estado, ['enviado', 'completado'], true) ? $tracking : null,
                'courier_name' => $courier,
                'tipo_comprobante' => $isFactura ? 'Factura' : 'Boleta',
                'documento_cliente' => $isFactura ? $cust['ruc'] : $cust['dni'],
                'nombre_facturacion' => $isFactura ? $cust['razon'] : ($cust['nombres'].' '.$cust['apellidos']),
                'direccion_facturacion' => $cust['dir'].', '.$cust['dist'].', '.$cust['dep'],
                'direccion_envio_snapshot' => $dirSnapshot,
                'cupon_id' => $cuponId,
                'puntos_usados' => 0,
                'seed_batch' => null,
                'stock_consumed_at' => $orderDate,
                'igv_porcentaje' => 18.00,
                'currency' => 'PEN',
                'dispatched_at' => in_array($estado, ['enviado', 'completado'], true) ? $orderDate->copy()->addHours(6) : null,
                'fulfilled_at' => $estado === 'completado' ? $orderDate->copy()->addDays($isLima ? 1 : 3) : null,
                'fulfillment_reference' => 'GUIA-T001-'.str_pad((string) (410 + $i), 6, '0', STR_PAD_LEFT),
                'created_at' => $orderDate,
                'updated_at' => $orderDate->copy()->addHours(4),
            ]);

            foreach ($chosenItems as $idxItem => $ci) {
                $v = $ci['v'];
                $itemDiscount = ($idxItem === 0) ? $descuento : 0.00;
                $netTotal = round($ci['line_total'] - $itemDiscount, 2);

                DB::table('pedido_item')->insert([
                    'pedido_id' => $pedidoId,
                    'variante_id' => $v['variante_id'],
                    'cantidad' => $ci['qty'],
                    'precio_unitario' => $v['precio'],
                    'producto_nombre' => $v['nombre'],
                    'sku' => $v['sku'],
                    'costo_unitario' => $v['costo'],
                    'almacen_id' => 1,
                    'discount_amount' => $itemDiscount,
                    'net_total' => $netTotal,
                    'created_at' => $orderDate,
                    'updated_at' => $orderDate,
                ]);

                $soldByVariant[$v['variante_id']] = ($soldByVariant[$v['variante_id']] ?? 0) + $ci['qty'];
                $movementsQueue[] = [
                    'variante_id' => $v['variante_id'],
                    'qty' => -$ci['qty'],
                    'costo' => $v['costo'],
                    'motivo' => "Despacho de pedido web {$codigo}",
                    'ref_tipo' => 'pedido',
                    'ref_id' => $pedidoId,
                    'usuario_id' => $adminUserId,
                    'date' => $orderDate,
                    'op_key' => "order-{$pedidoId}-var-{$v['variante_id']}-{$idxItem}",
                ];
            }

            $metodo = $payMethods[$i % count($payMethods)];
            DB::table('pago')->insert([
                'pedido_id' => $pedidoId,
                'metodo' => $metodo,
                'estado' => 'aprobado',
                'monto' => $total,
                'currency' => 'PEN',
                'created_at' => $orderDate,
                'updated_at' => $orderDate,
            ]);

            DB::table('transacciones_pago')->insert([
                'pedido_id' => $pedidoId,
                'referencia_pasarela' => 'OP-'.strtoupper(Str::random(10)),
                'pasarela' => str_contains($metodo, 'Tarjeta') ? 'niubiz' : 'transferencia_verificada',
                'monto' => $total,
                'estado' => 'approved',
                'error_message' => null,
                'created_at' => $orderDate,
                'updated_at' => $orderDate,
            ]);

            $envioEstado = match ($estado) {
                'completado' => 'entregado',
                'enviado' => 'en_camino',
                default => 'preparando',
            };
            DB::table('envio')->insert([
                'pedido_id' => $pedidoId,
                'direccion_id' => $cust['direccion_id'],
                'estado' => $envioEstado,
                'proveedor' => $courier,
                'tracking' => $tracking,
                'created_at' => $orderDate,
                'updated_at' => $orderDate->copy()->addHours(6),
            ]);
        }

        // Actualizar estadísticas reales de órdenes y LTV por cliente
        foreach ($customers as $c) {
            $stats = DB::table('pedido')
                ->where('usuario_id', $c['usuario_id'])
                ->selectRaw('COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total, MAX(created_at) as last_dt')
                ->first();
            if ($stats && $stats->cnt > 0) {
                DB::table('usuario')->where('id', $c['usuario_id'])->update([
                    'total_orders' => (int) $stats->cnt,
                    'ltv' => round((float) $stats->sum_total, 2),
                    'last_order_date' => $stats->last_dt,
                    'rfm_score' => min(555, 430 + ((int) $stats->cnt * 15)),
                ]);
            }
        }
    }

    private function seedRealPosSales(
        array $variants,
        array $customers,
        int $cajeroUserId,
        Carbon $now,
        array &$soldByVariant,
        array &$movementsQueue
    ): void {
        $vCount = count($variants);
        if ($vCount === 0 || empty($customers)) {
            return;
        }

        for ($i = 0; $i < 18; $i++) {
            $cust = $customers[($i + 3) % count($customers)];
            $daysAgo = max(0, 29 - (int) floor($i * 1.6));
            $saleDate = $now->copy()->subDays($daysAgo)->setTime(10 + ($i % 8), 5 + (($i * 11) % 50), 0);

            $v = $variants[($i * 11 + 5) % $vCount];
            $qty = ($v['precio'] < 500 && $i % 2 === 0) ? 2 : 1;
            $total = round($v['precio'] * $qty, 2);
            $baseSubtotal = round($total / 1.18, 2);
            $igv = round($total - $baseSubtotal, 2);

            $tipoComp = ! empty($cust['ruc']) ? 'factura' : ($i % 3 === 0 ? 'ticket' : 'boleta');
            $seriePrefix = $tipoComp === 'factura' ? 'F001' : ($tipoComp === 'boleta' ? 'B001' : 'T001');
            $codigoTicket = $seriePrefix.'-'.str_pad((string) (201 + $i), 6, '0', STR_PAD_LEFT);
            $metodoId = ($i % 5) + 1;
            $opKey = hash('sha256', "pos-kimora-{$codigoTicket}");

            $ventaId = (int) DB::table('ventas_pos')->insertGetId([
                'codigo_ticket' => $codigoTicket,
                'cliente_id' => $cust['cliente_pos_id'],
                'cajero_id' => $cajeroUserId,
                'metodo_pago_id' => $metodoId,
                'subtotal' => $baseSubtotal,
                'descuento' => 0.00,
                'igv' => $igv,
                'total' => $total,
                'tipo_comprobante' => $tipoComp,
                'seed_batch' => null,
                'operation_key' => $opKey,
                'operation_hash' => $opKey,
                'currency' => 'PEN',
                'created_at' => $saleDate,
                'updated_at' => $saleDate,
            ]);

            DB::table('venta_pos_items')->insert([
                'venta_pos_id' => $ventaId,
                'variante_id' => $v['variante_id'],
                'producto_nombre' => $v['nombre'],
                'sku' => $v['sku'],
                'cantidad' => $qty,
                'precio_unitario' => $v['precio'],
                'costo_unitario' => $v['costo'],
                'subtotal' => $total,
                'created_at' => $saleDate,
                'updated_at' => $saleDate,
            ]);

            DB::table('venta_pos_pagos')->insert([
                'venta_pos_id' => $ventaId,
                'metodo_pago_id' => $metodoId,
                'monto' => $total,
                'created_at' => $saleDate,
                'updated_at' => $saleDate,
            ]);

            $soldByVariant[$v['variante_id']] = ($soldByVariant[$v['variante_id']] ?? 0) + $qty;
            $movementsQueue[] = [
                'variante_id' => $v['variante_id'],
                'qty' => -$qty,
                'costo' => $v['costo'],
                'motivo' => "Venta en tienda mostrador {$codigoTicket}",
                'ref_tipo' => 'venta_pos',
                'ref_id' => $ventaId,
                'usuario_id' => $cajeroUserId,
                'date' => $saleDate,
                'op_key' => "pos-{$ventaId}-var-{$v['variante_id']}",
            ];
        }
    }

    private function buildExactTenStockAndKardex(
        array $variants,
        array $soldByVariant,
        array $movementsQueue,
        int $almacenUserId,
        Carbon $now
    ): void {
        $initialDate = $now->copy()->subDays(50)->setTime(8, 0, 0);

        // Agrupar salidas por variante ordenadas cronológicamente
        $outsByVariant = [];
        foreach ($movementsQueue as $mv) {
            $outsByVariant[$mv['variante_id']][] = $mv;
        }
        foreach ($outsByVariant as &$list) {
            usort($list, fn ($a, $b) => $a['date']->timestamp <=> $b['date']->timestamp);
        }
        unset($list);

        $kardexBatch = [];
        $stockBatch = [];
        $almacenStocksBatch = [];
        $hasAlmacenStocks = Schema::hasTable('almacen_stocks');

        foreach ($variants as $v) {
            $vid = $v['variante_id'];
            $soldQty = (int) ($soldByVariant[$vid] ?? 0);
            $initialLoad = 10 + $soldQty; // Al descontar las ventas reales queda EXACTAMENTE 10 en stock

            $running = $initialLoad;
            $kardexBatch[] = [
                'variante_id' => $vid,
                'almacen_id' => 1,
                'usuario_id' => $almacenUserId,
                'tipo' => 'entrada',
                'cantidad' => $initialLoad,
                'stock_anterior' => 0,
                'stock_nuevo' => $running,
                'costo_unitario' => $v['costo'],
                'motivo' => 'Abastecimiento de lote oficial - Almacén Central Ate',
                'referencia_tipo' => 'abastecimiento_inicial',
                'referencia_id' => 1,
                'operation_key' => "init-stock10-var-{$vid}",
                'created_at' => $initialDate,
                'updated_at' => $initialDate,
            ];

            foreach ($outsByVariant[$vid] ?? [] as $out) {
                $prev = $running;
                $running += $out['qty']; // qty es negativo
                $kardexBatch[] = [
                    'variante_id' => $vid,
                    'almacen_id' => 1,
                    'usuario_id' => $out['usuario_id'],
                    'tipo' => 'salida',
                    'cantidad' => $out['qty'],
                    'stock_anterior' => $prev,
                    'stock_nuevo' => $running,
                    'costo_unitario' => $out['costo'],
                    'motivo' => $out['motivo'],
                    'referencia_tipo' => $out['ref_tipo'],
                    'referencia_id' => $out['ref_id'],
                    'operation_key' => $out['op_key'],
                    'created_at' => $out['date'],
                    'updated_at' => $out['date'],
                ];
            }

            // Stock exacto = 10 en almacén principal (y 0 en sedes auxiliares para que tanto tienda como suma global sean exactamente 10)
            $stockBatch[] = [
                'almacen_id' => 1,
                'variante_id' => $vid,
                'cantidad' => 10,
                'created_at' => $now,
                'updated_at' => $now,
            ];

            if ($hasAlmacenStocks) {
                $almacenStocksBatch[] = [
                    'almacen_id' => 1,
                    'producto_id' => $v['producto_id'],
                    'variante_id' => $vid,
                    'stock_actual' => 10,
                    'stock_minimo' => 3,
                    'ubicacion_fisica' => 'RACK-A'.(($vid % 8) + 1),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }

            DB::table('variante')->where('id', $vid)->update(['stock' => 10, 'updated_at' => $now]);
        }

        foreach (array_chunk($kardexBatch, 200) as $chunk) {
            DB::table('inventario_movimientos')->insert($chunk);
        }
        foreach (array_chunk($stockBatch, 200) as $chunk) {
            DB::table('stock_almacen')->insert($chunk);
        }
        if ($hasAlmacenStocks && ! empty($almacenStocksBatch)) {
            $cols = Schema::getColumnListing('almacen_stocks');
            if (in_array('stock_actual', $cols, true)) {
                foreach (array_chunk($almacenStocksBatch, 200) as $chunk) {
                    DB::table('almacen_stocks')->insert($chunk);
                }
            }
        }
    }

    private function seedRealProductReviews(array $variants, array $customers, Carbon $now): void
    {
        if (empty($variants) || empty($customers)) {
            return;
        }

        $comments = [
            'Excelente rendimiento en taller metalmecánico, trabaja parejo toda la jornada sin recalentar.',
            'Llegó en 24 horas a nuestra obra en Lima con su factura electrónica y guía en regla. Equipo 100% original.',
            'Muy buena potencia y acabado robusto. Lo usamos a diario para montaje estructural y responde perfecto.',
            'Buena relación calidad-precio. El despacho a provincia por Shalom llegó súper bien embalado.',
            'Arranque suave y excelente estabilidad de trabajo. Recomendado para maestros y contratistas.',
            'Tal cual la ficha técnica. Vino completo con sus accesorios de fábrica y manual en español.',
            'Segunda compra que hacemos para la empresa en Inversiones Kimora, atención rápida y equipos garantizados.',
            'Equipo confiable para trabajo pesado en obra civil. Muy buen agarre ergonómico y bajo nivel de vibración.',
        ];

        $rows = [];
        $usedPairs = [];
        for ($i = 0; $i < 28; $i++) {
            $v = $variants[($i * 7) % count($variants)];
            $c = $customers[$i % count($customers)];
            $pairKey = $v['producto_id'].'-'.$c['usuario_id'];
            if (isset($usedPairs[$pairKey])) {
                continue;
            }
            $usedPairs[$pairKey] = true;

            $rows[] = [
                'producto_id' => $v['producto_id'],
                'usuario_id' => $c['usuario_id'],
                'calificacion' => ($i % 4 === 0) ? 4 : 5,
                'comentario' => $comments[$i % count($comments)],
                'aprobado' => 1,
                'created_at' => $now->copy()->subDays(35 - $i),
                'updated_at' => $now->copy()->subDays(35 - $i),
            ];
        }

        if (! empty($rows)) {
            DB::table('resenas')->insert($rows);
        }
    }

    private function seedRealOmnichannelAndKnowledge(array $customers, array $staffIds, Carbon $now): void
    {
        if (Schema::hasTable('omnichannel_chatbot_config')) {
            $existingBot = DB::table('omnichannel_chatbot_config')->first();
            $botPayload = [
                'bot_name' => 'Asistente KIMORA',
                'welcome_message' => '¡Hola! Soy el Asistente KIMORA. ¿En qué herramienta, máquina de soldar o equipo industrial te puedo asesorar hoy?',
                'out_of_hours_message' => 'Gracias por escribir a Inversiones Kimora. Nuestro horario comercial es de Lunes a Sábado de 8:30 AM a 7:00 PM; un asesor técnico te responderá a primera hora.',
                'bot_paused_message' => 'Un especialista técnico de Inversiones Kimora está atendiendo tu consulta en este momento.',
                'is_bot_active' => 1,
                'max_context_messages' => 10,
                'ai_temperature' => 0.7,
                'updated_at' => $now,
            ];
            if ($existingBot) {
                DB::table('omnichannel_chatbot_config')->where('id', $existingBot->id)->update($botPayload);
            } else {
                DB::table('omnichannel_chatbot_config')->insert(array_merge($botPayload, ['created_at' => $now]));
            }
        }

        if (Schema::hasTable('omnichannel_agent_configs')) {
            DB::table('omnichannel_agent_configs')->updateOrInsert(
                ['usuario_id' => $staffIds['admin']],
                ['status' => 'online', 'max_chats' => 5, 'skills' => null, 'updated_at' => $now, 'created_at' => $now]
            );
            if (! empty($staffIds['admin2']) && $staffIds['admin2'] !== $staffIds['admin']) {
                DB::table('omnichannel_agent_configs')->updateOrInsert(
                    ['usuario_id' => $staffIds['admin2']],
                    ['status' => 'offline', 'max_chats' => 5, 'skills' => null, 'updated_at' => $now, 'created_at' => $now]
                );
            }
        }

        if (Schema::hasTable('omnichannel_canned_responses')) {
            DB::table('omnichannel_canned_responses')->insert([
                ['shortcut' => '/saludo', 'title' => 'Bienvenida Comercial', 'content' => '¡Hola! Te saluda el área comercial de Inversiones Kimora. ¿Qué equipo o herramienta necesitas cotizar hoy?', 'category' => 'ventas', 'is_active' => 1, 'created_at' => $now, 'updated_at' => $now],
                ['shortcut' => '/envios', 'title' => 'Plazos y Agencias de Envío', 'content' => 'Realizamos entregas en Lima Metropolitana en 24-48 h hábiles y envíos a todo el Perú por Olva Courier, Shalom y Marvisur. En compras desde S/ 299 el envío a Lima es gratis.', 'category' => 'logistica', 'is_active' => 1, 'created_at' => $now, 'updated_at' => $now],
                ['shortcut' => '/factura', 'title' => 'Facturación Electrónica RUC', 'content' => 'Sí, todos nuestros precios incluyen IGV y emitimos Factura o Boleta Electrónica al instante para tu empresa.', 'category' => 'facturacion', 'is_active' => 1, 'created_at' => $now, 'updated_at' => $now],
                ['shortcut' => '/direccion', 'title' => 'Dirección de Sede Ate', 'content' => 'Puedes recoger sin costo en nuestra sede de Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte, Ate (Lun - Sáb de 9:00 AM a 6:30 PM).', 'category' => 'tienda', 'is_active' => 1, 'created_at' => $now, 'updated_at' => $now],
            ]);
        }

        if (Schema::hasTable('omnichannel_contacts') && Schema::hasTable('omnichannel_conversations') && count($customers) >= 4) {
            $convSpecs = [
                [
                    'cust' => $customers[1],
                    'channel' => 'whatsapp',
                    'status' => 'human_active',
                    'priority' => 'high',
                    'subject' => 'Cotización de soldadoras con Factura RUC',
                    'msgs' => [
                        ['dir' => 'inbound', 'text' => 'Buenos días, necesito cotizar 2 máquinas de soldar RONCH 280MAX con factura para nuestra empresa Estructuras Metálicas Quispe.'],
                        ['dir' => 'outbound', 'text' => '¡Buenos días Sr. Jorge! Contamos con 10 unidades disponibles en almacén central de Ate. Emitimos factura electrónica inmediata y despacho sin costo en Lima.'],
                    ],
                ],
                [
                    'cust' => $customers[6],
                    'channel' => 'whatsapp',
                    'status' => 'waiting',
                    'priority' => 'normal',
                    'subject' => 'Envío de rotomartillo Bosch a Arequipa',
                    'msgs' => [
                        ['dir' => 'inbound', 'text' => 'Hola, si compro hoy un martillo demoledor Bosch por la web, ¿por qué agencia lo despachan hacia Arequipa?'],
                        ['dir' => 'outbound', 'text' => '¡Hola César! Despachamos el mismo día hacia Arequipa mediante Shalom Empresarial o Marvisur con guía asegurada.'],
                    ],
                ],
                [
                    'cust' => $customers[2],
                    'channel' => 'web',
                    'status' => 'resolved',
                    'priority' => 'normal',
                    'subject' => 'Consulta de garantía y recojo en Ate',
                    'msgs' => [
                        ['dir' => 'inbound', 'text' => 'Buenas tardes, ¿puedo pagar con tarjeta en la web y mandar a nuestro chofer a recoger en su local de Ate?'],
                        ['dir' => 'outbound', 'text' => '¡Claro que sí Ing. Héctor! Al finalizar tu compra elige Retiro en Tienda Gratis y podrás recoger en Av. La Industrial 313 Int. 15, Ate.'],
                    ],
                ],
            ];

            foreach ($convSpecs as $idx => $cs) {
                $c = $cs['cust'];
                $msgTime = $now->copy()->subHours(6 - $idx * 2);
                $contactId = (int) DB::table('omnichannel_contacts')->insertGetId([
                    'name' => $c['nombres'].' '.$c['apellidos'],
                    'phone_number' => '+51'.$c['tel'],
                    'email' => $c['email'],
                    'usuario_id' => $c['usuario_id'],
                    'is_blocked' => 0,
                    'first_interaction_at' => $msgTime->copy()->subDays(5),
                    'last_interaction_at' => $msgTime,
                    'created_at' => $msgTime->copy()->subDays(5),
                    'updated_at' => $msgTime,
                ]);

                $lastText = end($cs['msgs'])['text'];
                $convId = (int) DB::table('omnichannel_conversations')->insertGetId([
                    'contact_id' => $contactId,
                    'assigned_user_id' => $staffIds['admin'],
                    'channel' => $cs['channel'],
                    'status' => $cs['status'],
                    'priority' => $cs['priority'],
                    'subject' => $cs['subject'],
                    'is_bot_paused' => 1,
                    'last_message_at' => $msgTime,
                    'last_message_preview' => Str::limit($lastText, 120),
                    'message_count' => count($cs['msgs']),
                    'unread_count' => $cs['status'] === 'waiting' ? 1 : 0,
                    'resolved_at' => $cs['status'] === 'resolved' ? $msgTime : null,
                    'resolved_by' => $cs['status'] === 'resolved' ? $staffIds['admin'] : null,
                    'created_at' => $msgTime->copy()->subMinutes(25),
                    'updated_at' => $msgTime,
                ]);

                foreach ($cs['msgs'] as $mIdx => $m) {
                    DB::table('omnichannel_messages')->insert([
                        'conversation_id' => $convId,
                        'contact_id' => $contactId,
                        'user_id' => $m['dir'] === 'outbound' ? $staffIds['admin'] : null,
                        'channel' => $cs['channel'],
                        'direction' => $m['dir'],
                        'message_type' => 'text',
                        'content' => $m['text'],
                        'is_ai_generated' => 0,
                        'is_private_note' => 0,
                        'is_internal_note' => 0,
                        'status' => 'delivered',
                        'created_at' => $msgTime->copy()->subMinutes((count($cs['msgs']) - $mIdx) * 4),
                        'updated_at' => $msgTime->copy()->subMinutes((count($cs['msgs']) - $mIdx) * 4),
                    ]);
                }
            }
        }

        if (Schema::hasTable('chatbot_knowledge_sources')) {
            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            if (Schema::hasTable('chatbot_knowledge_chunks')) {
                DB::table('chatbot_knowledge_chunks')->truncate();
            }
            DB::table('chatbot_knowledge_sources')->truncate();
            DB::statement('SET FOREIGN_KEY_CHECKS=1');

            $kbContent = "INVERSIONES KIMORA E.I.R.L. (Nombre comercial: KIMORA Ferretería, RUC 20547867352, Empresa Individual de Responsabilidad Limitada, Estado: Activo, Condición: Habido, Inicio de actividades: 21/10/2026) es especialista en venta de máquinas de soldar, taladros, rotomartillos, demoledores, amoladoras, herramientas inalámbricas 20V, compresoras, generadores e hidrolavadoras de marcas originales como Bosch, DeWALT, Crown, ESAB, RONCH, Makita, Miller, DWT y Neo.\n\nDomicilio fiscal y retiro en tienda: Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Lima, Perú. Horario de atención: Lunes a Sábado de 8:30 AM a 7:00 PM. Teléfono y WhatsApp comercial: +51 988 262 351. Correo de atención: ventas@kimora.pe.\n\nEnvíos y despachos: Envío gratis en Lima Metropolitana por compras a partir de S/ 1,000.00 (plazo de 24 a 48 horas hábiles). Despachos diarios a provincias por Olva Courier, Shalom Empresarial y Marvisur.\n\nMedios de pago y comprobantes: Aceptamos tarjetas Visa y Mastercard, Yape y Plin empresarial (988 262 351), transferencia bancaria BCP Soles y efectivo en tienda. Todos nuestros precios incluyen IGV (18%) y emitimos Boleta y Factura Electrónica.\n\nGarantía: Todos los equipos nuevos cuentan con 12 meses de garantía oficial de fábrica y soporte técnico autorizado.";

            $srcId = (int) DB::table('chatbot_knowledge_sources')->insertGetId([
                'title' => 'Información Comercial, Envíos, Pagos y Garantías - Inversiones Kimora',
                'type' => 'manual',
                'content' => $kbContent,
                'enabled' => 1,
                'version' => 1,
                'index_status' => 'ready',
                'indexed_at' => $now,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            if (Schema::hasTable('chatbot_knowledge_chunks')) {
                DB::table('chatbot_knowledge_chunks')->insert([
                    'source_id' => $srcId,
                    'position' => 0,
                    'content' => $kbContent,
                    'search_text' => Str::lower($kbContent),
                ]);
            }
        }
    }
}
