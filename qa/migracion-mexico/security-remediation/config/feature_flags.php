<?php

return [
    'whatsapp_business' => [
        'name' => 'WhatsApp Business Cloud API',
        'description' => 'Webhook y mensajes de la bandeja omnicanal sujetos a credenciales y pruebas de Meta.',
        'state' => 'ACTIVE',
        'dependencies' => [],
        'paths' => ['api/webhooks/whatsapp'],
    ],
    'facebook_messenger' => [
        'name' => 'Facebook Messenger',
        'description' => 'Mensajes externos sujetos a permisos y pruebas de la página autorizada.',
        'state' => 'INTEGRATION_PENDING',
        'dependencies' => [],
        'paths' => [],
    ],
    'instagram_direct' => [
        'name' => 'Instagram Direct',
        'description' => 'Conector omnicanal de Instagram sujeto a permisos y credenciales de Meta.',
        'state' => 'INTEGRATION_PENDING',
        'dependencies' => [],
        'paths' => [],
    ],
    'cms_pages' => [
        'name' => 'Editor de páginas informativas',
        'description' => 'Edición administrativa de páginas informativas; la lectura pública permanece disponible.',
        'state' => 'HIDDEN',
        'dependencies' => [],
        'paths' => ['admin/pages', 'admin/pages/*'],
    ],
];
