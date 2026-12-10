<?php

declare(strict_types=1);

namespace App\Services\Admin;

use Barryvdh\DomPDF\Facade\Pdf;
use Barryvdh\DomPDF\PDF as DomPdfWrapper;

final class ManualPdfService
{
    private const FIGURE_MAX_WIDTH_PT = 340.0;

    private const FIGURE_MAX_HEIGHT_PT = 196.0;

    /**
     * Build a printable PDF for the selected manual.
     *
     * @param  array<string, mixed>  $library
     * @return array{filename: string, content: string}
     */
    public function render(array $library, string $manualId): array
    {
        @ini_set('memory_limit', '512M');
        @set_time_limit(120);

        /** @var array<string, array<int, array{x:int|float,y:int|float,title:string,text:string}>> $annotations */
        $annotations = require resource_path('manuals/screen-annotations.php');

        if ($manualId === 'completo') {
            abort_unless((bool) ($library['fullLibrary'] ?? false), 404);
            $document = $this->buildCompleteDocument($library);
        } else {
            $book = collect($library['books'])->firstWhere('id', $manualId);
            abort_unless(is_array($book), 404);
            $document = $this->buildSingleBookDocument($library, $book);
        }

        $cacheDir = storage_path('framework/cache/manuals');
        if (! is_dir($cacheDir)) {
            mkdir($cacheDir, 0775, true);
        }

        $templateMtime = (int) @filemtime(resource_path('views/pdf/manual.blade.php'));
        $serviceMtime = (int) @filemtime(__FILE__);
        $screenVersions = collect($document['parts'])
            ->flatMap(fn ($part) => collect($part['chapters'])->flatMap(fn ($chapter) => collect($chapter['screens'] ?? [])->pluck('src')))
            ->unique()->mapWithKeys(function ($src) {
                $file = resource_path('manuals/images/'.preg_replace('/\.png$/', '.jpg', basename($src)));
                return [$src => is_file($file) ? hash_file('sha256', $file) : null];
            })->all();
        $cacheKey = hash('sha256', json_encode([
            'v3-thesis-role-panels',
            $manualId,
            $library['version'] ?? '',
            $templateMtime,
            $serviceMtime,
            hash_file('sha256', resource_path('manuals/screen-annotations.php')),
            $screenVersions,
            $document,
        ], JSON_THROW_ON_ERROR));
        $cacheFile = $cacheDir.'/'.$cacheKey.'.pdf';

        if (! app()->runningUnitTests() && is_file($cacheFile) && filesize($cacheFile) > 1024) {
            return [
                'filename' => (string) $document['filename'],
                'content' => (string) file_get_contents($cacheFile),
            ];
        }

        $coverLogoPath = is_file(public_path('images/logo-kimura-color-original.png'))
            ? '/images/logo-kimura-color-original.png'
            : (string) $library['logo'];

        $assets = $this->collectVisualAssets($document['parts'], $coverLogoPath, $annotations);

        $fontDir = storage_path('fonts');
        if (! is_dir($fontDir)) {
            mkdir($fontDir, 0775, true);
        }

        $chrootDirs = array_values(array_unique(array_filter([
            realpath(base_path()) ?: base_path(),
            realpath(public_path()) ?: public_path(),
            realpath(base_path('public')) ?: base_path('public'),
            realpath($fontDir) ?: $fontDir,
            realpath($cacheDir) ?: $cacheDir,
        ])));

        $wrapper = Pdf::setPaper('a4', 'portrait')->setOptions([
            'isRemoteEnabled' => false,
            'isHtml5ParserEnabled' => true,
            'isFontSubsettingEnabled' => true,
            'dpi' => 96,
            'fontDir' => $fontDir,
            'fontCache' => $fontDir,
            'chroot' => $chrootDirs,
            'defaultFont' => 'cmu serif',
        ]);

        $this->registerComputerModernFonts($wrapper);

        $wrapper->loadView('pdf.manual', [
            'doc' => $document,
            'coverLogo' => $assets['images'][$coverLogoPath],
            'images' => $assets['images'],
            'screensMeta' => $assets['screensMeta'],
            'badgeSvgs' => $this->buildNumberBadgeSvgs(12),
        ]);

        $dompdf = $wrapper->getDomPDF();
        $dompdf->render();

        $canvas = $dompdf->getCanvas();
        $metrics = $dompdf->getFontMetrics();
        $serifRegular = $metrics->getFont('cmu serif', 'normal');
        $serifItalic = $metrics->getFont('cmu serif', 'italic');
        $serifBold = $metrics->getFont('cmu serif', 'bold');

        $headerRight = mb_strimwidth((string) $document['runningLabel'], 0, 56, '…');

        $canvas->page_script(function (int $pageNumber, int $pageCount, $canvas) use ($serifRegular, $serifItalic, $serifBold, $headerRight): void {
            if ($pageNumber <= 1) {
                return;
            }

            // Sober academic running header (pages >= 2)
            $canvas->text(58, 27, 'Manuales - Ferretería Kimora', $serifItalic, 8.8, [0.18, 0.22, 0.28]);
            $rightWidth = $canvas->get_text_width($headerRight, $serifRegular, 8.8);
            $canvas->text(537 - $rightWidth, 27, $headerRight, $serifRegular, 8.8, [0.28, 0.33, 0.41]);
            $canvas->line(58, 42, 537, 42, [0.58, 0.64, 0.72], 0.45);

            // Sober academic running footer with page numbering
            $canvas->line(58, 798, 537, 798, [0.58, 0.64, 0.72], 0.45);
            $pageLabel = "Página {$pageNumber} de {$pageCount}";
            $pageWidth = $canvas->get_text_width($pageLabel, $serifBold, 9.0);
            $canvas->text((595.28 - $pageWidth) / 2, 805, $pageLabel, $serifBold, 9.0, [0.12, 0.16, 0.23]);
        });

        $content = $dompdf->output();
        if (! app()->runningUnitTests()) {
            @file_put_contents($cacheFile, $content);
        }

        return [
            'filename' => (string) $document['filename'],
            'content' => $content,
        ];
    }

