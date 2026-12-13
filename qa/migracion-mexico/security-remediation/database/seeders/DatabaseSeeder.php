<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database with real Inversiones Kimora production-ready data.
     */
    public function run(): void
    {
        if (DB::table('producto')->where('activo', 1)->whereNull('deleted_at')->count() < 249 && class_exists(FerretecCatalogSeeder::class)) {
            $this->call(FerretecCatalogSeeder::class);
        }

        $this->call(KimuraRealDataSeeder::class);
    }
}
