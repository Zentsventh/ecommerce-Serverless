<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $doc['coverTitle'] }}</title>
    <style>
        /* Geometría sobria para impresión estilo tesis LaTeX (11pt, A4) */
        @page {
            size: a4 portrait;
            margin: 53pt 58pt 48pt 58pt;
        }
        @page :first {
            margin: 64pt 58pt 64pt 58pt;
        }

        body {
            font-family: 'cmu serif', serif;
            font-size: 11pt;
            line-height: 1.3;
            color: #111827;
            text-align: justify;
            margin: 0;
            padding: 0;
        }

        h1, h2, h3, h4 {
            font-family: 'cmu serif', serif;
            color: #0f172a;
            text-align: left;
            page-break-after: avoid;
            margin: 0;
        }

        p {
            margin: 0 0 6pt 0;
            font-size: 11pt;
            line-height: 1.42;
        }

        .mono {
            font-family: 'cmu typewriter', monospace;
            font-size: 9.8pt;
            color: #0f172a;
        }

        /* ─── Primera Hoja: Portada limpia y centrada para impresión ─── */
        .cover-page {
            text-align: center;
            padding-top: 108pt;
        }
        .cover-title {
            font-size: 25pt;
            font-weight: bold;
            line-height: 1.22;
            color: #0f172a;
            text-align: center;
            letter-spacing: 0.2pt;
            margin: 0 0 10pt 0;
        }
        .cover-rule {
            width: 190pt;
            margin: 0 auto;
            border-top: 1.2pt solid #004797;
        }
        .cover-subtitle {
            font-size: 13.5pt;
            font-style: italic;
            color: #334155;
            text-align: center;
            margin-top: 10pt;
        }
        .cover-logo-wrap {
            margin-top: 118pt;
            text-align: center;
        }
        .cover-logo {
            width: 236pt;
            height: auto;
        }

        /* ─── Capítulos y Secciones estilo Tesis ─── */
        .part-block {
            page-break-before: always;
        }
        .part-heading {
            border-bottom: 1.1pt solid #0f172a;
            padding-bottom: 4pt;
            margin-bottom: 8pt;
            page-break-after: avoid;
        }
        .part-heading-label {
            font-family: 'cmu sans', sans-serif;
            font-size: 8.5pt;
            font-weight: bold;
            letter-spacing: 0.8pt;
            text-transform: uppercase;
            color: #004797;
            margin-bottom: 2pt;
        }
        .part-heading h1 {
            font-size: 15.5pt;
            font-weight: bold;
            line-height: 1.22;
            color: #0f172a;
        }

        .thesis-section {
            page-break-before: always;
        }
        .thesis-section.first-in-part {
            page-break-before: auto;
        }

        .section-header {
            border-bottom: 0.5pt solid #94a3b8;
            padding-bottom: 4pt;
            margin-bottom: 6pt;
            page-break-after: avoid;
        }
        .section-title {
            font-size: 13pt;
            font-weight: bold;
            line-height: 1.24;
            color: #0f172a;
        }
        .section-meta {
            font-size: 9.5pt;
            color: #334155;
            margin-top: 2pt;
            text-align: left;
        }

        .section-intro {
            font-size: 11pt;
            line-height: 1.3;
            margin: 0 0 7pt 0;
        }

        /* ─── Entorno de Figura Académica (\begin{figure}[H]) ─── */
        .thesis-figure {
            margin: 6pt 0 9pt 0;
            page-break-inside: avoid;
        }
        .thesis-figure-img-wrap {
            text-align: center;
            margin: 0 0 5pt 0;
        }
        .thesis-figure-img {
            border: 0.6pt solid #64748b;
        }
        .thesis-figure-caption {
            font-size: 10.5pt;
            line-height: 1.36;
            color: #0f172a;
            text-align: center;
            margin: 3pt 10pt 6pt 10pt;
        }

        /* ─── Tabla de explicación de componentes numerados (booktabs) ─── */
        .callout-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 3pt;
            border-top: 0.8pt solid #0f172a;
            border-bottom: 0.8pt solid #0f172a;
        }
        .callout-table th {
            font-size: 9.5pt;
            font-weight: bold;
            text-align: left;
            padding: 3pt 5pt;
            border-bottom: 0.5pt solid #475569;
            color: #0f172a;
        }
        .callout-table td {
            padding: 3.2pt 5pt;
            font-size: 10pt;
            line-height: 1.24;
            border-bottom: 0.3pt solid #cbd5e1;
            vertical-align: top;
            text-align: left;
        }
        .callout-table tr.last td {
            border-bottom: none;
        }

        /* ─── Explicación operativa paso a paso en 11pt ─── */
        .procedure-heading {
            font-size: 11pt;
            font-weight: bold;
            color: #0f172a;
            margin: 7pt 0 3pt 0;
            page-break-after: avoid;
        }
        ol.procedure-steps {
            margin: 0 0 6pt 0;
            padding-left: 18pt;
        }
        ol.procedure-steps li {
            font-size: 11pt;
            line-height: 1.26;
            margin-bottom: 1.5pt;
            text-align: justify;
        }

        .verification-line {
            border-top: 0.45pt solid #94a3b8;
            padding-top: 4pt;
            margin-top: 5pt;
            font-size: 10.5pt;
            line-height: 1.26;
            color: #1e293b;
            text-align: justify;
            page-break-inside: avoid;
        }

        /* ─── Tablas de síntesis estilo Tesis (booktabs) ─── */
        .booktabs {
            width: 100%;
            border-collapse: collapse;
            margin: 6pt 0 8pt 0;
            font-size: 9.5pt;
            border-top: 1.1pt solid #0f172a;
            border-bottom: 1.1pt solid #0f172a;
        }
        .booktabs thead th {
            border-bottom: 0.6pt solid #334155;
            padding: 4pt 5pt;
            text-align: left;
            font-weight: bold;
            color: #0f172a;
        }
        .booktabs tbody td {
            padding: 3.8pt 5pt;
            border-bottom: 0.3pt solid #cbd5e1;
            vertical-align: top;
            text-align: left;
            line-height: 1.26;
        }
        .booktabs tbody tr.last-row td {
            border-bottom: none;
        }
        .table-caption {
            font-size: 10.5pt;
            line-height: 1.36;
            color: #0f172a;
            text-align: left;
            margin: 8pt 0 4pt 0;
            page-break-after: avoid;
        }
    </style>
