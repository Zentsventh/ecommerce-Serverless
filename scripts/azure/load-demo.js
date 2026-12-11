import http from 'k6/http';
import { check, sleep } from 'k6';

const target = __ENV.TARGET_URL;
if (!target || !/^https:\/\/[^/]+/.test(target)) {
  throw new Error('TARGET_URL must be an HTTPS URL for the authorized academic environment');
}
const vus = Number(__ENV.K6_VUS || 5);
if (![5, 10, 20, 50].includes(vus)) {
  throw new Error('K6_VUS must be one of 5, 10, 20, 50');
}

export const options = {
  vus,
  duration: __ENV.K6_DURATION || '2m',
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<5000'],
  },
};

export default function () {
  const response = http.get(`${target.replace(/\/$/, '')}/api/v1/health`, {
    headers: { Accept: 'application/json' }, timeout: '20s',
  });
  check(response, { 'HTTP 200': (r) => r.status === 200 });
  sleep(1);
}
