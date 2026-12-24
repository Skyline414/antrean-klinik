import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import SessionCard from "../components/SessionCard";
import { PRIMARY } from "../constants/warna";
import {
  getSessions,
  getActiveQueues,
  takeQueue,
  getPatient,
} from "../services/api";

// tanggal hari ini menurut jam HP, format YYYY-MM-DD
const todayText = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const POLL_MS = 5000;

export default function Home() {
  const router = useRouter();
  const patient = getPatient();
  const [sessions, setSessions] = useState([]);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [takeError, setTakeError] = useState(null);
  const [takingId, setTakingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [newSessions, newQueues] = await Promise.all([
        getSessions(),
        getActiveQueues(),
      ]);
      setSessions(newSessions);
      setQueues(newQueues);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  // muat saat dibuka, lalu ulangi supaya datanya tidak basi
  useEffect(() => {
    load().finally(() => setLoading(false));
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const openStatus = (queueId) =>
    router.push({ pathname: "/status", params: { id: String(queueId) } });

  // antrean dari sesi yang sudah lewat tidak dihitung, supaya tidak terkunci
  const activeQueue = queues.find((q) => {
    const session = sessions.find((s) => s.id === q.sessionId);
    return !session || session.date >= todayText();
  });

  const hasActiveQueue = Boolean(activeQueue);

  const onTakeQueue = async (sessionId) => {
    setTakingId(sessionId);
    setTakeError(null);
    try {
      const queue = await takeQueue(sessionId);
      setQueues((old) => [...old, queue]); // tombol lain langsung hilang
      openStatus(queue.id);
      load();
    } catch (e) {
      setTakeError(e.message);
    } finally {
      setTakingId(null);
    }
  };

  const header = (
    <View style={styles.header}>
      {patient && (
        <View style={styles.card}>
          <Text style={styles.greeting}>Halo, {patient.name}</Text>
          {activeQueue ? (
            <>
              <Text style={styles.profileLine}>
                Antrean kamu: {activeQueue.code} · {activeQueue.status}
              </Text>
              <Text style={styles.profileLine}>
                Sedang dilayani: {activeQueue.nowServing ?? "-"}
              </Text>
            </>
          ) : (
            <Text style={styles.profileLine}>
              Belum ada antrean. Pilih sesi di bawah.
            </Text>
          )}
        </View>
      )}
      <Text style={styles.title}>Sesi Pelayanan</Text>
      {(takeError || error) && (
        <Text style={styles.errorText}>{takeError || error}</Text>
      )}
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
      renderItem={({ item }) => {
        const queue = queues.find((q) => q.sessionId === item.id);
        return (
          <SessionCard
            session={item}
            queue={queue}
            canTake={item.isOpen && !hasActiveQueue}
            loading={takingId === item.id}
            disabled={takingId !== null}
            onTake={() => onTakeQueue(item.id)}
            onView={() => openStatus(queue.id)}
          />
        );
      }}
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
});