    private function registerComputerModernFonts(DomPdfWrapper $wrapper): void
    {
        $metrics = $wrapper->getDomPDF()->getFontMetrics();
        $map = [
            [['family' => 'cmu serif', 'style' => 'normal', 'weight' => 'normal'], 'cmu-serif-500-roman.ttf'],
            [['family' => 'cmu serif', 'style' => 'normal', 'weight' => 'bold'], 'cmu-serif-700-roman.ttf'],
            [['family' => 'cmu serif', 'style' => 'italic', 'weight' => 'normal'], 'cmu-serif-500-italic.ttf'],
            [['family' => 'cmu serif', 'style' => 'italic', 'weight' => 'bold'], 'cmu-serif-700-italic.ttf'],
            [['family' => 'cmu typewriter', 'style' => 'normal', 'weight' => 'normal'], 'cmu-typewriter-text-500-roman.ttf'],
            [['family' => 'cmu typewriter', 'style' => 'normal', 'weight' => 'bold'], 'cmu-typewriter-text-700-roman.ttf'],
            [['family' => 'cmu sans', 'style' => 'normal', 'weight' => 'normal'], 'cmu-sans-serif-500-roman.ttf'],
            [['family' => 'cmu sans', 'style' => 'normal', 'weight' => 'bold'], 'cmu-sans-serif-700-roman.ttf'],
        ];

        foreach ($map as [$style, $filename]) {
            $path = resource_path('fonts/cmu/'.$filename);
            if (is_file($path)) {
                $metrics->registerFont($style, $path);
            }
        }
    }

