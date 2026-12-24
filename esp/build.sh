#!/usr/bin/env bash
set -e

if [ ! -f .env ]; then
  echo "FEJL: .env findes ikke. Kopiér .env.example til .env og udfyld værdierne."
  exit 1
fi

set -a
source .env
set +a

cat <<EOF> bbq_display/secrets.h
#pragma once
#define WIFI_SSID "${WIFI_SSID}"
#define WIFI_PASSWORD "${WIFI_PASSWORD}"
#define NTFY_TOPIC "${NTFY_TOPIC}"
#define API_URL "${API_URL}"
#define DEVICE_KEY "${DEVICE_KEY}"
#define DEVICE_ID "${DEVICE_ID}"
EOF

arduino-cli compile --fqbn esp32:esp32:esp32c3:CDCOnBoot=cdc,PartitionScheme=huge_app bbq_display
arduino-cli upload -p /dev/ttyACM0 --fqbn esp32:esp32:esp32c3:CDCOnBoot=cdc,PartitionScheme=huge_app bbq_display
