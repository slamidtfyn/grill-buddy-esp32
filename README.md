# Grill Buddy

Et komplet BBQ-temperatur-system bestående af:
- **ESP32-C3** enhed der læser temperatur via BLE og sender målinger til serveren
- **Node.js/Express server** med Altare KV til opbevaring af målinger
- **Expo Android-app** der viser temperatur og historik samt modtager push-notifikationer

## Arkitektur

```text
ESP32-C3 ──HTTP POST──> Server (Altare) ──Expo Push──> Android-app
   │                        │
   │ BLE                      │ KV Storage
   ▼                          ▼
Bluetooth            144 målinger (24t)
termometer
```

## Projektstruktur

```text
.
├── esp/                      # ESP32-C3 firmware
│   ├── bbq_display/
│   │   └── bbq_display.ino   # Arduino-sketch
│   ├── build.sh              # Byg og upload firmware
│   ├── .env.example          # Eksempel på konfiguration
│   ├── scan.py               # BLE-scanner
│   └── monitor.py            # BLE-lytter
├── server/                   # Node.js/Express server
│   ├── index.js              # API-endpoints
│   ├── kv.js                 # Altare KV klient
│   ├── package.json
│   ├── Dockerfile            # Docker-image til Altare
│   └── .env.example
└── app/                      # Expo Android-app
    ├── App.js                # Hovedkomponent
    ├── app.json              # Expo-konfiguration
    ├── package.json
    └── babel.config.js
```

## Komponenter

### ESP32-C3 (`esp/`)

Læser temperatur fra et BLE-termometer hvert 10. minut og sender målingen til serveren via HTTP POST. Sender også øjeblikkeligt ved alarm når måltemperaturen nås.

**Hardware:**

| Komponent | Forbindelse |
| --- | --- |
| ESP32-C3 | Board: `esp32:esp32:esp32c3` (4 MB flash) |
| SSD1306 OLED, 128×64, I2C | SDA: GPIO 5, SCL: GPIO 6 |
| Trykknap | GPIO 9 (BOOT-knappen) |
| BLE-termometer | Fast MAC-adresse i `bbq_display/bbq_display.ino` (`TARGET_MAC`) |

**Konfiguration:** Kopiér `esp/.env.example` til `esp/.env` og udfyld:

```env
WIFI_SSID=dit_wifi_navn
WIFI_PASSWORD=dit_wifi_kodeord
NTFY_TOPIC=dit-ntfy-emne
API_URL=https://din-app.altare.global
DEVICE_KEY=din-hemmelige-nøgle
DEVICE_ID=cook-baker-1
```

**Byg og upload:**

```bash
cd esp
./build.sh
```

### Server (`server/`)

Node.js/Express-server der gemmer målinger i Altare KV. Understøtter:
- `POST /api/readings` – ESP32 sender måling (kræver `Bearer DEVICE_KEY`)
- `GET /api/readings` – Hent seneste måling + 24t historik
- `POST /api/push-token` – App registrerer Expo push-token
- `GET /health` – Health check

**Konfiguration:** Kopiér `server/.env.example` til `server/.env`:

```env
PORT=3000
DEVICE_ID=cook-baker-1
DEVICE_KEY=din-hemmelige-nøgle
KV_URL=https://kv.altare.global
KV_INTERNAL_URL=http://172.18.0.1:7700
KV_NAMESPACE=ns_xxxxxxxxxxxxxxxxxxxx
KV_TOKEN=din_altare_kv_token
```

**Lokal kørsel:**

```bash
cd server
npm install
npm start
```

**Docker:**

```bash
docker build -t bbq-server ./server
docker run -p 3000:3000 --env-file ./server/.env bbq-server
```

### Expo-app (`app/`)

Android-app der:
1. Registrerer Expo push-token hos serveren
2. Henter seneste temperatur og 24t historik
3. Viser temperatur som tal og liste
4. Modtager push-notifikation når måltemperaturen nås

**Installation:**

```bash
cd app
npm install
npx expo install expo-notifications expo-device
```

**Kørsel:**

```bash
npm start
```

Sæt `EXPO_PUBLIC_API_URL` i miljøet eller ret `API_URL` i `App.js`.

## API-endpoints

| Metode | Endpoint | Beskrivelse |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/api/readings` | Gem måling (ESP32) |
| GET | `/api/readings?deviceId=...` | Hent seneste + historik |
| POST | `/api/push-token` | Registrer Expo push-token |

## Notifikationer

Ved alarm (måltemperatur nået) sender serveren en Expo push-notifikation til den registrerede app. ESP32'en kan også sende ntfy-notifikationer ved WiFi/BLE-statusændringer.

## Hemmeligheder og sikkerhed

Følgende filer er lokale og må ikke committes:

- `esp/.env` – WiFi-kodeord, API-nøgle
- `esp/bbq_display/secrets.h` – Genereres fra `.env`
- `server/.env` – KV-token og device key
- `app/node_modules/`, `app/.expo/` – Build-artefakter

Alle er udeladt i `.gitignore`.
