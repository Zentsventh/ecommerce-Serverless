// Only the versioned format produced by OptimizedImageService has guaranteed siblings.
import manifest from '../../../public/images/optimized/manifest.json' with { type: 'json' };
const MANAGED = /^(.*\/(?:productos\/[1-9]\d*|images\/optimized\/products)\/[^/?#]+-[a-f0-9]{24}-v1-)(320|640|960|1600)(\.webp)(\?[^#]*)?$/;
export const IMAGE_FALLBACK = '/images/product-unavailable.svg';
const STATIC_PRODUCT = /^(\/images\/optimized\/products\/[^?#]+-v1-(?:320|640|960|1600)\.webp)(?:\?[^#]*)?$/;
const PRODUCT_SIZES = [320, 640, 960, 1600];

export function optimizedAsset(source) {
    const resolved = manifest[source] || source;
    return typeof resolved === 'string' && STATIC_PRODUCT.test(resolved)
        ? resolved.replace(STATIC_PRODUCT, '$1?v=2')
        : resolved;
}

export function productImageProps(source, size = 640, sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px') {
    const src = typeof source === 'string' && source ? optimizedAsset(source) : IMAGE_FALLBACK;
    const match = src.match(MANAGED);
    if (!match) return { src, decoding: 'async' };
    const url = (width) => `${match[1]}${width}${match[3]}${match[4] || ''}`;
    const variant = PRODUCT_SIZES.find((width) => width >= size) || 1600;
    return {
        src: url(variant),
        srcSet: PRODUCT_SIZES.map((width) => `${url(width)} ${width}w`).join(', '),
        sizes,
        width: size,
        height: size,
        decoding: 'async',
    };
}

export function imageFallback(event) {
    const image = event.currentTarget;
    image.removeAttribute('srcset');
    image.removeAttribute('sizes');
    if (!image.src.endsWith(IMAGE_FALLBACK)) image.src = IMAGE_FALLBACK;
}
