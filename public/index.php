<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$cpanelAppPath = '/home/zentdev/ferreteria-kimora-app';
$basePath = (is_dir($cpanelAppPath) && file_exists($cpanelAppPath.'/vendor/autoload.php'))
    ? $cpanelAppPath
    : dirname(__DIR__);

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = $basePath.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require $basePath.'/vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once $basePath.'/bootstrap/app.php';

if (realpath(__DIR__) !== realpath($basePath.'/public')) {
    $app->usePublicPath(__DIR__);
}

$app->handleRequest(Request::capture());
