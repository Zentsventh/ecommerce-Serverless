import { LOGO_COLOR } from '../Components/Home/constants';

let loading;
let environment;
let cachedLogoSource = '';
let cachedLogoDataUri = '';

const FALLBACK_SVG_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="72" viewBox="-192 -21 1044 302" role="img" aria-label="KIMORA Ferretería"><path fill="#004797" fill-rule="evenodd" d="M8.5 9L75 8.5L77.4 10.1L77.4 33.9L76 36.5L72.5 39L56 56.5L42.6 75.1L31.6 97.1L28.6 106.1L25.5 121L25.6 143.9L27.6 153.9L31.6 165.9L38.6 179.9L48 193.5L62.5 209L64.5 210L76.4 221.1L77.5 224L76.5 228L76.6 233.9L77.5 236L76.9 250.4L10 250.5L7.6 248.9L7.5 11ZM135.5 9L256.3 9L217.1 31.6L193.5 47L173.5 62L148.5 83L137 95.5L129.6 109.1L126.6 119.1L126.5 126L125.6 128.9L126.5 131L126.6 138.9L129.6 148.9L135 159.5L146.5 173L148.5 174L156.5 182L168.5 192L201.5 216L234.1 236.4L258.9 249.6L258.9 250.4L138.1 250.4L113.1 236.4L100.5 228L86.5 217L79.5 210L77.5 209L65 195.5L51.6 176.9L41.6 155.9L37.5 138L37.6 118.1L39.6 109.1L44.6 95.1L52.6 80.1L62 66.5L66 61.5L85.5 42L110.1 23.6ZM228.6 61.1L230 60.5L242.4 61.1L242.5 126L240.9 128.4L229.1 128.4L227.6 125.9L227.5 64ZM264.5 61L278.9 60.6L282.5 62L286 65.5L303.4 103.1L303.6 104.9L307.6 112.9L310 115.3L314.4 107.9L333 65.5L336.5 62L340.1 60.6L353 60.5L357.5 62L360.4 65.1L361.5 70L361 126.5L358 128.5L348.1 128.4L346.6 126.9L346.5 76L345.5 74L344 74.5L341.6 79.1L325.4 115.9L320.4 124.9L316.9 127.4L312 128.5L307 128.5L302.1 127.4L297.6 123.9L280.6 87.9L280.4 86.1L275.4 76.1L273 73.7L271.5 76L271.4 126.9L269 128.5L258.5 128L257.5 126L257.5 69L259 64.5L262.1 61.6ZM396.5 61L437.9 60.6L446.9 62.6L455 67.5L458.4 73.1L460.4 81.1L460.5 107L458.4 114.9L456.4 118.9L452.5 123L448.9 125.4L442.9 127.4L437.1 127.6L435 128.5L400 128.5L397.9 127.6L392.1 127.4L386.1 125.4L379 119.5L375.6 112.9L374.5 107L374.5 82L375.6 76.1L379 69.5L383.5 65L388.1 62.6ZM475.5 61L531 60.5L539.9 62.6L543.5 65L547.4 69.1L549.4 74.1L550.5 80L549.4 91.9L548.4 94.9L544.5 100L535.7 105L550 122.5L552.4 126.1L552.4 127.9L551 128.5L537.1 128.4L518.9 105.6L490 105.5L489.1 105.6L488.5 107L488.4 126.9L486 128.5L475.5 128L473.5 125L473.5 65ZM598.5 61L609.9 60.6L614.5 63L617 65.5L650.4 124.1L651.4 126.1L650.5 128L637.1 128.4L633.6 124.9L629 115.5L626 113.5L581.1 113.6L574.4 125.9L571.9 128.4L560 128.5L558 127.5L557.6 126.1L558.6 124.1L567.4 109.9L591.6 66.1L594.5 63ZM398.1 73.6L394.1 75.6L391.5 78L389.6 82.1L389.6 106.9L393.5 113L401 115.5L434 115.5L438.9 114.4L444 110.5L445.5 106L445.5 82L444.4 79.1L441.5 76L435 73.5ZM489.1 73.6L488.5 75L488.5 93L489.1 94.4L526.9 94.4L531.5 93L535.4 87.9L535.5 81L534.4 77.1L529.9 73.6ZM604.1 73.6L601.6 76.1L591.6 94.1L588.1 102.4L619 102.5L620.4 101.9L620.4 100.1L618.4 96.1L608.4 78.1L606 74.5ZM594.5 142L599.3 142L593.9 146.4L590.1 147.4L590 146.5ZM266.6 151.1L268 150.5L290 150.5L291.4 151.1L291.5 152L290.9 153.4L288.9 154.4L270.6 155.1L271.1 167.4L288 167.5L288.9 167.6L289.5 169L288.9 170.4L288 170.5L271.1 170.6L270.4 184.9L269 185.5L267.1 185.4L266.5 184ZM304.6 151.1L306 150.5L328 150.5L329.4 151.1L329.4 152.9L327.9 154.4L308.6 155.1L309.1 165.4L326.9 165.6L327.5 168L327.4 168.9L326 169.5L309.1 169.6L308.5 180L308.6 180.9L310 181.5L329.9 181.6L330.5 183L329.9 185.4L306 185.5L304.6 184.9ZM345.5 151L361.9 150.6L367.9 152.6L371 155.5L373.4 162.1L372.4 166.9L371 169.5L366.1 172.6L365.6 173.9L372.4 183.1L372.9 185.4L369.5 185L363 176.5L360 174.5L349.1 174.6L348.4 184.9L346.1 185.4L345 184.5L344.5 153ZM387.6 151.1L389 150.5L404.9 150.6L411.9 153.6L414 155.5L415.4 158.1L415.4 165.9L414 168.5L409.1 172.6L408.6 173.9L414.4 182.1L415.4 184.1L414.9 185.4L411.5 185L406 176.5L403 174.5L392.1 174.6L391.4 184.9L390 185.5L387.6 184.9ZM430.6 151.1L432 150.5L453 150.5L455 151.5L455.4 152.9L453.9 154.4L434.6 155.1L435.1 165.4L451.9 165.6L452.5 168L452.4 168.9L451 169.5L435.1 169.6L434.5 180L435.1 181.4L436 181.5L454.9 181.6L456.4 183.1L455.5 185L432 185.5L430.6 184.9ZM465.6 151.1L467 150.5L493 150.5L494.4 151.1L493.9 154.4L482.6 155.1L482.5 183L480.9 185.4L479.1 185.4L478.5 184L478.4 155.1L467.1 154.4L465.6 152.9ZM506.6 151.1L508 150.5L530 150.5L531.4 151.1L531.4 152.9L529.9 154.4L510.6 155.1L511.1 165.4L528.9 165.6L529.5 168L529.4 168.9L528 169.5L511.1 169.6L510.5 180L510.6 180.9L512 181.5L531.9 181.6L532.5 183L531.9 185.4L509 185.5L507 184.5ZM547.5 151L563.9 150.6L569.9 152.6L573 155.5L575.4 161.1L575.4 163.9L573 169.5L568.1 172.6L567.6 173.9L574.4 183.1L574.9 185.4L571.5 185L565 176.5L562 174.5L551.1 174.6L550.4 184.9L548.1 185.4L547 184.5L546.5 153ZM589.6 151.1L592.9 150.6L593.5 152L593.5 184L593.4 184.9L592 185.5L590.1 185.4L589.5 184ZM621.5 151L624.9 150.6L626.4 152.1L641.4 184.1L640.9 185.4L637.5 185L633 176.5L631 175.5L627 176.5L615.1 175.6L612.6 177.1L610.4 182.9L608.5 185L607 185.5L605.6 184.9L605.6 183.1L609.6 174.1L619.4 154.9L619.6 153.1ZM349.1 154.6L348.5 168L349.5 170L362.9 170.4L367 167.5L368.4 164.9L368.4 159.1L365.5 156L362 154.5ZM392.1 154.6L391.5 156L392.1 170.4L405.9 170.4L410 167.5L411.4 164.9L411.4 159.1L408.5 156L405 154.5ZM551.1 154.6L550.5 156L551.1 170.4L564.9 170.4L569 167.5L570.4 164.9L570.5 160L568.9 156.6L565.9 154.6ZM623 155.7L617.6 166.1L615.6 171.9L617 172.5L630.9 172.4L628.4 165.1Z"/></svg>`;

const FALLBACK_SVG_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(FALLBACK_SVG_LOGO)}`;

