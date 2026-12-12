import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getSessions, takeQueue, getPatient } from "../services/api";

const PRIMARY = "#2563eb";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// "2026-12-15" -> "15 Des 2026"
function formatDate(value) {
  if (!value) return "-";
  const [year, month, day] = value.split("-");
  return Number(day) + " " + MONTHS[Number(month) - 1] + " " + year;
}

export default function Home() {
  const router = useRouter();
  const patient = getPatient();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [takingId, setTakingId] = useState(null);

  const load = useCallback(async () => {
    try {
      setSessions(await getSessions());
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const onTakeQueue = async (sessionId) => {
    setTakingId(sessionId);
    setError(null);
    try {
      const queue = await takeQueue(sessionId);
      router.push({ pathname: "/status", params: { id: String(queue.id) } });
    } catch (e) {
      setError(e.message);
    } finally {
      setTakingId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      {patient && (
        <View style={styles.card}>
          <Text style={styles.greeting}>Halo, {patient.name}</Text>
          <Text style={styles.profileLine}>NIK: {patient.nik}</Text>
          <Text style={styles.profileLine}>No. HP: {patient.phone}</Text>
        </View>
      )}
      <Text style={styles.title}>Sesi Pelayanan</Text>
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={sessions}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Text style={styles.empty}>Belum ada sesi pelayanan</Text>
      }
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.date}>{formatDate(item.date)}</Text>
            <View
              style={[
                styles.badge,
                { backgroundColor: item.isOpen ? "#22c55e" : "#9ca3af" },
              ]}
            >
              <Text style={styles.badgeText}>
                {item.isOpen ? "BUKA" : "TUTUP"}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <MaterialCommunityIcons name="clock-outline" size={20} color={PRIMARY} />
            <Text style={styles.rowText}>
              {item.startTime} - {item.endTime}
            </Text>
          </View>

          <View style={styles.row}>
            <MaterialCommunityIcons name="account-group-outline" size={20} color={PRIMARY} />
            <Text style={styles.rowText}>
              Sisa kuota: {item.remainingQuota} dari {item.quota}
            </Text>
          </View>

          {item.isOpen && (
            <TouchableOpacity
              style={[styles.button, takingId === item.id && styles.buttonOff]}
              onPress={() => onTakeQueue(item.id)}
              disabled={takingId !== null}
            >
              {takingId === item.id ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Ambil Antrean</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  center: { alignItems: "center", justifyContent: "center" },
  list: { padding: 16, gap: 16 },
  header: { gap: 12 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  greeting: { fontSize: 20, fontWeight: "700", color: "#111827" },
  profileLine: { fontSize: 14, color: "#6b7280" },
  title: { fontSize: 18, fontWeight: "700", color: "#111827" },
  errorText: { fontSize: 14, color: "#ef4444" },
  empty: { fontSize: 14, color: "#6b7280", textAlign: "center" },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  date: { fontSize: 18, fontWeight: "700", color: "#111827" },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowText: { fontSize: 15, color: "#374151" },
  button: {
    height: 48,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  buttonOff: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
