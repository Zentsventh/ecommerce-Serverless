import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMA_DISTRICTS, resolveLimaDistrictFromNominatim } from '../../resources/js/utils/limaDistricts.js';

test('maps Huaycán in Nominatim suburb/town directly to Ate', () => {
    const result = resolveLimaDistrictFromNominatim(
        {
            display_name: 'Avenida José Carlos Mariátegui, Huaycán, Ate, Lima, Perú',
            address: {
                road: 'Avenida José Carlos Mariátegui',
                town: 'Huaycán',
                state: 'Lima',
            },
        },
        LIMA_DISTRICTS
    );

    assert.equal(result.district, 'Ate');
    assert.equal(result.outOfCoverage, false);
});

test('resolves Ate when Nominatim only includes Ate inside display_name', () => {
    const result = resolveLimaDistrictFromNominatim(
        {
            display_name: 'Zona C, Urb. Los Andes, Ate, Lima Metropolitana, Perú',
            address: {
                suburb: 'Urb. Los Andes',
                state: 'Lima Metropolitana',
            },
        },
        LIMA_DISTRICTS
    );

    assert.equal(result.district, 'Ate');
    assert.equal(result.outOfCoverage, false);
});

test('prefers San Juan de Miraflores over Miraflores and resolves Surco/Manchay aliases', () => {
    const sjm = resolveLimaDistrictFromNominatim(
        { address: { suburb: 'Pamplona Alta', city_district: 'San Juan de Miraflores' } },
        LIMA_DISTRICTS
    );
    const surco = resolveLimaDistrictFromNominatim(
        { address: { suburb: 'Monterrico', city_district: 'Surco' } },
        LIMA_DISTRICTS
    );
    const manchay = resolveLimaDistrictFromNominatim(
        { address: { village: 'Huertos de Manchay' } },
        LIMA_DISTRICTS
    );

    assert.equal(sjm.district, 'San Juan de Miraflores');
    assert.equal(surco.district, 'Santiago de Surco');
    assert.equal(manchay.district, 'Pachacámac');
});

test('marks non-Lima provinces and external departments as out of coverage', () => {
    const callao = resolveLimaDistrictFromNominatim(
        { address: { city_district: 'Bellavista', county: 'Provincia Constitucional del Callao', state: 'Callao' } },
        LIMA_DISTRICTS
    );
    const arequipa = resolveLimaDistrictFromNominatim(
        { address: { city_district: 'Yanahuara', county: 'Arequipa', state: 'Arequipa' } },
        LIMA_DISTRICTS
    );

    assert.equal(callao.district, null);
    assert.equal(callao.outOfCoverage, true);
    assert.equal(arequipa.district, null);
    assert.equal(arequipa.outOfCoverage, true);
});
