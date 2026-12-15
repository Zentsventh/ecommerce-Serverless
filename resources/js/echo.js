import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import axios from 'axios';

window.Pusher = Pusher;
window.axios = axios;
window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

const metaContent = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
const reverbKey = metaContent('reverb-app-key') || import.meta.env.VITE_REVERB_APP_KEY;
const reverbHost = metaContent('reverb-host') || import.meta.env.VITE_REVERB_HOST;
const reverbPort = metaContent('reverb-port') || import.meta.env.VITE_REVERB_PORT || 443;
const reverbScheme = metaContent('reverb-scheme') || import.meta.env.VITE_REVERB_SCHEME || 'https';

if (reverbKey && reverbHost) {
    window.Echo = new Echo({
        broadcaster: 'reverb',
        key: reverbKey,
        wsHost: reverbHost,
        wsPort: reverbPort,
        wssPort: reverbPort,
        forceTLS: reverbScheme === 'https',
        enabledTransports: reverbScheme === 'https' ? ['wss'] : ['ws'],
    });
}
