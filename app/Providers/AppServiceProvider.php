<?php

declare(strict_types=1);

namespace App\Providers;

use App\Models\Pedido;
use App\Observers\PedidoObserver;
use AzureOss\Storage\Blob\BlobServiceClient;
use AzureOss\Storage\BlobFlysystem\AzureBlobStorageAdapter;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\ServiceProvider;
use League\Flysystem\Filesystem;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(\App\Services\Storefront\VariantPricing::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('production')) {
            \Illuminate\Support\Facades\URL::forceScheme('https');
        }
        $caBundle = config('http.ca_bundle');
        if ($caBundle && is_file($caBundle)) {
            \Illuminate\Support\Facades\Http::globalOptions(['verify' => $caBundle]);
        }

        \Illuminate\Support\Facades\Mail::extend('smtp', function (array $config) use ($caBundle) {
            $factory = new \Symfony\Component\Mailer\Transport\Smtp\EsmtpTransportFactory;
            $scheme = $config['scheme'] ?? null;
            if (! $scheme) {
                $scheme = (($config['port'] ?? null) == 465) ? 'smtps' : 'smtp';
            }

            $dsnOptions = $config;
            unset($dsnOptions['stream'], $dsnOptions['transport']);

            $transport = $factory->create(new \Symfony\Component\Mailer\Transport\Dsn(
                $scheme,
                (string) ($config['host'] ?? '127.0.0.1'),
                $config['username'] ?? null,
                $config['password'] ?? null,
                isset($config['port']) ? (int) $config['port'] : null,
                $dsnOptions
            ));

            if (! $transport instanceof \Symfony\Component\Mailer\Transport\Smtp\SmtpTransport) {
                return $transport;
            }

            $stream = $transport->getStream();
            if ($stream instanceof \Symfony\Component\Mailer\Transport\Smtp\Stream\SocketStream) {
                if (isset($config['source_ip'])) {
                    $stream->setSourceIp($config['source_ip']);
                }
                if (isset($config['timeout'])) {
                    $stream->setTimeout((float) $config['timeout']);
                }
                $streamOptions = $stream->getStreamOptions();
                if (! empty($config['stream']['ssl']) && is_array($config['stream']['ssl'])) {
                    $streamOptions['ssl'] = array_merge($streamOptions['ssl'] ?? [], $config['stream']['ssl']);
                }
                if ($caBundle && is_file($caBundle) && (empty($streamOptions['ssl']['cafile']) || ! is_file((string) $streamOptions['ssl']['cafile']))) {
                    $streamOptions['ssl']['cafile'] = $caBundle;
                }
                $stream->setStreamOptions($streamOptions);
            }

            return $transport;
        });
        foreach (['inbox-send' => 30] as $name => $maximum) {
            \Illuminate\Support\Facades\RateLimiter::for($name, fn (\Illuminate\Http\Request $request) => \Illuminate\Cache\RateLimiting\Limit::perMinute($maximum)
                ->by($name.':'.(auth('admin')->id() ?? $request->ip())));
        }
        // Prevent N+1 issues by throwing an exception if lazy loading happens outside production
        Model::preventLazyLoading(! $this->app->isProduction());

        Pedido::observe(PedidoObserver::class);

        \Illuminate\Support\Facades\Queue::looping(function (\Illuminate\Queue\Events\Looping $event) {
            request()->attributes->remove('site_settings_snapshot');
            try {
                foreach (explode(',', $event->queue) as $queue) {
                    \Illuminate\Support\Facades\Cache::put(
                        \App\Services\Admin\Operations\PanelHealthService::workerKey($event->connectionName, trim($queue)),
                        now()->timestamp,
                        600
                    );
                }
            } catch (\Throwable $e) {
                report($e);
            }
        });

        Storage::extend('azure', function ($app, $config) {
            $client = ! empty($config['connection_string'])
                ? BlobServiceClient::fromConnectionString($config['connection_string'])
                : BlobServiceClient::fromConnectionString(
                    sprintf(
                        'DefaultEndpointsProtocol=https;AccountName=%s;AccountKey=%s;EndpointSuffix=core.windows.net',
                        (string) ($config['name'] ?? ''),
                        (string) ($config['key'] ?? '')
                    )
                );

            $containerClient = $client->getContainerClient((string) ($config['container'] ?? 'novape-uploads'));
            $adapter = new AzureBlobStorageAdapter(
                containerClient: $containerClient,
                prefix: (string) ($config['prefix'] ?? ''),
                isPublicContainer: (bool) ($config['is_public'] ?? true)
            );

            return new FilesystemAdapter(
                new Filesystem($adapter, $config),
                $adapter,
                $config
            );
        });
    }
}