    /**
     * Build a clean, concise single-volume PDF without introductory fluff.
     *
     * @param  array<string, mixed>  $library
     * @param  array<string, mixed>  $book
     * @return array<string, mixed>
     */
    private function buildSingleBookDocument(array $library, array $book): array
    {
        $isRoleGuide = ($book['category'] ?? '') === 'funciones';
        $coreChapters = [];
        $referencedModules = [];
        $seenScreens = [];

        foreach ($book['chapters'] as $ch) {
            if ($isRoleGuide && ($ch['permissionGranted'] ?? true) === false) {
                continue;
            }
            if ($isRoleGuide && str_starts_with((string) $ch['id'], 'referencia-')) {
                $referencedModules[] = [
                    'title' => (string) $ch['title'],
                    'location' => (string) ($ch['location'] ?? '—'),
                    'permission' => (string) ($ch['permission'] ?? 'General'),
                ];

                continue;
            }

            $filteredScreens = [];
            foreach ($ch['screens'] ?? [] as $sc) {
                $src = (string) $sc['src'];
                if ($book['id'] === 'tienda' && isset($seenScreens[$src])) {
                    continue;
                }
                $seenScreens[$src] = true;
                $filteredScreens[] = $sc;
            }

            if ($filteredScreens === [] && ! empty($ch['screens']) && $book['id'] === 'tienda') {
                continue;
            }

            $chCopy = $ch;
            if ($filteredScreens !== []) {
                $chCopy['screens'] = $filteredScreens;
            }
            $coreChapters[] = $chCopy;
        }

        $figureCounter = 0;
        $preparedChapters = $this->prepareChaptersForThesis($coreChapters, 1, false, $figureCounter);

        return [
            'id' => (string) $book['id'],
            'filename' => 'manual-'.$book['id'].'-v'.$library['version'].'.pdf',
            'coverTitle' => 'Manuales - Ferretería Kimora',
            'coverSubtitle' => (string) $book['title'],
            'runningLabel' => (string) $book['title'],
            'parts' => [
                [
                    'number' => 1,
                    'roman' => 'I',
                    'title' => (string) $book['title'],
                    'chapters' => $preparedChapters,
                    'referencedModules' => $referencedModules,
                ],
            ],
            'roleSummary' => [],
        ];
    }

    /**
     * Build the concise, zero-duplication, thesis-ordered Complete Manual covering all 38 unique screens.
     *
     * @param  array<string, mixed>  $library
     * @return array<string, mixed>
     */
    private function buildCompleteDocument(array $library): array
    {
        $roleBooks = collect($library['books'])
            ->filter(static fn (array $book): bool => ($book['category'] ?? '') === 'funciones')
            ->filter(static fn (array $book): bool => ($book['id'] ?? '') !== 'mi-funcion')
            ->values();

        $figureCounter = 0;
        $parts = [];
        foreach ($roleBooks as $roleIndex => $book) {
            $coreChapters = collect($book['chapters'] ?? [])
                ->filter(static fn (array $chapter): bool => ! str_starts_with((string) ($chapter['id'] ?? ''), 'referencia-'))
                ->filter(static fn (array $chapter): bool => ($chapter['permissionGranted'] ?? true) !== false)
                ->values()
                ->all();

            $parts[] = [
                'number' => $roleIndex + 1,
                'roman' => $this->romanNumber($roleIndex + 1),
                'title' => (string) $book['title'],
                'chapters' => $this->prepareChaptersForThesis($coreChapters, $roleIndex + 1, true, $figureCounter),
                'referencedModules' => [],
            ];
        }

        $roleSummary = [];

        return [
            'id' => 'completo',
            'filename' => 'manual-panel-kimora-v'.$library['version'].'.pdf',
            'coverTitle' => 'Manuales - Ferreteria Kimora',
            'coverSubtitle' => 'Manuales por rol del panel de control',
            'runningLabel' => 'Manuales del Panel de Control',
            'parts' => $parts,
            'roleSummary' => $roleSummary,
        ];
    }

    private function romanNumber(int $number): string
    {
        $values = [10 => 'X', 9 => 'IX', 5 => 'V', 4 => 'IV', 1 => 'I'];
        $roman = '';
        foreach ($values as $value => $symbol) {
            while ($number >= $value) {
                $roman .= $symbol;
                $number -= $value;
            }
        }
        return $roman;
    }

    /**
     * Normalize each chapter into a concise, single-page thesis section with sequential Figure numbers.
     *
     * @param  array<int, array<string, mixed>>  $chapters
     * @return array<int, array<string, mixed>>
     */
    private function prepareChaptersForThesis(array $chapters, int $partNumber, bool $multiPart, int &$figureCounter): array
    {
        $prepared = [];

        foreach ($chapters as $idx => $ch) {
            $sectionNumber = $multiPart ? ($partNumber.'.'.($idx + 1)) : (string) ($idx + 1);

            $primarySteps = [];
            if (! empty($ch['sections'][0]['steps']) && is_array($ch['sections'][0]['steps'])) {
                $primarySteps = array_slice(array_values($ch['sections'][0]['steps']), 0, 3);
            }

            $screens = [];
            foreach ($ch['screens'] ?? [] as $sc) {
                $figureCounter++;
                $screens[] = [
                    'figureNumber' => $figureCounter,
                    'src' => (string) $sc['src'],
                    'title' => (string) $sc['title'],
                    'description' => (string) ($sc['description'] ?? ''),
                    'caption' => (string) ($sc['caption'] ?? ''),
                    'callouts' => $sc['callouts'] ?? [],
                ];
            }

            $prepared[] = [
                'sectionNumber' => $sectionNumber,
                'title' => (string) $ch['title'],
                'intro' => (string) ($ch['intro'] ?? ''),
                'location' => str_replace('→', '/', (string) ($ch['location'] ?? 'General')),
                'permission' => ! empty($ch['permission'])
                    ? (string) $ch['permission'].(! empty($ch['adminOnly']) ? ' (rol admin)' : '')
                    : (! empty($ch['adminOnly']) ? 'Rol admin' : 'Público / General'),
                'steps' => $primarySteps,
                'outcome' => (string) ($ch['outcome'] ?? ''),
                'note' => (string) ($ch['screenNote'] ?? ''),
                'screens' => $screens,
            ];
        }

        return $prepared;
    }

