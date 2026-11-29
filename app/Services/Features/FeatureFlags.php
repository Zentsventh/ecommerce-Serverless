<?php

declare(strict_types=1);

namespace App\Services\Features;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use InvalidArgumentException;

class FeatureFlags
{
    public const STATES = ['ACTIVE', 'HIDDEN', 'INTERNAL', 'PENDING', 'INTEGRATION_PENDING'];

    public function all(): array
    {
        $request = request();
        if ($request->attributes->has('feature_flags_snapshot')) {
            return $request->attributes->get('feature_flags_snapshot');
        }

        $features = config('feature_flags', []);
        if (Schema::hasTable('feature_flags')) {
            foreach (DB::table('feature_flags')->get()->keyBy('id') as $id => $row) {
                if (! isset($features[$id])) {
                    continue;
                }
                $features[$id]['state'] = $row->state;
                $features[$id]['modified_by'] = $row->modified_by;
                $features[$id]['updated_at'] = $row->updated_at;
            }
        }
        $request->attributes->set('feature_flags_snapshot', $features);

        return $features;
    }

    public function active(string $id, array $seen = []): bool
    {
        $features = $this->all();
        if (! isset($features[$id]) || isset($seen[$id]) || $features[$id]['state'] !== 'ACTIVE') {
            return false;
        }
        $seen[$id] = true;

        foreach ($features[$id]['dependencies'] as $dependency) {
            if (! $this->operational($dependency, $seen)) {
                return false;
            }
        }

        return true;
    }

    public function operational(string $id, array $seen = []): bool
    {
        $features = $this->all();
        if (! isset($features[$id]) || isset($seen[$id]) || ! in_array($features[$id]['state'], ['ACTIVE', 'INTERNAL'], true)) {
            return false;
        }
        $seen[$id] = true;

        foreach ($features[$id]['dependencies'] as $dependency) {
            if (! $this->operational($dependency, $seen)) {
                return false;
            }
        }

        return true;
    }

    public function publicStates(): array
    {
        $states = [];
        foreach (array_keys($this->all()) as $id) {
            $states[(string) $id] = $this->active((string) $id);
        }

        return $states;
    }

    public function forPath(string $path): ?string
    {
        foreach ($this->all() as $id => $feature) {
            foreach ($feature['paths'] as $pattern) {
                if (Str::is($pattern, $path)) {
                    return $id;
                }
            }
        }

        return null;
    }

    public function change(string $id, string $state, int $actorId): void
    {
        DB::transaction(function () use ($id, $state, $actorId) {
            DB::table('feature_flags')->lockForUpdate()->get(['id']);
            request()->attributes->remove('feature_flags_snapshot');
            $features = $this->all();
            if (! isset($features[$id]) || ! in_array($state, self::STATES, true)) {
                throw new InvalidArgumentException('Funcionalidad o estado inválido.');
            }
            if (in_array($state, ['ACTIVE', 'INTERNAL'], true)) {
                foreach ($features[$id]['dependencies'] as $dependency) {
                    if (! $this->operational($dependency)) {
                        throw new InvalidArgumentException('Activa primero las dependencias de esta funcionalidad.');
                    }
                }
            } else {
                foreach ($features as $otherId => $other) {
                    if ($otherId !== $id && $this->operational($otherId) && in_array($id, $other['dependencies'], true)) {
                        throw new InvalidArgumentException('Hay una funcionalidad activa que depende de esta.');
                    }
                }
            }

            DB::table('feature_flags')->upsert([[
                'id' => $id,
                'name' => $features[$id]['name'],
                'description' => $features[$id]['description'],
                'state' => $state,
                'dependencies' => json_encode($features[$id]['dependencies']),
                'modified_by' => $actorId,
                'created_at' => now(),
                'updated_at' => now(),
            ]], ['id'], ['name', 'description', 'state', 'dependencies', 'modified_by', 'updated_at']);
        });
        request()->attributes->remove('feature_flags_snapshot');
    }
}
