<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Controllers\Api\CulqiWebhookController;
use App\Http\Controllers\CulqiController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

final class AdminPaymentsPageTest extends TestCase
{
    public function test_admin_payment_pages_are_removed_without_disabling_culqi_checkout(): void
    {
        $this->get('/admin/pagos')->assertNotFound();
        $this->get('/admin/pagos/exportar')->assertNotFound();
        $this->get('/admin/pagos/1')->assertNotFound();

        $routes = Route::getRoutes();
        $this->assertSame(
            CulqiController::class.'@createSession',
            $routes->match(Request::create('/api/checkout/culqi/session', 'POST'))->getActionName(),
        );
        $this->assertSame(
            CulqiController::class.'@authorize',
            $routes->match(Request::create('/api/checkout/culqi/authorize', 'POST'))->getActionName(),
        );
        $this->assertSame(
            CulqiWebhookController::class,
            $routes->match(Request::create('/api/webhooks/culqi', 'POST'))->getActionName(),
        );
    }
}