    /**
     * Collect local resolved file paths + pre-composited annotated high-DPI JPEGs.
     *
     * @param  array<int, array<string, mixed>>  $parts
     * @param  array<string, array<int, array{x:int|float,y:int|float,title:string,text:string}>>  $annotations
     * @return array{images: array<string, string>, screensMeta: array<string, array<string, mixed>>}
     */
    private function collectVisualAssets(array $parts, string $logoPath, array $annotations): array
    {
        $screenPaths = collect($parts)
            ->flatMap(fn (array $part) => collect($part['chapters'])->flatMap(fn (array $ch) => collect($ch['screens'] ?? [])->pluck('src')))
            ->push($logoPath)
            ->unique()
            ->values();

        $images = [];
        $screensMeta = [];

        foreach ($screenPaths as $path) {
            $pathStr = (string) $path;
            abort_unless((bool) preg_match('#^/images/(?:manuals/)?[a-zA-Z0-9_-]+\.png$#', $pathStr), 500);

            $isManualScreen = str_starts_with($pathStr, '/images/manuals/');
            $pdfPath = $isManualScreen ? (string) preg_replace('/\.png$/', '.jpg', $pathStr) : $pathStr;
            $file = $isManualScreen
                ? resource_path('manuals/images/'.basename($pdfPath))
                : public_path(ltrim($pdfPath, '/'));
            if (! is_file($file)) {
                $file = base_path('public/'.ltrim($pdfPath, '/'));
            }
            abort_unless(is_file($file), 500);
            $resolved = realpath($file) ?: $file;

            if ($isManualScreen) {
                $size = @getimagesize($resolved) ?: [1280, 800];
                $imgW = max(1, (int) $size[0]);
                $imgH = max(1, (int) $size[1]);
                $boxW = self::FIGURE_MAX_WIDTH_PT;
                $boxH = round($boxW * ($imgH / $imgW), 2);
                if ($boxH > self::FIGURE_MAX_HEIGHT_PT) {
                    $scale = self::FIGURE_MAX_HEIGHT_PT / $boxH;
                    $boxW = round($boxW * $scale, 2);
                    $boxH = self::FIGURE_MAX_HEIGHT_PT;
                }

                $screenKey = basename($pathStr, '.png');
                $roleScreenBase = ['pos-cajero' => 'pos', 'inventario-almacen' => 'inventario', 'kardex-almacen' => 'kardex', 'inbox-atencion' => 'inbox', 'pedidos-atencion' => 'pedidos'];
                $points = $annotations[$screenKey] ?? $annotations[$roleScreenBase[$screenKey] ?? ''] ?? [];

                $annotatedPath = $points !== []
                    ? $this->renderAnnotatedScreenJpeg($resolved, $screenKey, $points, $imgW, $imgH)
                    : $resolved;

                $images[$pathStr] = str_replace('\\', '/', $annotatedPath);
                $screensMeta[$pathStr] = [
                    'widthPt' => $boxW,
                    'heightPt' => $boxH,
                    'points' => $points,
                ];
            } else {
                $images[$pathStr] = str_replace('\\', '/', $resolved);
            }
        }

        return ['images' => $images, 'screensMeta' => $screensMeta];
    }

