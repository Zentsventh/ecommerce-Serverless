<?php

declare(strict_types=1);

// Verify the immutable images listed in the manifest before publishing a build.
$root = dirname(__DIR__);
foreach ($argv as $argument) {
    if (str_starts_with($argument, '--root=')) $root = substr($argument, strlen('--root='));
}
$gitHead = in_array('--git-head', $argv, true);
$git = getenv('GIT_BIN') ?: 'git';
$runGit = static function (array $arguments) use ($git, $root): string {
    $process = proc_open(array_merge([$git, '-C', $root], $arguments), [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    if (!is_resource($process)) throw new RuntimeException('No se pudo iniciar Git.');
    $output = stream_get_contents($pipes[1]);
    $error = stream_get_contents($pipes[2]);
    fclose($pipes[1]); fclose($pipes[2]);
    if (proc_close($process) !== 0) throw new RuntimeException('Git: '.$error);
    return $output;
};

try {
    $manifestPath = 'public/images/optimized/manifest.json';
    $json = $gitHead ? $runGit(['show', 'HEAD:'.$manifestPath]) : file_get_contents($root.'/'.$manifestPath);
    if ($json === false) throw new RuntimeException('No se pudo leer el manifiesto de imágenes.');
    $manifest = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
    if (!is_array($manifest) || !$manifest) throw new RuntimeException('El manifiesto de imágenes está vacío o es inválido.');
    $tracked = $gitHead ? array_fill_keys(explode("\0", $runGit(['ls-tree', '-r', '-z', '--name-only', 'HEAD', '--', 'public/images/optimized'])), true) : [];
    $required = [$manifestPath => true];
    foreach ($manifest as $source => $url) {
        if (!is_string($source) || !is_string($url) || !preg_match('#^/images/optimized/(?:products|assets)/[a-z0-9-]+-[a-f0-9]{24}-v1-(?:1600|banner)\.webp$#D', $url)) {
            throw new RuntimeException('El manifiesto contiene una ruta optimizada inválida.');
        }
        $required['public'.$url] = true;
        if (str_contains($url, '/products/')) {
            foreach ([320, 640, 960] as $size) $required['public'.str_replace('-1600.webp', '-'.$size.'.webp', $url)] = true;
        }
    }
    $missing = [];
    foreach (array_keys($required) as $path) {
        if ($gitHead ? !isset($tracked[$path]) : !is_file($root.'/'.$path)) $missing[] = $path;
    }
    if ($missing) {
        fwrite(STDERR, 'Faltan '.count($missing)." archivos de imágenes: ".implode(', ', array_slice($missing, 0, 5))."\n");
        exit(1);
    }
    echo 'Imágenes verificadas: '.count($required).' archivos'.($gitHead ? ' en HEAD' : ' locales').".\n";
} catch (Throwable $e) {
    fwrite(STDERR, $e->getMessage()."\n");
    exit(1);
}
