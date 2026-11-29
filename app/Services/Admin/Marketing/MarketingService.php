<?php

declare(strict_types=1);

namespace App\Services\Admin\Marketing;

use App\Models\Cupon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class MarketingService
{
    public function getBanners()
    {
        return DB::table('banners')->orderBy('orden')->get();
    }

    public function createBanner(array $data, ?UploadedFile $image): void
    {
        $position = $data['posicion'] ?? 'hero';
        $imageUrl = $image ? $this->storeBannerImage($image) : '';

        DB::table('banners')->insert([
            'titulo' => $data['titulo'],
            'subtitulo' => $data['subtitulo'] ?? null,
            'imagen_url' => $imageUrl,
            'enlace_url' => $data['enlace_url'] ?? null,
            'posicion' => $position,
            'orden' => ((int) DB::table('banners')->where('posicion', $position)->max('orden')) + 1,
            'activo' => true,
            'fecha_inicio' => $data['fecha_inicio'] ?? null,
            'fecha_fin' => $data['fecha_fin'] ?? null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        Cache::forget('home_banners');
    }

    public function updateBanner(int $id, array $data, ?UploadedFile $image = null): void
    {
        abort_unless(DB::table('banners')->where('id', $id)->exists(), 404);

        if (array_key_exists('activo', $data) && !array_key_exists('titulo', $data)) {
            $update = ['activo' => $data['activo'], 'updated_at' => now()];
        } else {
            $update = [
                'titulo' => $data['titulo'],
                'subtitulo' => $data['subtitulo'] ?? null,
                'enlace_url' => $data['enlace_url'] ?? null,
                'posicion' => $data['posicion'] ?? 'hero',
                'fecha_inicio' => $data['fecha_inicio'] ?? null,
                'fecha_fin' => $data['fecha_fin'] ?? null,
                'updated_at' => now(),
            ];
            if (array_key_exists('activo', $data)) {
                $update['activo'] = $data['activo'];
            }
            if ($image) {
                $update['imagen_url'] = $this->storeBannerImage($image);
            }
        }

        DB::table('banners')->where('id', $id)->update($update);
        Cache::forget('home_banners');
    }

    public function deleteBanner(int $id): void
    {
        abort_unless(DB::table('banners')->where('id', $id)->delete(), 404);
        Cache::forget('home_banners');
    }

    public function getCoupons()
    {
        return Cupon::orderByDesc('id')->get();
    }

    public function createCoupon(array $data): Cupon
    {
        return Cupon::create($data);
    }

    public function updateCoupon(Cupon $coupon, array $data): Cupon
    {
        $coupon->update($data);

        return $coupon;
    }

    public function deleteCoupon(Cupon $coupon): void
    {
        $coupon->delete();
    }

    private function storeBannerImage(UploadedFile $image): string
    {
        $disk = config('filesystems.default') === 'azure' ? 'azure' : 'public';
        $path = $image->storeAs('banners', Str::uuid().'.'.$image->extension(), $disk);
        if (! is_string($path) || $path === '') {
            throw new \RuntimeException('No se pudo guardar la imagen del banner.');
        }

        return $disk === 'azure' ? Storage::disk($disk)->url($path) : '/storage/'.$path;
    }
}
