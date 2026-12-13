import test from 'node:test';
import assert from 'node:assert/strict';
import { getWeightPresentation } from '../../resources/js/utils/productWeight.js';

test('with conflicting weights the customer sees a confirmation request, not contradictory values', () => {
    const result = getWeightPresentation(2.5, 'MARCA: Crown\nPESO: 1.7 KG\nPOTENCIA: 600W', [{ nombre: 'Peso', valor: '1.7 kg' }]);
    assert.equal(result.conflict, true);
    assert.equal(result.resolvedWeight, null);
    assert.match(result.description, /PESO: Por confirmar/);
    assert.equal(result.specs[0].valor, 'Por confirmar');
});

test('detects conflicting weight lines even without a colon separator', () => {
    const result = getWeightPresentation(2.5, 'PESO   2,2 KG\nPOTENCIA   750W', []);
    assert.equal(result.conflict, true);
    assert.equal(result.resolvedWeight, null);
});

test('matching, missing and gram-based weights remain intact', () => {
    assert.equal(getWeightPresentation(1.7, 'PESO: 1700 g').conflict, false);
    assert.equal(getWeightPresentation(1.7, 'PESO: 1700 g').resolvedWeight, 1.7);
    assert.equal(getWeightPresentation(null, 'PESO: 1,7 kg').conflict, false);
    assert.equal(getWeightPresentation(null, 'PESO: 1,7 kg').resolvedWeight, 1.7);
    assert.equal(getWeightPresentation(null, 'POTENCIA: 800W').resolvedWeight, null);
    assert.equal(getWeightPresentation(1.7, 'PESO: 1,7 kg').conflict, false);
});
