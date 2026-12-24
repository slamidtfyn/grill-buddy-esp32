#include <Arduino.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include "secrets.h"

#define SDA_PIN 5
#define SCL_PIN 6
#define BTN_PIN 9 // BOOT-knap på ESP32-C3

U8G2_SSD1306_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, /* reset=*/ U8X8_PIN_NONE);

const String TARGET_MAC = "ab:bc:dd:01:45:de";
String currentTemp = "";
float currentTempVal = 0.0;
unsigned long lastSeenMs = 0;

int targetTemp = 60;
bool alarmSent = false;
bool notifyBleConnected = false;
unsigned long lastBleNotifyMs = 0;
const unsigned long BLE_NOTIFY_COOLDOWN_MS = 30UL * 60UL * 1000UL;

// Server upload-interval
unsigned long lastUploadMs = 0;
const unsigned long UPLOAD_INTERVAL_MS = 10UL * 60UL * 1000UL; // 10 min

// Knap-håndtering
bool lastBtnState = HIGH;
unsigned long btnDownMs = 0;
bool longPressHandled = false;

BLEScan* pBLEScan = nullptr;
bool scanRunning = false;

void onScanComplete(BLEScanResults results) {
  scanRunning = false;
}

void sendNtfy(const String& message) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi ikke forbundet - springer ntfy over.");
    return;
  }

  WiFiClientSecure client;
  client.setInsecure(); // Undgår certifikat-vedligeholdelse på ESP32-C3
  HTTPClient http;
  String url = String("https://ntfy.sh/") + NTFY_TOPIC;

  if (http.begin(client, url)) {
    http.addHeader("Title", "BBQ Termometer");
    http.addHeader("Priority", "high");
    http.addHeader("Tags", "meat_on_bone,fire");
    Serial.println("[NTFY] Sender POST...");
    int code = http.POST(message);
    Serial.print("ntfy HTTP status: ");
    Serial.println(code);
    if (code < 0) {
      Serial.print("[NTFY] Fejl: ");
      Serial.println(http.errorToString(code));
    }
    http.end();
  } else {
    Serial.println("[NTFY] http.begin fejlede");
  }
}

void sendReadingToServer(float temp, int target, bool alert) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  String url = String(API_URL) + "/api/readings";

  if (http.begin(client, url)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Authorization", String("Bearer ") + DEVICE_KEY);

    String payload = "{";
    payload += "\"deviceId\":\"" + String(DEVICE_ID) + "\",";
    payload += "\"temp\":" + String(temp, 1) + ",";
    payload += "\"target\":" + String(target) + ",";
    payload += "\"alert\":" + String(alert ? "true" : "false");
    payload += "}";

    int code = http.POST(payload);
    Serial.printf("Server POST status: %d\n", code);
    http.end();
  }
}

void checkButton() {
  bool state = digitalRead(BTN_PIN);
  unsigned long now = millis();

  if (lastBtnState == HIGH && state == LOW) {
    btnDownMs = now;
    longPressHandled = false;
  } else if (state == LOW && !longPressHandled && (now - btnDownMs > 800)) {
    // Langt tryk: -5 grader og nulstil alarm
    targetTemp -= 5;
    if (targetTemp < 50) targetTemp = 95;
    alarmSent = false;
    longPressHandled = true;
    Serial.print("Langt tryk -> Mal: ");
    Serial.println(targetTemp);
  } else if (lastBtnState == LOW && state == HIGH) {
    if (!longPressHandled && (now - btnDownMs > 40)) {
      // Kort tryk: +1 grad
      targetTemp += 1;
      if (targetTemp > 95) targetTemp = 50;
      alarmSent = false;
      Serial.print("Kort tryk -> Mal: ");
      Serial.println(targetTemp);
    }
  }

  lastBtnState = state;
}

