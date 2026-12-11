#!/usr/bin/env bash
set -euo pipefail

: "${APIM_URL:?Set APIM_URL to the HTTPS gateway API base URL}"
: "${APIM_SUBSCRIPTION_KEY:?Set APIM_SUBSCRIPTION_KEY outside the repository}"
base="${APIM_URL%/}"
without_key="$(curl --silent --output /dev/null --write-out '%{http_code}' "$base/health")"
[[ "$without_key" == 401 || "$without_key" == 403 ]] || { echo "Missing key was accepted: HTTP $without_key"; exit 1; }

for path in products categories search?q=demo health; do
  code="$(curl --silent --output /dev/null --write-out '%{http_code}' \
    --header "Ocp-Apim-Subscription-Key: $APIM_SUBSCRIPTION_KEY" \
    --header 'Accept: application/json' "$base/$path")"
  [[ "$code" == 200 ]] || { echo "$path failed: HTTP $code"; exit 1; }
done

throttled=false
for index in $(seq 1 35); do
  code="$(curl --silent --output /dev/null --write-out '%{http_code}' \
    --header "Ocp-Apim-Subscription-Key: $APIM_SUBSCRIPTION_KEY" "$base/health")"
  if [[ "$code" == 429 ]]; then throttled=true; break; fi
  [[ "$code" == 200 ]] || { echo "Unexpected gateway response: HTTP $code"; exit 1; }
done
[[ "$throttled" == true ]] || { echo 'No HTTP 429 observed within 35 calls'; exit 1; }
echo 'APIM subscription, catalog endpoints, and 30/min throttling verified.'
