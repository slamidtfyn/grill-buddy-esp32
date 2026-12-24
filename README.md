# Grill Buddy ESP32

Et lille BBQ-termometer-display til ESP32-C3. Enheden lytter efter temperaturdata over Bluetooth Low Energy (BLE), viser temperaturen på en lille OLED-skærm og sender push-notifikationer via [ntfy.sh](https://ntfy.sh/), når maden når den indstillede måltemperatur.

## Funktioner

- Læser temperaturer fra et BLE-termometer og viser dem på en 128×64 OLED-skærm.
- Viser måltemperatur og forbindelsesstatus på skærmen.
- Justerer måltemperaturen med BOOT-knappen på ESP32-C3:
  - Kort tryk: `+1 °C` (cykler mellem 50 °C og 95 °C).
  - Langt tryk (over 0,8 sek.): `-5 °C` og nulstiller alarmen.
- Sender ntfy-notifikation:
  - når enheden får WiFi-forbindelse,
  - når BLE-forbindelsen til termometeret (gen)etableres (højst hver 30. minut),
  - når temperaturen når eller overstiger måltemperaturen.

## Hardware

| Komponent | Forbindelse |
| --- | --- |
| ESP32-C3 | Board: `esp32:esp32:esp32c3` (4 MB flash) |
| SSD1306 OLED, 128×64, I2C | SDA: GPIO 5, SCL: GPIO 6 |
| Trykknap | GPIO 9 (BOOT-knappen) |
| BLE-termometer | Fast MAC-adresse i `bbq_display/bbq_display.ino` (`TARGET_MAC`) |

## Kom i gang

### 1. Forudsætninger

Installér:

- [Arduino CLI](https://arduino.github.io/arduino-cli/)
- ESP32-boardpakken:
  ```bash
  arduino-cli core install esp32:esp32
  ```
- U8g2-biblioteket:
  ```bash
  arduino-cli lib install U8g2
  ```

### 2. Konfiguration

Kopiér eksempelfilen og udfyld dine egne værdier:

```bash
cp .env.example .env
```

```env
WIFI_SSID=dit_wifi_navn
WIFI_PASSWORD=dit_wifi_kodeord
NTFY_TOPIC=dit-hemmelige-ntfy-emne
```

`NTFY_TOPIC` skal være et svært gætteligt emnenavn, da alle, der kender emnet, kan læse og sende notifikationer til det.

### 3. Byg og upload

Kør:

```bash
./build.sh
```

Scriptet genererer `bbq_display/secrets.h` ud fra `.env`, kompilerer sketchen og uploader den til `/dev/ttyACM0`. Hvis boardet har en anden seriel port, skal porten rettes i `build.sh`.

Boardindstillingerne, der bruges ved kompilering og upload, er:

```text
esp32:esp32:esp32c3:CDCOnBoot=cdc,PartitionScheme=huge_app
```

`CDCOnBoot=cdc` gør det muligt at se seriel debug-output over USB, og `huge_app` giver plads nok til WiFi, BLE og U8g2 i samme sketch.

## Notifikationer

Enheden sender via `https://ntfy.sh/<NTFY_TOPIC>`. For at modtage notifikationer kan du abonnere på emnet med ntfy-appen eller i terminalen:

```bash
ntfy subscribe <NTFY_TOPIC>
```

## BLE-værktøjer (valgfrit)

Projektet indeholder to små Python-værktøjer, der kan bruges til at undersøge BLE-trafikken:

- `scan.py` scanner efter BLE-enheder i 10 sekunder og viser navn, RSSI samt manufacturer- og service-data.
- `monitor.py` lytter efter det konfigurerede termometer i 15 sekunder og udskriver rå hex-data og tekst.

Installér `bleak` og kør scriptet:

```bash
pip install bleak
python3 scan.py
python3 monitor.py
```

## Projektstruktur

```text
.
├── .env.example              # Eksempel på lokal konfiguration
├── .gitignore
├── README.md
├── build.sh                  # Genererer secrets.h, kompilerer og uploader
├── bbq_display/
│   └── bbq_display.ino       # Arduino-sketch til ESP32-C3
├── monitor.py                # BLE-lytter til fejlsøgning
└── scan.py                   # BLE-scanner til fejlsøgning
```

## Hemmeligheder og sikkerhed

Følgende filer er lokale og må ikke committes:

- `.env` indeholder WiFi-kodeord og ntfy-emne.
- `bbq_display/secrets.h` genereres fra `.env` og indeholder samme værdier.

Begge filer er udeladt i `.gitignore`. Brug `.env.example` som skabelon, og indsæt aldrig rigtige kodeord eller emnenavne i versionsstyringen.
