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
            }

            return;
        }

        if (! is_string($value) || mb_strlen($value) > 2048 || preg_match('/[\x00-\x1F]/', $value)
            || preg_match('#(^|/)\.\.(?:/|$)#', $value) || str_starts_with($value, '//')) {
            $fail('Selecciona una imagen válida. Puedes subir JPG, PNG o WebP de hasta 5 MB.');
        }
    }
}
