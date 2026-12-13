<?php

namespace App\Policies;

use App\Models\Pedido;
use App\Models\Usuario;

/**
 * Política de autorización para pedidos.
 */
class OrderPolicy
{
    public function view(Usuario $user, Pedido $order): bool
    {
        return $user->estado === 'activo' && ($user->tienePermiso('ver_pedidos') || (int) $order->usuario_id === (int) $user->id);
    }

    public function create(Usuario $user): bool
    {
        return $user->estado === 'activo';
    }

    public function update(Usuario $user, Pedido $order): bool
    {
        return $user->estado === 'activo' && $user->tienePermiso('editar_pedido');
    }

    public function delete(Usuario $user, Pedido $order): bool
    {
        return $user->estado === 'activo' && $user->esAdmin();
    }
}