function normalizeLogoSource(rawUrl) {
    if (!rawUrl || String(rawUrl).includes('logo-kimura')) {
        return LOGO_COLOR;
    }
    return String(rawUrl);
}

/**
 * Renderiza el logo oficial a color en un Data URI PNG Retina (480x144 -> 240x72 CSS en Niubiz).
 * Evita bloqueos por Mixed Content cuando el iframe HTTPS de Niubiz se abre desde http://localhost
 * y garantiza proporciones nítidas sin deformación dentro de `.header-logoImage` de Visanet.
 */
export function prepareNiubizMerchantLogo(rawUrl) {
    const source = normalizeLogoSource(rawUrl);
    if (cachedLogoSource === source && cachedLogoDataUri) {
        return Promise.resolve(cachedLogoDataUri);
    }

    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return Promise.resolve(FALLBACK_SVG_DATA_URI);
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const canvasW = 480;
                const canvasH = 144;
                const canvas = document.createElement('canvas');
                canvas.width = canvasW;
                canvas.height = canvasH;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(FALLBACK_SVG_DATA_URI);
                    return;
                }

                const natW = img.naturalWidth || 660;
                const natH = img.naturalHeight || 260;
                const maxDrawW = 316;
                const maxDrawH = 124;
                const scale = Math.min(maxDrawW / natW, maxDrawH / natH);
                const drawW = Math.round(natW * scale);
                const drawH = Math.round(natH * scale);
                const offsetX = Math.round((canvasW - drawW) / 2);
                const offsetY = Math.round((canvasH - drawH) / 2);

                ctx.clearRect(0, 0, canvasW, canvasH);
                ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

                const pngDataUri = canvas.toDataURL('image/png');
                if (pngDataUri && pngDataUri.startsWith('data:image/png')) {
                    cachedLogoSource = source;
                    cachedLogoDataUri = pngDataUri;
                    resolve(pngDataUri);
                    return;
                }
            } catch {
                // Fallback seguro a SVG embebido
            }
            resolve(FALLBACK_SVG_DATA_URI);
        };
        img.onerror = () => resolve(FALLBACK_SVG_DATA_URI);
        img.src = source;
    });
}

