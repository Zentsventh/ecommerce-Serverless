<?php

namespace App\Policies;

use App\Models\Carrito;
use App\Models\Usuario;

/**
 * Política de autorización para el carrito.
 */
class CartPolicy
{
    public function view(Usuario $user, Carrito $cart): bool
    {
        return $user->estado === 'activo' && ($user->esAdmin() || (int) $cart->usuario_id === (int) $user->id);
    }

    public function create(Usuario $user): bool
    {
        return $user->estado === 'activo';
    }

    public function update(Usuario $user, Carrito $cart): bool
    {
        return $user->estado === 'activo' && ($user->esAdmin() || (int) $cart->usuario_id === (int) $user->id);
    }

    public function delete(Usuario $user, Carrito $cart): bool
    {
        return $user->estado === 'activo' && $user->esAdmin();
    }
}
