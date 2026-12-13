<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Validator;

final class ProductImageInput implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value instanceof UploadedFile) {
            $validator = Validator::make(['image' => $value], [
                'image' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120',
            ]);

            if ($validator->fails()) {
                $fail($validator->errors()->first('image'));
            } else {
                try {
                    app(\App\Services\Media\OptimizedImageService::class)->validateFile($value);
                } catch (\Illuminate\Validation\ValidationException $exception) {
                    $fail($exception->validator->errors()->first());
                }
            }

            return;
        }

        if (! is_string($value) || mb_strlen($value) > 2048 || preg_match('/[\x00-\x1F]/', $value)
            || str_contains($value, '\\') || (str_contains($value, '%') && !preg_match('#^https?://#i', $value))
            || preg_match('#(^|/)\.\.(?:/|$)#', $value) || str_starts_with($value, '//')
            || !(preg_match('#^https?://#i', $value) ? filter_var($value, FILTER_VALIDATE_URL)
                : preg_match('#^(?:/?storage/|/?images/|productos/)[a-zA-Z0-9_./ -]+\.(?:jpe?g|png|webp|svg)$#iD', $value))) {
            $fail('Selecciona una imagen válida. Puedes subir JPG, PNG o WebP de hasta 5 MB.');
        }
    }
}