export function getNiubizMerchantLogo() {
    return cachedLogoDataUri || FALLBACK_SVG_DATA_URI;
}

export function loadNiubizCheckout(env, logoUrl) {
    prepareNiubizMerchantLogo(logoUrl);
    if (environment === env && loading) return loading;
    environment = env;
    document.getElementById('niubiz-checkout-script')?.remove();
    delete window.VisanetCheckout;
    const script = document.createElement('script');
    script.id = 'niubiz-checkout-script';
    script.src =
        env === 'production'
            ? 'https://static-content.vnforapps.com/v2/js/checkout.js?qs=x'
            : 'https://static-content-qas.vnforapps.com/env/sandbox/js/checkout.js?qs=x';
    script.async = true;
    const operation = new Promise((resolve, reject) => {
        const timeout = setTimeout(
            () => reject(new Error('La pasarela tardó demasiado en cargar.')),
            15000
        );
        script.onload = () => {
            clearTimeout(timeout);
            if (window.VisanetCheckout) resolve();
            else reject(new Error('No se pudo inicializar la pasarela.'));
        };
        script.onerror = () => {
            clearTimeout(timeout);
            reject(new Error('No se pudo cargar la pasarela.'));
        };
        document.body.appendChild(script);
    });
    loading = operation.catch((error) => {
        if (environment === env) {
            loading = undefined;
            script.remove();
        }
        throw error;
    });
    return loading;
}
