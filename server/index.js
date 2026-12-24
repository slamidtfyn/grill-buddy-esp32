import express from 'express';
import cors from 'cors';
import { kvGet, kvPut } from './kv.js';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const DEVICE_KEY = process.env.DEVICE_KEY || '';
const DEFAULT_DEVICE_ID = process.env.DEVICE_ID || 'cook-baker-1';
const MAX_HISTORY = 144; // 24 timer med 10-min. interval

async function sendExpoPush(token, title, body) {
  if (!token || !token.startsWith('ExponentPushToken')) return;
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      to: token,
      title,
      body,
      sound: 'default',
      priority: 'high',
    }),
  });
  console.log('Expo Push status:', res.status);
}

// Health check til Altare
app.get('/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// ESP32-C3 sender måling (hvert 10. min + ved alarm)
app.post('/api/readings', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    if (DEVICE_KEY && auth !== `Bearer ${DEVICE_KEY}`) {
      return res.status(401).json({ error: 'Ugyldig DEVICE_KEY' });
    }

    const { temp, target, alert = false, deviceId = DEFAULT_DEVICE_ID } = req.body;
    if (typeof temp !== 'number') {
      return res.status(400).json({ error: 'temp skal være et tal' });
    }

    const entry = {
      temp,
      target: typeof target === 'number' ? target : null,
      alert: Boolean(alert),
      updatedAt: new Date().toISOString(),
    };

    // 1. Gem seneste måling
    await kvPut(`device/${deviceId}/latest`, entry);

    // 2. Gem i 10-min. historik (behold seneste 144 punkter)
    const historyKey = `device/${deviceId}/history`;
    const history = (await kvGet(historyKey)) || [];
    history.push(entry);
    if (history.length > MAX_HISTORY) {
      history.splice(0, history.length - MAX_HISTORY);
    }
    await kvPut(historyKey, history);

    // 3. Send Expo Push ved alarm
    if (alert) {
      const pushToken = await kvGet(`device/${deviceId}/push_token`);
      await sendExpoPush(
        pushToken,
        'BBQ Temp Naet!',
        `Stegen har naaet ${temp.toFixed(1)} C (maal: ${target} C)!`
      );
    }

    res.json({ ok: true, entry });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Expo-app henter seneste måling + 24t historik
app.get('/api/readings', async (req, res) => {
  try {
    const deviceId = req.query.deviceId || DEFAULT_DEVICE_ID;
    const [latest, history] = await Promise.all([
      kvGet(`device/${deviceId}/latest`),
      kvGet(`device/${deviceId}/history`),
    ]);
    res.json({ deviceId, latest, history: history || [] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// Expo-app registrerer sit ExponentPushToken
app.post('/api/push-token', async (req, res) => {
  try {
    const { token, deviceId = DEFAULT_DEVICE_ID } = req.body;
    if (!token || !token.startsWith('ExponentPushToken')) {
      return res.status(400).json({ error: 'Ugyldigt Expo push token' });
    }
    await kvPut(`device/${deviceId}/push_token`, token);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`BBQ server lytter på port ${PORT}`);
});
