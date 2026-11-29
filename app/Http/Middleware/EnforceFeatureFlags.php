<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Services\Features\FeatureFlags;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceFeatureFlags
{
    public function handle(Request $request, Closure $next): Response
    {
        $flags = app(FeatureFlags::class);
        $feature = $flags->forPath($request->path());
        if ($feature !== null && ! $flags->active($feature)) {
            abort(404);
        }

        return $next($request);
    }
}
