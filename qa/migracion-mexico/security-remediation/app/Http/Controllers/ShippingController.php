<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Requests\Shipping\CalculateShippingRequest;
use App\Http\Requests\Shipping\ValidateAddressRequest;
use App\Models\Pedido;
use App\Services\Shipping\ShippingCalculationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class ShippingController extends Controller
{
    public function __construct(
        private readonly ShippingCalculationService $shippingCalculationService
    ) {}

    public function calculate(CalculateShippingRequest $request)
    {
        Log::info('Shipping calculate called', ['user_id' => auth()->id()]);

        $cart = session()->get('cart', []);

        if ($cart) \App\Services\Shipping\PickupService::validateCart($cart, 'domicilio');

        $result = $this->shippingCalculationService->calculateCost($cart, $request->input('address', []));

        return response()->json($result);
    }

    public function validateAddress(ValidateAddressRequest $request)
    {
        $validation = $this->shippingCalculationService->validateAddress($request->validated());

        return response()->json($validation);
    }

    public function trackPage(Request $request)
    {
        $request->validate(['codigo' => 'nullable|string|max:50']);
        Log::info('Tracking page accessed', ['user_id' => auth()->id(), 'query' => $request->query()]);

        $codigo = $request->query('codigo');
        if (! $codigo) {
            return redirect('/perfil')->withErrors(['error' => 'Código de pedido no proporcionado.']);
        }

        $pedido = Pedido::with('envio')->where('codigo', $codigo)->firstOrFail();
        abort_unless((int) $pedido->usuario_id === (int) auth()->id() || auth()->user()->esAdmin(), 403);

        return Inertia::render('Auth/Tracking', [
            'pedido' => $pedido,
            'trackingData' => null,
        ]);
    }
}
