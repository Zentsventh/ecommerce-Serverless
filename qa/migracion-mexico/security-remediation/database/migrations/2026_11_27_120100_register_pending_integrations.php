<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();
        foreach (['whatsapp_business', 'facebook_messenger'] as $id) {
            $feature = config("feature_flags.{$id}");
            DB::table('feature_flags')->insertOrIgnore([
                'id' => $id,
                'name' => $feature['name'],
                'description' => $feature['description'],
                'state' => $feature['state'],
                'dependencies' => json_encode($feature['dependencies']),
                'modified_by' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        // Preserve activation history and user changes.
    }
};
