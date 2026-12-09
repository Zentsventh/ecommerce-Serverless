export const LIMA_DISTRICTS = [
    'Ancón',
    'Ate',
    'Barranco',
    'Breña',
    'Carabayllo',
    'Chaclacayo',
    'Chorrillos',
    'Cieneguilla',
    'Comas',
    'El Agustino',
    'Independencia',
    'Jesús María',
    'La Molina',
    'La Victoria',
    'Lima',
    'Lince',
    'Los Olivos',
    'Lurigancho',
    'Lurín',
    'Magdalena del Mar',
    'Miraflores',
    'Pachacámac',
    'Pucusana',
    'Pueblo Libre',
    'Puente Piedra',
    'Punta Hermosa',
    'Punta Negra',
    'Rímac',
    'San Bartolo',
    'San Borja',
    'San Isidro',
    'San Juan de Lurigancho',
    'San Juan de Miraflores',
    'San Luis',
    'San Martín de Porres',
    'San Miguel',
    'Santa Anita',
    'Santa María del Mar',
    'Santa Rosa',
    'Santiago de Surco',
    'Surquillo',
    'Villa El Salvador',
    'Villa María del Triunfo',
];

export const DISTRICT_ZONE_ALIASES = {
    'cercado de lima': 'Lima',
    'lima cercado': 'Lima',
    'barrios altos': 'Lima',
    'santa beatriz': 'Lima',
    'huaycan': 'Ate',
    'comunidad urbana autogestionaria de huaycan': 'Ate',
    'vitarte': 'Ate',
    'ate vitarte': 'Ate',
    'santa clara': 'Ate',
    'horacio zeballos': 'Ate',
    'salamanca': 'Ate',
    'mayorazgo': 'Ate',
    'puruchuco': 'Ate',
    'valdiviezo': 'Ate',
    'ceres': 'Ate',
    'surco': 'Santiago de Surco',
    'monterrico': 'Santiago de Surco',
    'higuereta': 'Santiago de Surco',
    'chacarilla': 'Santiago de Surco',
    'las casuarinas': 'Santiago de Surco',
    'magdalena': 'Magdalena del Mar',
    'chosica': 'Lurigancho',
    'lurigancho chosica': 'Lurigancho',
    'lurigancho-chosica': 'Lurigancho',
    'huachipa': 'Lurigancho',
    'nana': 'Lurigancho',
    'carapongo': 'Lurigancho',
    'cajamarquilla': 'Lurigancho',
    'manchay': 'Pachacámac',
    'huertos de manchay': 'Pachacámac',
    'canto grande': 'San Juan de Lurigancho',
    'zarate': 'San Juan de Lurigancho',
    'bayovar': 'San Juan de Lurigancho',
    'campoy': 'San Juan de Lurigancho',
    'mangomarca': 'San Juan de Lurigancho',
    'caja de agua': 'San Juan de Lurigancho',
    'mariscal caceres': 'San Juan de Lurigancho',
    'pamplona': 'San Juan de Miraflores',
    'pamplona alta': 'San Juan de Miraflores',
    'pamplona baja': 'San Juan de Miraflores',
    'collique': 'Comas',
    'la pascana': 'Comas',
    'tahuantinsuyo': 'Independencia',
    'la planicie': 'La Molina',
    'santa patricia': 'La Molina',
    'camacho': 'La Molina',
    'sol de la molina': 'La Molina',
    'el progreso': 'Carabayllo',
    'lomas de carabayllo': 'Carabayllo',
    'infantas': 'San Martín de Porres',
    'condevilla': 'San Martín de Porres',
    'fiori': 'San Martín de Porres',
    'matellini': 'Chorrillos',
    'la campina': 'Chorrillos',
    'nueva esperanza': 'Villa María del Triunfo',
    'jose carlos mariategui': 'Villa María del Triunfo',
    'tablada de lurin': 'Villa María del Triunfo',
};

const OUT_OF_COVERAGE_COUNTIES = new Set([
    'callao',
    'provincia constitucional del callao',
    'huarochiri',
    'canete',
    'canta',
    'huaura',
    'barranca',
    'oyon',
    'yauyos',
    'huaral',
    'cajatambo',
]);

