<?php

declare(strict_types=1);

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Features\FeatureFlags;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class FeatureFlagController extends Controller
{
    public function index(Request $request, FeatureFlags $flags): Response
    {
        abort_unless($request->user('admin')?->esAdmin(), 403);

        return Inertia::render('Admin/Ajustes/FeatureFlags', [
            'features' => $flags->all(),
            'states' => FeatureFlags::STATES,
        ]);
    }

    public function update(Request $request, string $id, FeatureFlags $flags): RedirectResponse
    {
        abort_unless($request->user('admin')?->esAdmin(), 403);
        $data = $request->validate(['state' => 'required|in:ACTIVE,HIDDEN,INTERNAL,PENDING,INTEGRATION_PENDING']);

        try {
            $flags->change($id, $data['state'], (int) $request->user('admin')->id);
        } catch (InvalidArgumentException $exception) {
            return back()->withErrors(['state' => $exception->getMessage()]);
        }

        return back()->with('success', 'Estado de la funcionalidad actualizado.');
    }
}
