<?php

namespace Tests\Unit;

use App\Http\Middleware\EnforceFeatureFlags;
use App\Services\Features\FeatureFlags;
use App\Services\Omnichannel\MessengerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Database\Schema\Blueprint;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class FeatureFlagsTest extends TestCase
{
    public function test_hidden_routes_are_blocked_on_the_server_and_active_routes_pass(): void
    {
        Schema::shouldReceive('hasTable')->andReturn(false);
        $middleware = app(EnforceFeatureFlags::class);

        foreach (['admin/pages'] as $path) {
            $request = Request::create('/'.$path);
            app()->instance('request', $request);
            try {
                $middleware->handle($request, fn () => new Response('accessible'));
                $this->fail($path.' should be hidden');
            } catch (HttpException $exception) {
                $this->assertSame(404, $exception->getStatusCode());
            }
        }

        $request = Request::create('/api/webhooks/whatsapp');
        app()->instance('request', $request);
        $this->assertSame(200, $middleware->handle($request, fn () => new Response('accessible'))->getStatusCode());
    }

    public function test_pending_messenger_integration_never_calls_meta(): void
    {
        Schema::shouldReceive('hasTable')->andReturn(false);
        $request = Request::create('/admin/inbox');
        app()->instance('request', $request);
        Http::fake();

        $result = app(MessengerService::class)->sendTextMessage('recipient', 'message');

        $this->assertFalse($result['success']);
        $this->assertSame(503, $result['status_code']);
        Http::assertNothingSent();
    }

    public function test_dependency_must_be_active_before_a_feature_can_be_exposed(): void
    {
        Schema::shouldReceive('hasTable')->andReturn(false);
        config(['feature_flags.whatsapp_business.state' => 'INTEGRATION_PENDING']);
        config(['feature_flags.dependent' => [
            'name' => 'Dependiente', 'description' => 'Prueba', 'state' => 'ACTIVE',
            'dependencies' => ['whatsapp_business'], 'paths' => ['admin/dependent'],
        ]]);
        $request = Request::create('/admin/dependent');
        app()->instance('request', $request);

        $this->assertFalse(app(FeatureFlags::class)->active('dependent'));
    }

    public function test_internal_dependency_can_support_an_active_feature_without_public_access(): void
    {
        Schema::shouldReceive('hasTable')->andReturn(false);
        config([
            'feature_flags.internal_support' => [
                'name' => 'Soporte', 'description' => 'Prueba', 'state' => 'INTERNAL',
                'dependencies' => [], 'paths' => ['admin/internal-support'],
            ],
            'feature_flags.dependent' => [
                'name' => 'Dependiente', 'description' => 'Prueba', 'state' => 'ACTIVE',
                'dependencies' => ['internal_support'], 'paths' => ['admin/dependent'],
            ],
        ]);
        $request = Request::create('/admin/dependent');
        app()->instance('request', $request);
        $flags = app(FeatureFlags::class);

        $this->assertTrue($flags->active('dependent'));
        $this->assertFalse($flags->active('internal_support'));
    }

    public function test_activation_records_actor_and_rejects_missing_dependencies(): void
    {
        config(['feature_flags.whatsapp_business.state' => 'INTEGRATION_PENDING']);
        Schema::create('feature_flags', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('name');
            $table->text('description');
            $table->string('state');
            $table->json('dependencies');
            $table->bigInteger('modified_by')->nullable();
            $table->timestamps();
        });
        config(['feature_flags.dependent' => [
            'name' => 'Dependiente', 'description' => 'Prueba', 'state' => 'HIDDEN',
            'dependencies' => ['whatsapp_business'], 'paths' => ['admin/dependent'],
        ]]);
        $request = Request::create('/admin/dependent');
        app()->instance('request', $request);
        $flags = app(FeatureFlags::class);

        try {
            $flags->change('dependent', 'ACTIVE', 7);
            $this->fail('La dependencia oculta debe impedir la activación.');
        } catch (InvalidArgumentException $exception) {
            $this->assertSame(0, DB::table('feature_flags')->count());
        }

        $flags->change('whatsapp_business', 'ACTIVE', 7);
        $flags->change('dependent', 'ACTIVE', 7);
        $this->assertTrue($flags->active('dependent'));
        $this->assertSame(7, (int) DB::table('feature_flags')->where('id', 'dependent')->value('modified_by'));
    }
}
