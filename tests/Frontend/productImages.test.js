import test from 'node:test';
import assert from 'node:assert/strict';
import { productImageProps, optimizedAsset, imageFallback, IMAGE_FALLBACK } from '../../resources/js/utils/productImages.js';

test('managed product variants preserve origin and advertise real widths', () => {
    const source = 'https://shop.test/storage/productos/7/taladro-0123456789abcdef01234567-v1-1600.webp';
    const props = productImageProps(source, 320, '80px');
    assert.equal(props.src, source.replace('-1600.webp', '-320.webp'));
    assert.equal(props.srcSet.split(', ').length, 4);
    assert.equal(props.sizes, '80px');
    assert.equal(props.width, 320);
});

test('legacy and external images never receive invented variants', () => {
    for (const source of ['/storage/productos/legacy.jpg', 'https://other.test/image.webp']) {
        assert.deepEqual(productImageProps(source), { src: source, decoding: 'async' });
    }
    assert.equal(productImageProps(null).src, IMAGE_FALLBACK);
});

test('static product images use refreshed variants and only generated widths', () => {
    const source = '/images/optimized/products/taladro-0123456789abcdef01234567-v1-1600.webp';
    assert.equal(productImageProps(source, 160).src, source.replace('-1600.webp', '-320.webp?v=2'));
    assert.equal(productImageProps(source, 360).src, source.replace('-1600.webp', '-640.webp?v=2'));
    assert.equal(productImageProps(source, 960).src, source.replace('-1600.webp', '-960.webp?v=2'));
});

test('static banner references resolve to an optimized descriptive filename', () => {
    assert.match(optimizedAsset('/images/banners/1.png'), /rotomartillos-y-demoledores-[a-f0-9]{24}-v1-banner.webp$/);
});

test('fallback clears responsive candidates and does not repeatedly retry itself', () => {
    const removed = [];
    const image = { src: 'broken.webp', removeAttribute: key => removed.push(key) };
    imageFallback({ currentTarget: image });
    assert.equal(image.src, IMAGE_FALLBACK);
    assert.deepEqual(removed, ['srcset', 'sizes']);
    imageFallback({ currentTarget: image });
    assert.equal(image.src, IMAGE_FALLBACK);
});