    /**
     * Render crisp numbered callout markers and connector lines directly onto a cached high-DPI JPEG.
     *
     * @param  array<int, array{x:int|float,y:int|float,title:string,text:string}>  $points
     */
    private function renderAnnotatedScreenJpeg(string $sourceFile, string $screenKey, array $points, int $imgW, int $imgH): string
    {
        if (! function_exists('imagecreatefromjpeg')) {
            return $sourceFile;
        }

        $outDir = storage_path('framework/cache/manuals/screens');
        if (! is_dir($outDir)) {
            mkdir($outDir, 0775, true);
        }

        $hash = substr(hash('sha256', 'v3'.(string) @filemtime($sourceFile).json_encode($points)), 0, 16);
        $targetFile = $outDir.'/'.$screenKey.'-'.$hash.'.jpg';
        if (is_file($targetFile) && filesize($targetFile) > 1024) {
            return realpath($targetFile) ?: $targetFile;
        }

        $im = @imagecreatefromjpeg($sourceFile);
        if (! $im) {
            return $sourceFile;
        }

        imagealphablending($im, true);
        if (function_exists('imageantialias')) {
            @imageantialias($im, true);
        }

        $white = (int) imagecolorallocate($im, 255, 255, 255);
        $blue = (int) imagecolorallocate($im, 0, 71, 151);
        $navy = (int) imagecolorallocate($im, 15, 23, 42);
        $halo = (int) imagecolorallocatealpha($im, 0, 71, 151, 92);
        $fontFile = resource_path('fonts/cmu/cmu-sans-serif-700-roman.ttf');
        $scale = max(0.85, $imgW / 1100.0);
        $radius = (int) round(17 * $scale);

        foreach ($points as $idx => $pt) {
            $num = (string) ($idx + 1);
            $tx = (int) round(($pt['x'] / 100.0) * $imgW);
            $ty = (int) round(($pt['y'] / 100.0) * $imgH);

            $offsetX = $pt['x'] > 85 ? -4.5 : 4.5;
            $offsetY = $pt['y'] < 10 ? 7.5 : -7;

            $bx = (int) round(max($radius + 8, min($imgW - $radius - 8, (($pt['x'] + $offsetX) / 100.0) * $imgW)));
            $by = (int) round(max($radius + 8, min($imgH - $radius - 8, (($pt['y'] + $offsetY) / 100.0) * $imgH)));

            imagesetthickness($im, max(4, (int) round(5 * $scale)));
            imageline($im, $bx, $by, $tx, $ty, $white);
            imagesetthickness($im, max(2, (int) round(2.5 * $scale)));
            imageline($im, $bx, $by, $tx, $ty, $blue);
            imagesetthickness($im, 1);

            $dotD = (int) round(13 * $scale);
            imagefilledellipse($im, $tx, $ty, $dotD + 4, $dotD + 4, $white);
            imagefilledellipse($im, $tx, $ty, $dotD, $dotD, $blue);

            imagefilledellipse($im, $bx, $by, ($radius * 2) + 10, ($radius * 2) + 10, $halo);
            imagefilledellipse($im, $bx, $by, ($radius * 2) + 5, ($radius * 2) + 5, $white);
            imagefilledellipse($im, $bx, $by, $radius * 2, $radius * 2, $blue);

            if (is_file($fontFile) && function_exists('imagettftext')) {
                $fontSize = round(12.5 * $scale, 1);
                $bbox = imagettfbbox($fontSize, 0, $fontFile, $num);
                if (is_array($bbox)) {
                    $tw = abs($bbox[4] - $bbox[0]);
                    $th = abs($bbox[5] - $bbox[1]);
                    $textX = (int) round($bx - ($tw / 2) - 1);
                    $textY = (int) round($by + ($th / 2));
                    imagettftext($im, $fontSize, 0, $textX, $textY, $white, $fontFile, $num);
                }
            } else {
                imagestring($im, 5, $bx - 4, $by - 7, $num, $white);
            }
        }

        imagerectangle($im, 0, 0, $imgW - 1, $imgH - 1, $navy);

        imagejpeg($im, $targetFile, 94);
        imagedestroy($im);

        return realpath($targetFile) ?: $targetFile;
    }

    /**
     * Build crisp pure-vector SVG numbered circle badges for figure callout legends.
     *
     * @return array<int, string>
     */
    private function buildNumberBadgeSvgs(int $max): array
    {
        $badges = [];
        for ($i = 1; $i <= $max; $i++) {
            $svg = sprintf(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#004797"/><text x="12" y="16.2" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="12.5" font-weight="bold" fill="#ffffff">%d</text></svg>',
                $i
            );
            $badges[$i] = 'data:image/svg+xml;base64,'.base64_encode($svg);
        }

        return $badges;
    }
}
