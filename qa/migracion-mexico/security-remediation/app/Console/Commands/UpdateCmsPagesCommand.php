<?php

namespace App\Console\Commands;

use App\Models\ConfiguracionSitio;
use App\Models\Page;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class UpdateCmsPagesCommand extends Command
{
    protected $signature = 'cms:populate';
    protected $description = 'Crea páginas informativas iniciales de KIMORA sin sobrescribir contenido existente.';

    public function handle(): int
    {
        $pages = [
            'nosotros' => ['Quiénes somos', 'INVERSIONES KIMORA E.I.R.L. prepara una tienda de herramientas y artículos de ferretería. Los productos mostrados son una referencia visual; su disponibilidad debe confirmarse.'],
            'trabaja-con-nosotros' => ['Trabaja con nosotros', 'Para consultas sobre oportunidades, comunícate con INVERSIONES KIMORA mediante los canales de contacto publicados en la tienda.'],
            'terminos' => ['Términos y condiciones', 'Las condiciones definitivas de venta, entrega y garantía se informarán antes de habilitar operaciones comerciales.'],
            'privacidad' => ['Privacidad', 'INVERSIONES KIMORA tratará los datos de sus clientes conforme a la normativa peruana aplicable. La política detallada está pendiente de aprobación.'],
            'ayuda' => ['Centro de ayuda', 'Para consultar un pedido o producto, utiliza los canales de atención que figuren en la tienda.'],
            'devoluciones' => ['Cambios y devoluciones', 'Las condiciones de cambio y devolución serán informadas y aprobadas por INVERSIONES KIMORA antes de iniciar ventas.'],
            'faq' => ['Preguntas frecuentes', 'Consulta disponibilidad, pagos y entregas con INVERSIONES KIMORA antes de confirmar tu compra.'],
        ];

        DB::transaction(function () use ($pages): void {
            foreach ($pages as $slug => [$title, $body]) {
                if (Page::where('slug', $slug)->exists()) continue;
                $sections = [['heading' => $title, 'body' => '<p>'.e($body).'</p>']];
                Page::create(['slug' => $slug, 'title' => $title, 'is_active' => true, 'sections' => $sections]);
                ConfiguracionSitio::establecer('page_'.$slug, json_encode($sections, JSON_UNESCAPED_UNICODE));
            }
        });

        $this->info('Páginas iniciales de KIMORA verificadas.');
        return self::SUCCESS;
    }
}