export function normalizeGeoText(value = '') {
    return String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchCandidate(rawCandidate, districts, { allowGenericLima = true } = {}) {
    const normalized = normalizeGeoText(rawCandidate);
    if (!normalized) return null;

    if (DISTRICT_ZONE_ALIASES[normalized]) {
        const mapped = DISTRICT_ZONE_ALIASES[normalized];
        if (districts.includes(mapped)) return mapped;
    }

    const exactDistrict = districts.find((d) => {
        const target = normalizeGeoText(d);
        if (!allowGenericLima && target === 'lima') return false;
        return target === normalized;
    });
    if (exactDistrict) return exactDistrict;

    for (const [aliasKey, mappedDistrict] of Object.entries(DISTRICT_ZONE_ALIASES)) {
        if (!districts.includes(mappedDistrict)) continue;
        const regex = new RegExp(`(?:^|\\b)${escapeRegex(aliasKey)}(?:\\b|$)`, 'i');
        if (regex.test(normalized)) {
            return mappedDistrict;
        }
    }

    const sortedDistricts = [...districts].sort((a, b) => b.length - a.length);
    for (const district of sortedDistricts) {
        const target = normalizeGeoText(district);
        if (!allowGenericLima && target === 'lima') continue;
        const regex = new RegExp(`(?:^|\\b)(?:distrito\\s+de\\s+)?${escapeRegex(target)}(?:\\b|$)`, 'i');
        if (regex.test(normalized)) {
            return district;
        }
    }

    return null;
}

/**
 * Resolve a supported Lima Metropolitana district from a Nominatim reverse-geocoding response.
 */
export function resolveLimaDistrictFromNominatim(data, districts = LIMA_DISTRICTS) {
    const addr = data?.address || {};
    const countyNorm = normalizeGeoText(addr.county || addr.province || '');
    const stateNorm = normalizeGeoText(addr.state || addr.region || '');

    if (
        (countyNorm && OUT_OF_COVERAGE_COUNTIES.has(countyNorm)) ||
        (stateNorm && !stateNorm.includes('lima'))
    ) {
        return {
            district: null,
            outOfCoverage: true,
            detectedLabel:
                addr.city_district ||
                addr.town ||
                addr.city ||
                addr.county ||
                addr.state ||
                '',
        };
    }

    const primaryFields = [
        addr.city_district,
        addr.municipality,
        addr.town,
        addr.village,
        addr.suburb,
        addr.neighbourhood,
        addr.hamlet,
    ];

    for (const field of primaryFields) {
        const matched = matchCandidate(field, districts, { allowGenericLima: true });
        if (matched) {
            return {
                district: matched,
                outOfCoverage: false,
                detectedLabel: String(field || matched).trim(),
            };
        }
    }

    const displaySegments = String(data?.display_name || '')
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);

    // Inspect specific place segments from left to right while skipping broad trailing country/region names.
    const adminSegments = displaySegments.filter((seg) => {
        const norm = normalizeGeoText(seg);
        return (
            norm !== 'peru' &&
            norm !== 'lima metropolitana' &&
            norm !== 'lima region' &&
            norm !== 'departamento de lima' &&
            norm !== 'provincia de lima'
        );
    });

    for (let i = 0; i < adminSegments.length; i += 1) {
        const seg = adminSegments[i];
        const allowGenericLima = i === 0 || (i < adminSegments.length - 1 && normalizeGeoText(seg) === 'lima');
        const matched = matchCandidate(seg, districts, { allowGenericLima });
        if (matched) {
            return {
                district: matched,
                outOfCoverage: false,
                detectedLabel: primaryFields.find((f) => typeof f === 'string' && f.trim()) || matched,
            };
        }
    }

    const detectedLabel =
        primaryFields.find((f) => typeof f === 'string' && f.trim()) ||
        addr.city ||
        addr.county ||
        '';

    return {
        district: null,
        outOfCoverage: false,
        detectedLabel: String(detectedLabel).trim(),
    };
}
