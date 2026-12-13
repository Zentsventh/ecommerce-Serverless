<?php

use App\Services\Omnichannel\ConversationAccess;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

/**
 * Canal privado para la bandeja omnicanal.
 * Solo usuarios autenticados con guard 'admin' pueden escuchar.
 */
Broadcast::channel('kimora-inbox.supervisors', fn ($user) => ConversationAccess::supervisor($user), ['guards' => ['admin']]);
Broadcast::channel('kimora-inbox.agent.{id}', fn ($user, $id) => $user->estado === 'activo'
    && (int) $user->id === (int) $id && $user->tienePermiso('gestionar_omnichannel'), ['guards' => ['admin']]);