</head>
<body>

    {{-- ═══════════════════════════════════════════════════════════════════
         HOJA 1: PORTADA MINIMALISTA Y ELEGANTE PARA IMPRESIÓN
         ═══════════════════════════════════════════════════════════════════ --}}
    <div class="cover-page">
        <h1 class="cover-title">{{ $doc['coverTitle'] }}</h1>
        <div class="cover-rule"></div>

        @if(!empty($doc['coverSubtitle']))
            <div class="cover-subtitle">{{ $doc['coverSubtitle'] }}</div>
        @endif

        <div class="cover-logo-wrap">
            <img class="cover-logo" src="{{ $coverLogo }}" alt="Ferretería Kimora">
        </div>
    </div>

    {{-- ═══════════════════════════════════════════════════════════════════
         CONTENIDO ORDENADO POR CAPÍTULOS Y FIGURAS ESTILO TESIS
         ═══════════════════════════════════════════════════════════════════ --}}
    @foreach($doc['parts'] as $part)
        <div class="part-block">
            @if(count($doc['parts']) > 1)
                <div class="part-heading">
                    <div class="part-heading-label">Capítulo {{ $part['roman'] }}</div>
                    <h1>{{ $part['number'] }}. {{ $part['title'] }}</h1>
                </div>
            @else
                <div class="part-heading">
                    <div class="part-heading-label">Guía Operativa</div>
                    <h1>{{ $part['title'] }}</h1>
                </div>
            @endif

            @foreach($part['chapters'] as $cIndex => $chapter)
                <div class="thesis-section {{ $cIndex === 0 ? 'first-in-part' : '' }}">
                    <div class="section-header">
                        <h2 class="section-title">{{ $chapter['sectionNumber'] }}. {{ $chapter['title'] }}</h2>
                        <div class="section-meta">
                            <strong>Ubicación:</strong> <span class="mono">{{ $chapter['location'] }}</span>
                            &nbsp;·&nbsp;
                            <strong>Acceso:</strong> <span class="mono">{{ $chapter['permission'] }}</span>
                        </div>
                    </div>

                    @if(!empty($chapter['intro']))
                        <p class="section-intro">{{ $chapter['intro'] }}</p>
                    @endif

                    @foreach($chapter['screens'] as $screen)
                        @php
                            $meta = $screensMeta[$screen['src']] ?? null;
                            $wPt = $meta['widthPt'] ?? 350;
                            $hPt = $meta['heightPt'] ?? 200;
                            $hotspotPoints = $meta['points'] ?? [];
                            $legendItems = count($hotspotPoints) > 0 ? $hotspotPoints : ($screen['callouts'] ?? []);
                        @endphp

                        <div class="thesis-figure">
                            <div class="thesis-figure-img-wrap">
                                <img class="thesis-figure-img" src="{{ $images[$screen['src']] }}" alt="Figura {{ $screen['figureNumber'] }}: {{ $screen['title'] }}" style="width: {{ $wPt }}pt; height: {{ $hPt }}pt;">
                            </div>

                            <p class="thesis-figure-caption">
                                <strong>Figura {{ $screen['figureNumber'] }}.</strong>
                                <em>{{ $screen['title'] }}.</em>
                                @if(!empty($screen['description']))
                                    {{ $screen['description'] }}
                                @endif
                                @if(!empty($screen['caption']))
                                    {{ $screen['caption'] }}
                                @endif
                            </p>

                            @if(count($legendItems) > 0)
                                <table class="callout-table">
                                    <thead>
                                        <tr>
                                            <th style="width: 24pt; text-align: center;">N.º</th>
                                            <th style="width: 132pt;">Elemento de la interfaz</th>
                                            <th>Función y explicación operativa</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        @foreach($legendItems as $lIdx => $item)
                                            <tr class="{{ $loop->last ? 'last' : '' }}">
                                                <td style="text-align: center; vertical-align: middle;">
                                                    @if(!empty($badgeSvgs[$lIdx + 1]))
                                                        <img src="{{ $badgeSvgs[$lIdx + 1] }}" alt="{{ $lIdx + 1 }}" style="width: 12.5pt; height: 12.5pt; vertical-align: middle;">
                                                    @else
                                                        <strong>{{ $lIdx + 1 }}</strong>
                                                    @endif
                                                </td>
                                                <td><strong>{{ $item['title'] }}</strong></td>
                                                <td>{{ $item['text'] }}</td>
                                            </tr>
                                        @endforeach
                                    </tbody>
                                </table>
                            @endif
                        </div>
                    @endforeach

                    @if(!empty($chapter['steps']))
                        <div class="procedure-heading">Procedimiento operativo:</div>
                        <ol class="procedure-steps">
                            @foreach($chapter['steps'] as $step)
                                <li>{{ $step }}</li>
                            @endforeach
                        </ol>
                    @endif

                    @if(!empty($chapter['outcome']) || !empty($chapter['note']))
                        <div class="verification-line">
                            @if(!empty($chapter['outcome']))
                                <strong>Resultado esperado:</strong> {{ $chapter['outcome'] }}
                            @endif
                            @if(!empty($chapter['note']))
                                @if(!empty($chapter['outcome'])) &nbsp;·&nbsp; @endif
                                <strong>Control:</strong> {{ $chapter['note'] }}
                            @endif
                        </div>
                    @endif
                </div>
            @endforeach

            @if(!empty($part['referencedModules']))
                <div class="thesis-section">
                    <div class="section-header">
                        <h2 class="section-title">Módulos complementarios habilitados para esta función</h2>
                    </div>
                    <p class="table-caption">
                        <strong>Tabla 1.</strong> <em>Relación de procesos de consulta y coordinación asociados al puesto.</em>
                    </p>
                    <table class="booktabs">
                        <thead>
                            <tr>
                                <th style="width: 42%;">Módulo / Proceso</th>
                                <th style="width: 36%;">Ubicación en el sistema</th>
                                <th style="width: 22%;">Permiso requerido</th>
                            </tr>
                        </thead>
                        <tbody>
                            @foreach($part['referencedModules'] as $refMod)
                                <tr class="{{ $loop->last ? 'last-row' : '' }}">
                                    <td><strong>{{ $refMod['title'] }}</strong></td>
                                    <td><span class="mono">{{ str_replace('→', '/', $refMod['location']) }}</span></td>
                                    <td><span class="mono">{{ $refMod['permission'] }}</span></td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>
            @endif
        </div>
    @endforeach

    @if(!empty($doc['roleSummary']))
        <div class="part-block">
            <div class="part-heading">
                <div class="part-heading-label">Síntesis Organizacional</div>
                <h1>Comparativa de Opciones Visibles en el Panel por Rol</h1>
            </div>
            <p class="table-caption">
                <strong>Tabla 1.</strong> <em>Módulos visibles en Centro de operaciones, secciones del menú lateral y responsabilidades operativas según cada rol.</em>
            </p>
            <table class="booktabs">
                <thead>
                    <tr>
                        <th style="width: 19%;">Función / Rol</th>
                        <th style="width: 26%;">Áreas en Centro de operaciones</th>
                        <th style="width: 30%;">Opciones visibles en menú lateral</th>
                        <th style="width: 25%;">Tareas principales</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($doc['roleSummary'] as $roleItem)
                        <tr class="{{ $loop->last ? 'last-row' : '' }}">
                            <td>
                                <strong>{{ $roleItem['title'] }}</strong><br>
                                <span class="mono">{{ $roleItem['role'] }}</span>
                            </td>
                            <td>{{ $roleItem['areas'] }}</td>
                            <td>{{ $roleItem['menu'] }}</td>
                            <td>{{ $roleItem['tasks'] }}.</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif

</body>
</html>
