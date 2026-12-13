<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Pedido;
use App\Models\ReservaStock;
use App\Services\Checkout\ApprovedPaymentCompletion;
use App\Services\Checkout\CheckoutCompletion;
use App\Services\Checkout\CheckoutService;
use App\Services\Payments\CulqiConfiguration;
use App\Services\Payments\CulqiChargeVerifier;
use App\Services\Payments\CulqiConnectionException;
use App\Services\Payments\CulqiExpiryTimestamp;
use App\Services\Payments\CulqiGateway;
use App\Services\Payments\MinorUnits;
use App\Services\Shipping\ShippingCalculationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class CulqiController extends Controller
{
    public function __construct(
        private readonly CheckoutService $checkoutService,
        private readonly ShippingCalculationService $shippingCalculationService,
        private readonly CulqiConfiguration $configuration,
        private readonly CulqiGateway $gateway,
        private readonly CulqiChargeVerifier $chargeVerifier,
        private readonly CulqiExpiryTimestamp $expiryTimestamp,
    ) {}

    public function createSession(Request $request): JsonResponse
    {
        if (! $this->configuration->enabled()) {
            return response()->json([
                'error' => 'Culqi Sandbox no está configurado. Solicita las llaves de integración y completa la configuración local.',
                'code' => 'gateway_unavailable',
            ], 503);
        }

        $lockKey = auth()->id() ? 'user:'.auth()->id() : 'session:'.hash('sha256', (string) $request->session()->getId());
        try {
            return Cache::lock('checkout:'.$lockKey, 60)->block(5, fn (): JsonResponse => $this->prepareSession($request));
        } catch (\Illuminate\Contracts\Cache\LockTimeoutException) {
            return response()->json(['error' => 'Ya estamos preparando esta compra. Espera unos segundos.'], 409);
        }
    }

    private function prepareSession(Request $request): JsonResponse
    {
        try {
            $items = session('cart', []);
            if (! is_array($items) || $items === []) {
                throw ValidationException::withMessages(['cart' => 'El carrito está vacío.']);
            }

            $contact = $request->validate([
                'email' => ['required', 'email', 'max:254'],
                'facturacion' => ['nullable', 'array'],
                'facturacion.comprobante' => ['nullable', 'in:Ticket'],
                'facturacion.dni' => ['nullable', 'regex:/^[0-9]{8}$/'],
                'facturacion.nombres' => ['nullable', 'string', 'max:255'],
                'shippingAddress.nombres' => ['required', 'string', 'max:100'],
                'shippingAddress.apellidos' => ['required', 'string', 'max:100'],
                'shippingAddress.celular' => ['required', 'regex:/^\+?[0-9\s-]{7,20}$/'],
                'shippingAddress.doc' => ['required', 'string', 'max:20'],
                'shippingAddress.tipoDoc' => ['nullable', 'in:DNI,CE,PASAPORTE'],
                'shippingAddress.referencia' => ['nullable', 'string', 'max:255'],
                'shippingAddress.tipo' => ['nullable', 'string', 'max:50'],
                'shippingAddress.codigo_postal' => ['nullable', 'regex:/^[0-9]{5}$/'],
                'shippingAddress.guardarDireccion' => ['nullable', 'boolean'],
                'shippingAddress.pickup_location_id' => ['required_if:deliveryType,tienda', 'nullable', 'integer'],
                'deliveryType' => ['required', 'in:domicilio,tienda'],
                'shippingAddress' => ['required', 'array'],
                'shippingAddress.direccion' => ['required_if:deliveryType,domicilio', 'nullable', 'string', 'max:255'],
                'shippingAddress.distrito' => ['required_if:deliveryType,domicilio', 'nullable', 'string', 'max:100'],
                'usePoints' => ['nullable', 'boolean'],
                'coupon' => ['nullable', 'string', 'max:100'],
            ]);

            $address = $contact['shippingAddress'];
            $deliveryType = (string) $contact['deliveryType'];
            \App\Services\Shipping\PickupService::validateCart($items, $deliveryType);
            $address['delivery_type'] = $deliveryType;
            if ($deliveryType === 'tienda') {
                $address['pickup'] = \App\Services\Shipping\PickupService::select((int) $address['pickup_location_id']);
                $address['guardarDireccion'] = false;
            }

            $shippingQuote = $deliveryType === 'tienda'
                ? ['costo' => 0.0, 'source' => 'pickup', 'courier' => 'Retiro en tienda', 'test' => false]
                : $this->shippingCalculationService->calculateCost($items, array_merge($address, [
                    'departamento' => 'LIMA',
                    'provincia' => 'LIMA',
                    'distrito' => $address['distrito'],
                ]));
            $shippingCost = (float) $shippingQuote['costo'];
            $usePoints = filter_var($request->input('usePoints', false), FILTER_VALIDATE_BOOLEAN);
            $checkoutData = $this->checkoutService->validateAndCalculateTotal(
                $items,
                $contact['coupon'] ?? null,
                $shippingCost,
                $usePoints,
            );
            if (! is_numeric($checkoutData['totalConDescuento']) || (float) $checkoutData['totalConDescuento'] <= 0) {
                throw ValidationException::withMessages(['payment' => 'El importe de pago debe ser mayor que cero.']);
            }

            $environment = $this->configuration->mode();
            $quoteHash = hash('sha256', json_encode([
                $checkoutData,
                $address,
                $request->only(['email', 'facturacion', 'deliveryType']),
                auth()->id(),
                $environment,
            ], JSON_THROW_ON_ERROR));
            $pendingCode = session('checkout_pedido');
            if ($pendingCode) {
                $pendingOrderId = Pedido::where('codigo', $pendingCode)->value('id');
                $activeAttempt = $pendingOrderId
                    ? DB::table('payment_reconciliations')->where('pedido_id', $pendingOrderId)
                        ->whereIn('status', ['authorizing', 'requires_action', 'approved', 'needs_review'])->first()
                    : null;
                if ($activeAttempt) {
                    return response()->json(['error' => 'Este pago está en verificación. No vuelvas a pagar; contacta a soporte con el código '.$pendingCode.'.'], 409);
                }
            }

            $cachedQuote = session('culqi_quote');
            if (is_array($cachedQuote) && ($cachedQuote['hash'] ?? null) === $quoteHash && ($cachedQuote['expires'] ?? 0) > time() + 60) {
                $cachedAttempt = DB::table('payment_reconciliations')->where('purchase_number', $cachedQuote['purchase_number'] ?? '')
                    ->where('provider', 'culqi')->where('status', 'prepared')->where('expires_at', '>', now())->first();
                if ($cachedAttempt) {
                    return response()->json($this->sessionPayload($cachedAttempt, $checkoutData, $shippingCost, $shippingQuote, $quoteHash));
                }
            }

            $address['email'] = $contact['email'];
            $address['shipping_quote'] = $shippingQuote;
            session(['checkout_guest_email' => $contact['email']]);
            $this->checkoutService->reserveStock($items, $request->session()->getId());

            $billing = $contact['facturacion'] ?? [];
            $document = ($billing['dni'] ?? '') ?: $address['doc'];
            $billingName = ($billing['nombres'] ?? '') ?: trim($address['nombres'].' '.$address['apellidos']);
            $order = $this->checkoutService->createPendingOrder(
                $checkoutData,
                $address,
                $document,
                $billingName,
                $address['direccion'] ?? null,
                'Ticket',
                $shippingCost,
            );
            $amountMinor = MinorUnits::fromDecimal((string) $order->total);
            if ($amountMinor < 1) {
                throw ValidationException::withMessages(['payment' => 'El importe de pago debe ser mayor que cero.']);
            }
            $order->update(['checkout_fingerprint' => $quoteHash]);

            DB::table('payment_reconciliations')->where('pedido_id', $order->id)->where('provider', 'culqi')
                ->where('status', 'prepared')->update(['status' => 'expired', 'updated_at' => now()]);

            $purchaseNumber = 'CULQI-'.strtoupper((string) Str::ulid());
            $attemptId = DB::table('payment_reconciliations')->insertGetId([
                'purchase_number' => $purchaseNumber,
                'pedido_id' => $order->id,
                'amount' => MinorUnits::toDecimal($amountMinor),
                'amount_minor' => $amountMinor,
                'currency' => 'PEN',
                'provider' => 'culqi',
                'payment_method' => 'card',
                'environment' => 'test',
                'checkout_session_hash' => hash('sha256', $request->session()->getId()),
                'status' => 'prepared',
                'reference_hash' => hash('sha256', 'prepared:'.$purchaseNumber),
                'quote_hash' => $quoteHash,
                'expires_at' => now()->addMinutes(14),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $attempt = $this->findAttempt($attemptId);
            $this->prepareYapeOrder($attempt, $order);
            $attempt = $this->findAttempt($attemptId);
            $payload = $this->sessionPayload($attempt, $checkoutData, $shippingCost, $shippingQuote, $quoteHash);
            session(['culqi_quote' => [
                'hash' => $quoteHash,
                'purchase_number' => $purchaseNumber,
                'expires' => $this->expiryTimestamp->from(data_get($attempt, 'expires_at')),
            ]]);

            return response()->json($payload);
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (\Throwable $exception) {
            Log::warning('Culqi checkout preparation failed.', ['exception' => get_class($exception)]);

            return response()->json(['error' => $exception instanceof \InvalidArgumentException ? $exception->getMessage() : 'No pudimos preparar el pago. Revisa el carrito e inténtalo nuevamente.'], 422);
        }
    }

    /** @param array<string, mixed> $checkoutData @param array<string, mixed> $shippingQuote @return array<string, mixed> */
    private function sessionPayload(object $attempt, array $checkoutData, float $shippingCost, array $shippingQuote, string $quoteHash): array
    {
        return [
            'publicKey' => $this->configuration->publicKey(),
            'mode' => 'test',
            'methods' => [
                'card' => (bool) $this->configuration->status()['methods']['card'],
                'yape' => (bool) $this->configuration->status()['methods']['yape']
                    && (int) $attempt->amount_minor >= 600
                    && (int) $attempt->amount_minor <= 200000
                    && is_string($attempt->provider_order_reference ?? null),
            ],
            'orderId' => $attempt->provider_order_reference ?? null,
            'purchaseNumber' => $attempt->purchase_number,
            'amount' => (int) $attempt->amount_minor,
            'amountPEN' => MinorUnits::toDecimal((int) $attempt->amount_minor),
            'currency' => 'PEN',
            'expiresAt' => $this->expiryTimestamp->from(data_get($attempt, 'expires_at')) * 1000,
            'quoteKey' => $quoteHash,
            'items' => array_values($checkoutData['cart']),
            'summary' => [
                'subtotal' => (float) $checkoutData['total'],
                'couponDiscount' => (float) min($checkoutData['total'], max(0, $checkoutData['descuentoMonto'] - $checkoutData['puntosUsados'] / 10)),
                'pointsDiscount' => (float) ($checkoutData['puntosUsados'] / 10),
                'shipping' => $shippingCost,
            ],
            'shipping' => $shippingQuote,
            'successUrl' => URL::temporarySignedRoute('checkout.culqi.success', now()->addMinutes(30), ['pedido' => Pedido::findOrFail($attempt->pedido_id)->codigo]),
        ];
    }

    public function authorize(Request $request): JsonResponse
    {
        if (! $this->configuration->enabled()) {
            return response()->json(['error' => 'Culqi Sandbox no está disponible.', 'code' => 'gateway_unavailable'], 503);
        }

        $paymentMethod = $request->input('paymentMethod');
        $data = $request->validate([
            'purchaseNumber' => ['required', 'string', 'regex:/^CULQI-[0-9A-HJKMNP-TV-Z]{26}$/'],
            'paymentMethod' => ['required', 'in:card,yape'],
            'token' => ['required', 'string', $paymentMethod === 'yape' ? 'regex:/^ype_test_[A-Za-z0-9]+$/' : 'regex:/^tkn_test_[A-Za-z0-9]+$/'],
            'deviceId' => [$paymentMethod === 'yape' ? 'nullable' : 'required', 'uuid'],
            'threeDs' => ['nullable', 'array'],
            'threeDs.eci' => ['required_with:threeDs', 'string', 'max:8'],
            'threeDs.xid' => ['required_with:threeDs', 'string', 'max:256'],
            'threeDs.cavv' => ['required_with:threeDs', 'string', 'max:512'],
            'threeDs.protocolVersion' => ['required_with:threeDs', 'string', 'max:16'],
            'threeDs.directoryServerTransactionId' => ['nullable', 'string', 'max:128'],
        ]);

        $attempt = DB::table('payment_reconciliations')->where('purchase_number', $data['purchaseNumber'])
            ->where('provider', 'culqi')->first();
        if (! $attempt || ! hash_equals((string) $attempt->checkout_session_hash, hash('sha256', $request->session()->getId()))) {
            abort(404);
        }
        if ($paymentMethod === 'yape' && (
            ! $this->configuration->yapeEnabled()
            || ! $attempt->provider_order_reference
            || (int) $attempt->amount_minor < 600
            || (int) $attempt->amount_minor > 200000
        )) {
            return response()->json(['error' => 'Yape no está disponible para este importe o intento.'], 422);
        }
        if ($paymentMethod === 'card' && ! $this->configuration->status()['methods']['card']) {
            return response()->json(['error' => 'El pago con tarjeta no está disponible.'], 422);
        }

        if (! hash_equals((string) $attempt->reference_hash, hash('sha256', 'prepared:'.$data['purchaseNumber']))
            && ! hash_equals((string) $attempt->reference_hash, hash('sha256', $data['token']))) {
            return response()->json(['error' => 'El intento de pago no coincide con esta sesión.'], 409);
        }

        if ($attempt->status === 'applied') {
            $order = Pedido::whereKey($attempt->pedido_id)->firstOrFail();
            $this->checkoutService->finalizeSuccessAction($order->codigo, $order->direccion_envio_snapshot['email'] ?? $order->usuario?->email);
            app(CheckoutCompletion::class)->clearSuccessfulCheckout($order);
            return response()->json(['status' => 'approved', 'redirectUrl' => $this->successUrl((int) $attempt->pedido_id)]);
        }

        $order = Pedido::whereKey($attempt->pedido_id)->firstOrFail();
        if (strtolower($order->estado) !== 'pendiente'
            || (int) $attempt->amount_minor !== MinorUnits::fromDecimal((string) $order->total)
            || $attempt->currency !== 'PEN'
            || ! DB::table('checkout_benefit_reservations')->where('pedido_id', $order->id)->where('expires_at', '>', now())->exists()) {
            return response()->json(['error' => 'La cotización o reserva venció. Actualiza la sesión de pago antes de continuar.'], 409);
        }

        $claimed = DB::transaction(function () use ($attempt, $data, $order, $paymentMethod): bool {
            Pedido::whereKey($order->id)->lockForUpdate()->firstOrFail();
            $locked = DB::table('payment_reconciliations')->where('id', $attempt->id)->lockForUpdate()->firstOrFail();
            if (! in_array($locked->status, ['prepared', 'requires_action'], true)) {
                return false;
            }
            if ($locked->status === 'requires_action'
                && ! hash_equals((string) $locked->reference_hash, hash('sha256', $data['token']))) {
                return false;
            }
            if ($locked->status === 'prepared'
                && (! $locked->expires_at || \Carbon\Carbon::parse($locked->expires_at)->isPast())) {
                DB::table('payment_reconciliations')->where('id', $locked->id)->update(['status' => 'expired', 'updated_at' => now()]);
                return false;
            }

            return DB::table('payment_reconciliations')->where('id', $locked->id)->where('status', $locked->status)
                ->update([
                    'status' => 'authorizing',
                    'payment_method' => $paymentMethod,
                    'reference_hash' => hash('sha256', $data['token']),
                    'review_due_at' => now()->addMinutes(5),
                    'updated_at' => now(),
                ]) === 1;
        });

        if (! $claimed) {
            return response()->json(['error' => 'Este intento ya se procesó o venció. Actualiza la sesión antes de volver a pagar.'], 409);
        }

        $payload = [
            'amount' => (int) $attempt->amount_minor,
            'currency_code' => 'PEN',
            'email' => (string) ($order->direccion_envio_snapshot['email'] ?? $order->usuario?->email ?? ''),
            'source_id' => $data['token'],
            'capture' => true,
            'description' => 'Pedido KIMORA '.$order->codigo,
            'metadata' => [
                'order_code' => (string) $order->codigo,
                'purchase_number' => (string) $attempt->purchase_number,
            ],
        ];
        if ($paymentMethod === 'card') {
            $payload['antifraud_details'] = $this->antifraudDetails($order, $data['deviceId']);
        }
        if (isset($data['threeDs'])) {
            $payload['authentication_3DS'] = $data['threeDs'];
        }

        try {
            $result = $this->gateway->createCharge($payload);
        } catch (CulqiConnectionException) {
            $this->markNeedsReview((int) $attempt->id, 'provider_timeout');
            return response()->json(['error' => 'Culqi no confirmó el resultado. No vuelvas a pagar; el intento quedó en verificación.'], 409);
        } catch (\Throwable $exception) {
            $this->markNeedsReview((int) $attempt->id, 'provider_error');
            Log::error('Culqi charge call failed.', ['attempt_id' => $attempt->id, 'exception' => get_class($exception)]);
            return response()->json(['error' => 'No pudimos confirmar el resultado del pago. El intento quedó en verificación.'], 409);
        }

        $chargeId = $result['body']['id'] ?? null;
        $hasChargeReference = in_array($result['status'], [200, 201], true)
            && ($result['body']['object'] ?? null) === 'charge'
            && $this->isChargeReference($chargeId);
        $providerRequestsThreeDs = in_array($result['status'], [200, 201], true)
            && ($result['body']['status'] ?? null) === 'requires_action';

        // Culqi's public 3DS pages disagree about whether HTTP 200 or 201
        // represents an approved charge. Accept either only when a charge
        // reference is present, then rely on the authenticated GET below.
        if (! $hasChargeReference && $paymentMethod === 'card' && ($result['status'] === 200 || $providerRequestsThreeDs)) {
            DB::table('payment_reconciliations')->where('id', $attempt->id)->where('status', 'authorizing')->update([
                'status' => 'requires_action',
                'error' => null,
                'updated_at' => now(),
            ]);
            return response()->json(['status' => 'requires_action', 'token' => $data['token'], 'deviceId' => $data['deviceId']]);
        }

        if ($result['status'] >= 500) {
            $this->markNeedsReview((int) $attempt->id, 'provider_server_error');
            return response()->json(['error' => 'Culqi no confirmó el resultado. No vuelvas a pagar; el intento quedó en verificación.'], 409);
        }

        if (! $hasChargeReference) {
            if ($result['status'] >= 400 && $result['status'] < 500) {
                DB::table('payment_reconciliations')->where('id', $attempt->id)->where('status', 'authorizing')->update([
                    'status' => 'declined', 'error' => 'provider_declined', 'updated_at' => now(),
                ]);
                $this->releaseReservations($order);
                return response()->json(['error' => 'Culqi no autorizó el pago. Revisa los datos o intenta con otro medio.'], 422);
            }

            $this->markNeedsReview((int) $attempt->id, 'unrecognized_provider_response');
            return response()->json(['error' => 'La respuesta de Culqi no pudo verificarse. El intento quedó en revisión.'], 409);
        }

        $chargeId = (string) $chargeId;
        DB::table('payment_reconciliations')->where('id', $attempt->id)->where('status', 'authorizing')->update([
            'provider_reference' => $chargeId,
            'updated_at' => now(),
        ]);

        try {
            $verified = $this->gateway->retrieveCharge($chargeId);
        } catch (\Throwable $exception) {
            $this->markNeedsReview((int) $attempt->id, 'charge_verification_unavailable');
            Log::error('Culqi charge verification failed.', ['attempt_id' => $attempt->id, 'exception' => get_class($exception)]);
            return response()->json(['error' => 'Culqi recibió el pago, pero no pudimos verificarlo. El intento quedó en revisión.'], 409);
        }

        $attempt->provider_reference = $chargeId;
        if ($verified['status'] !== 200 || ! $this->chargeVerifier->matches($verified['body'], $attempt, $chargeId)) {
            $this->markNeedsReview((int) $attempt->id, 'charge_verification_mismatch');
            return response()->json(['error' => 'Los datos de la aprobación no coinciden con el pedido. El intento quedó en revisión.'], 409);
        }

        try {
            $order = $this->markApprovedAndApply((int) $attempt->id, $chargeId);
            $this->checkoutService->finalizeSuccessAction($order->codigo, $order->direccion_envio_snapshot['email'] ?? $order->usuario?->email);
            app(CheckoutCompletion::class)->clearSuccessfulCheckout($order);
            return response()->json(['status' => 'approved', 'redirectUrl' => $this->successUrl($order->id)]);
        } catch (\Throwable $exception) {
            Log::error('Verified Culqi payment awaits local application.', ['attempt_id' => $attempt->id, 'exception' => get_class($exception)]);
            return response()->json(['error' => 'Culqi confirmó el pago, pero el pedido necesita revisión. No vuelvas a pagar.'], 409);
        }
    }

    private function markApprovedAndApply(int $attemptId, string $providerReference): Pedido
    {
        DB::transaction(function () use ($attemptId, $providerReference): void {
            $attempt = DB::table('payment_reconciliations')->where('id', $attemptId)->lockForUpdate()->firstOrFail();
            Pedido::whereKey($attempt->pedido_id)->lockForUpdate()->firstOrFail();
            if ($attempt->status === 'applied') {
                return;
            }
            if (! in_array($attempt->status, ['authorizing', 'requires_action', 'approved'], true)) {
                throw new \RuntimeException('El intento no puede pasar a aprobado desde su estado actual.');
            }

            DB::table('payment_reconciliations')->where('id', $attemptId)->update([
                'status' => 'approved',
                'provider_reference' => $providerReference,
                'approved_at' => $attempt->approved_at ?? now(),
                'error' => null,
                'updated_at' => now(),
            ]);
        });

        $attempt = DB::table('payment_reconciliations')->find($attemptId);
        return app(ApprovedPaymentCompletion::class)->apply($attemptId, $providerReference);
    }

    private function markNeedsReview(int $attemptId, string $reason): void
    {
        DB::table('payment_reconciliations')->where('id', $attemptId)->whereIn('status', ['authorizing', 'requires_action'])
            ->update(['status' => 'needs_review', 'error' => $reason, 'review_due_at' => now(), 'updated_at' => now()]);
    }

    private function releaseReservations(Pedido $order): void
    {
        if ($order->checkout_session_id) {
            ReservaStock::where('session_id', $order->checkout_session_id)->delete();
        }
        DB::table('checkout_benefit_reservations')->where('pedido_id', $order->id)->delete();
    }

    /** @return array<string, mixed> */
    private function antifraudDetails(Pedido $order, string $deviceId): array
    {
        $address = $order->direccion_envio_snapshot ?? [];
        $names = preg_split('/\s+/', trim((string) ($order->nombre_facturacion ?? 'Cliente')), 2) ?: ['Cliente'];
        $first = (string) ($names[0] ?? 'Cliente');
        $last = (string) ($names[1] ?? '');

        return array_filter([
            'address' => $address['direccion'] ?? 'Retiro en tienda',
            'address_city' => $address['distrito'] ?? 'Lima',
            'country_code' => 'PE',
            'first_name' => mb_substr($first, 0, 100),
            'last_name' => mb_substr($last, 0, 100),
            'phone_number' => preg_replace('/\D+/', '', (string) ($address['celular'] ?? '')),
            'device_finger_print_id' => $deviceId,
        ], static fn ($value): bool => $value !== null && $value !== '');
    }

    private function prepareYapeOrder(object $attempt, Pedido $order): void
    {
        if (! $this->configuration->yapeEnabled()
            || (int) $attempt->amount_minor < 600
            || (int) $attempt->amount_minor > 200000) {
            return;
        }

        $snapshot = $order->direccion_envio_snapshot ?? [];
        $phone = preg_replace('/\D+/', '', (string) ($snapshot['celular'] ?? ''));
        $names = preg_split('/\s+/', trim((string) ($order->nombre_facturacion ?? 'Cliente')), 2) ?: ['Cliente'];
        $email = (string) ($snapshot['email'] ?? $order->usuario?->email ?? '');
        $firstName = trim((string) ($names[0] ?? ''));
        $lastName = trim((string) ($names[1] ?? ''));
        if (strlen($phone) !== 9
            || ! filter_var($email, FILTER_VALIDATE_EMAIL)
            || mb_strlen($email) > 50
            || mb_strlen($firstName) < 2
            || mb_strlen($firstName) > 50
            || mb_strlen($lastName) < 2
            || mb_strlen($lastName) > 50) {
            return;
        }

        try {
            $result = $this->gateway->createOrder([
                'amount' => (int) $attempt->amount_minor,
                'currency_code' => 'PEN',
                'description' => 'Pedido KIMORA '.$order->codigo,
                'order_number' => (string) $attempt->purchase_number,
                'expiration_date' => (string) now()->addMinutes(13)->timestamp,
                'client_details' => [
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'email' => $email,
                    'phone_number' => $phone,
                ],
                'confirm' => true,
                'metadata' => [
                    'order_code' => (string) $order->codigo,
                    'purchase_number' => (string) $attempt->purchase_number,
                ],
            ]);
        } catch (CulqiConnectionException $exception) {
            Log::warning('Culqi Yape order could not be confirmed.', [
                'attempt_id' => $attempt->id,
                'exception' => class_basename($exception),
            ]);
            return;
        }

        $orderId = $result['body']['id'] ?? null;
        if ($result['status'] !== 201
            || ($result['body']['object'] ?? null) !== 'order'
            || ! is_string($orderId)
            || preg_match('/^ord_test_[A-Za-z0-9]{16}$/', $orderId) !== 1) {
            Log::warning('Culqi Yape order was not created.', [
                'attempt_id' => $attempt->id,
                'http_status' => $result['status'],
            ]);
            return;
        }

        DB::table('payment_reconciliations')->where('id', $attempt->id)->update([
            'provider_order_reference' => $orderId,
            'updated_at' => now(),
        ]);
    }

    private function findAttempt(int $attemptId): object
    {
        $attempt = DB::table('payment_reconciliations')->find($attemptId);
        if (! is_object($attempt)) {
            throw new \RuntimeException('No se pudo recuperar el intento de pago creado.');
        }

        return $attempt;
    }

    private function isChargeReference(mixed $reference): bool
    {
        return is_string($reference) && preg_match('/^chr_test_[A-Za-z0-9]+$/', $reference) === 1;
    }

    private function successUrl(int $orderId): string
    {
        $order = Pedido::findOrFail($orderId);
        return URL::temporarySignedRoute('checkout.culqi.success', now()->addMinutes(30), ['pedido' => $order->codigo]);
    }

    public function success(Request $request)
    {
        abort_unless($request->hasValidSignature(), 403);
        $order = Pedido::where('codigo', $request->query('pedido'))->first();
        abort_unless($order && DB::table('payment_reconciliations')
            ->where('pedido_id', $order->id)
            ->where('provider', 'culqi')
            ->where('status', 'applied')
            ->exists(), 404);

        return inertia('CheckoutSuccess', [
            'pedido' => $order->only(['codigo', 'estado', 'total', 'created_at', 'direccion_envio_snapshot', 'invoice_snapshot']),
            'orderAccessUrl' => URL::temporarySignedRoute('store.order.access', now()->addDays(60), ['codigo' => $order->codigo]),
            'comprobante' => null,
        ]);
    }

}
