import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://din-app.altare.global';
const DEVICE_ID = 'cook-baker-1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) {
    alert('Push-notifikationer virker kun på en fysisk enhed');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    alert('Tilladelse til notifikationer blev ikke givet');
    return null;
  }

  const token = (await Notifications.getExpoPushTokenAsync()).data;
  return token;
}

export default function App() {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchReadings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/readings?deviceId=${DEVICE_ID}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLatest(data.latest);
      setHistory(data.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        try {
          await fetch(`${API_URL}/api/push-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, deviceId: DEVICE_ID }),
          });
        } catch (err) {
          console.error('Kunne ikke registrere push-token:', err);
        }
      }
      fetchReadings();
    })();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>BBQ Temperatur</Text>

        {latest && (
          <View style={styles.card}>
            <Text style={styles.tempLabel}>Seneste temperatur</Text>
            <Text style={styles.tempValue}>{latest.temp.toFixed(1)} °C</Text>
            {latest.target && (
              <Text style={styles.target}>Mål: {latest.target} °C</Text>
            )}
            <Text style={styles.time}>
              {new Date(latest.updatedAt).toLocaleString('da-DK')}
            </Text>
          </View>
        )}

        <TouchableOpacity style={styles.button} onPress={fetchReadings} disabled={loading}>
          <Text style={styles.buttonText}>
            {loading ? 'Henter...' : 'Opdatér'}
          </Text>
        </TouchableOpacity>

        {error && <Text style={styles.error}>Fejl: {error}</Text>}

        <Text style={styles.sectionTitle}>Historik (sidste 24 timer)</Text>
        {history.length === 0 ? (
          <Text style={styles.empty}>Ingen målinger endnu</Text>
        ) : (
          history.slice().reverse().map((entry, idx) => (
            <View key={idx} style={styles.historyRow}>
              <Text style={styles.historyTime}>
                {new Date(entry.updatedAt).toLocaleTimeString('da-DK', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              <Text style={styles.historyTemp}>{entry.temp.toFixed(1)} °C</Text>
              {entry.alert && <Text style={styles.alertBadge}>🔥 Alarm</Text>}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scroll: {
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tempLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  tempValue: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#d32f2f',
  },
  target: {
    fontSize: 16,
    color: '#666',
    marginTop: 8,
  },
  time: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
  button: {
    backgroundColor: '#d32f2f',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginBottom: 20,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  error: {
    color: '#d32f2f',
    textAlign: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  empty: {
    textAlign: 'center',
    color: '#999',
    padding: 20,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  historyTime: {
    flex: 1,
    fontSize: 14,
    color: '#666',
  },
  historyTemp: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginRight: 8,
  },
  alertBadge: {
    fontSize: 12,
    color: '#d32f2f',
  },
});