class MyAdvertisedDeviceCallbacks : public BLEAdvertisedDeviceCallbacks {
  void onResult(BLEAdvertisedDevice advertisedDevice) override {
    String addr = advertisedDevice.getAddress().toString().c_str();
    addr.toLowerCase();
    if (addr != TARGET_MAC) return;
    Serial.print("[BLE] Target fundet: ");
    Serial.println(addr);

    if (advertisedDevice.haveManufacturerData()) {
      String mfg = advertisedDevice.getManufacturerData().c_str();
      if (mfg.length() > 2) {
        bool wasDisconnected = (lastSeenMs == 0 || (millis() - lastSeenMs > 15000));
        String tempStr = mfg.substring(2);
        tempStr.trim();
        currentTemp = tempStr;
        currentTempVal = tempStr.toFloat();
        lastSeenMs = millis();
        if (wasDisconnected && (lastBleNotifyMs == 0 || (millis() - lastBleNotifyMs > BLE_NOTIFY_COOLDOWN_MS))) {
          notifyBleConnected = true;
          lastBleNotifyMs = millis();
        }
        Serial.print("Temp: ");
        Serial.println(currentTemp);
      }
    }
  }
};

void drawDisplay() {
  const int xOff = 30;
  const int yOff = 12;

  u8g2.clearBuffer();

  if (lastSeenMs == 0 || (millis() - lastSeenMs > 15000)) {
    u8g2.setFont(u8g2_font_6x10_tf);
    u8g2.drawStr(xOff + 4, yOff + 14, "BBQ");
    u8g2.drawStr(xOff + 4, yOff + 28, "Soger...");
  } else {
    u8g2.setFont(u8g2_font_6x10_tf);
    String header = "Mal:" + String(targetTemp) + "C";
    if (WiFi.status() == WL_CONNECTED) header += " W";
    u8g2.drawStr(xOff + 0, yOff + 10, header.c_str());

    u8g2.setFont(u8g2_font_helvB14_tf);
    String displayStr = currentTemp + "C";
    u8g2.drawStr(xOff + 0, yOff + 30, displayStr.c_str());
  }

  u8g2.sendBuffer();
}

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println("\n[BOOT] BBQ display starter");
  pinMode(BTN_PIN, INPUT_PULLUP);

  Wire.begin(SDA_PIN, SCL_PIN);
  u8g2.begin();

  u8g2.clearBuffer();
  u8g2.setFont(u8g2_font_6x10_tf);
  u8g2.drawStr(30, 26, "WiFi...");
  u8g2.sendBuffer();

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED && (millis() - wifiStart < 15000)) {
    delay(250);
  }
  Serial.print("[WIFI] status=");
  Serial.print(WiFi.status());
  Serial.print(" IP=");
  Serial.println(WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString() : String("ingen"));
  if (WiFi.status() == WL_CONNECTED) {
    sendNtfy("BBQ termometer er online (WiFi forbundet)");
  }

  BLEDevice::init("");
  pBLEScan = BLEDevice::getScan();
  pBLEScan->setAdvertisedDeviceCallbacks(new MyAdvertisedDeviceCallbacks(), true);
  pBLEScan->setActiveScan(true);
  pBLEScan->setInterval(100);
  pBLEScan->setWindow(99);
}

void loop() {
  static unsigned long lastHeartbeatMs = 0;
  if (millis() - lastHeartbeatMs > 10000) {
    lastHeartbeatMs = millis();
    Serial.print("[HB] wifi=");
    Serial.print(WiFi.status());
    Serial.print(" scan=");
    Serial.print(scanRunning ? 1 : 0);
    Serial.print(" lastSeen=");
    Serial.print(lastSeenMs == 0 ? -1 : (long)(millis() - lastSeenMs));
    Serial.print(" temp=");
    Serial.println(currentTemp);
  }

  checkButton();

  // Non-blokerende BLE-scanning, så knappen reagerer med det samme
  if (!scanRunning) {
    scanRunning = pBLEScan->start(1, onScanComplete, false);
  }

  checkButton();

  if (notifyBleConnected && WiFi.status() == WL_CONNECTED) {
    notifyBleConnected = false;
    sendNtfy("BBQ termometer har forbindelse via Bluetooth!");
  }

  // Periodisk upload til server hvert 10. minut
  if (lastSeenMs > 0 && (lastUploadMs == 0 || millis() - lastUploadMs >= UPLOAD_INTERVAL_MS)) {
    lastUploadMs = millis();
    sendReadingToServer(currentTempVal, targetTemp, false);
  }

  if (lastSeenMs > 0 && !alarmSent && currentTempVal >= targetTemp) {
    alarmSent = true;
    sendReadingToServer(currentTempVal, targetTemp, true);
  }

  drawDisplay();
}
