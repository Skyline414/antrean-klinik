import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getQueueStatus } from "../services/api";

const POLL_MS = 5000;

const statusColors = {
  Menunggu: "#eab308",
  Dipanggil: "#f97316",
  Dilayani: "#3b82f6",
  Selesai: "#22c55e",
  Batal: "#9ca3af",
};

const PRIMARY = "#2563eb";

const formatNumber = (n) => (n == null ? "-" : String(n));

export default function QueueStatus() {
  // id antrean dikirim dari layar sebelumnya: /status?id=1
  const { id } = useLocalSearchParams();
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;
    let active = true;

    const load = async () => {
      try {
        const data = await getQueueStatus(id);
        if (active) {
          setQueue(data);
          setError(null);
        }
      } catch (e) {
        if (active) setError(e.message);
      }
    };

    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id]);

  if (!id) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.label}>Antrean tidak ditemukan</Text>
      </View>
    );
  }

  if (!queue) {
    return (
      <View style={[styles.screen, styles.center]}>
        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : (
          <ActivityIndicator size="large" color={PRIMARY} />
        )}
      </View>
    );
  }

  const color = statusColors[queue.status] ?? "#9ca3af";

  return (
    <View style={styles.screen}>
      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.card}>
        <Text style={styles.label}>Nomor Antrean Anda</Text>
        <Text style={styles.number}>{formatNumber(queue.number)}</Text>

        <View style={[styles.badge, { backgroundColor: color }]}>
          <Text style={styles.badgeText}>{queue.status.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <MaterialCommunityIcons name="account-voice" size={24} color={PRIMARY} />
          <View style={styles.rowBody}>
            <Text style={styles.label}>Sedang dilayani</Text>
            <Text style={styles.value}>{formatNumber(queue.nowServing)}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.row}>
          <MaterialCommunityIcons name="clock-outline" size={24} color={PRIMARY} />
          <View style={styles.rowBody}>
            <Text style={styles.label}>Estimasi dipanggil</Text>
            <Text style={styles.value}>{queue.estimatedTime ?? "-"}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc", padding: 16, gap: 16 },
  center: { alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    alignItems: "stretch",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  label: { fontSize: 14, color: "#6b7280", textAlign: "center" },
  errorText: { fontSize: 14, color: "#ef4444", textAlign: "center" },
  number: {
    fontSize: 72,
    fontWeight: "800",
    color: PRIMARY,
    textAlign: "center",
    marginVertical: 8,
  },
  badge: {
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowBody: { flex: 1 },
  value: { fontSize: 22, fontWeight: "700", color: "#111827" },
  divider: { height: 1, backgroundColor: "#e5e7eb", marginVertical: 14 },
});
