const CHECKOUT_SRC = 'https://js.culqi.com/checkout-js';
const THREE_DS_SRC = 'https://3ds.culqi.com';

function loadScript(src, marker) {
    if (window[marker]) return Promise.resolve(window[marker]);

    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-kimora="${marker}"]`);
        const script = existing || document.createElement('script');
        const onLoad = () => window[marker] ? resolve(window[marker]) : reject(new Error('La librería segura de Culqi no está disponible.'));
        const onError = () => reject(new Error('No se pudo cargar la librería segura de Culqi.'));

        script.addEventListener('load', onLoad, { once: true });
        script.addEventListener('error', onError, { once: true });
        if (!existing) {
            script.src = src;
            script.async = true;
            script.dataset.kimora = marker;
            document.body.appendChild(script);
        }
    });
}

export async function loadCulqiCheckout() {
    const [checkout, threeDs] = await Promise.all([
        loadScript(CHECKOUT_SRC, 'CulqiCheckout'),
        loadScript(THREE_DS_SRC, 'Culqi3DS'),
    ]);

    if (typeof checkout !== 'function' || !threeDs?.initAuthentication || !threeDs?.generateDevice) {
        throw new Error('Las librerías seguras de Culqi no cargaron correctamente.');
    }

    return { checkout, threeDs };
}
