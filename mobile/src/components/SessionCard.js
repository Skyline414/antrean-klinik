import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import BadgeStatus from "./BadgeStatus";
import { PRIMARY, sessionColors } from "../constants/warna";
import { formatDate, formatTimeRange } from "../utils/format";

// Kartu satu sesi pelayanan.
// queue: antrean aktif pasien di sesi ini, kalau ada.
// loading: kartu ini sedang mengambil antrean. disabled: tombol dikunci.
export default function SessionCard({
  session,
  queue,
  canTake,
  loading,
  disabled,
  onTake,
  onView,
}) {
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.date}>{formatDate(session.date)}</Text>
        <BadgeStatus
          label={session.isOpen ? "BUKA" : "TUTUP"}
          color={session.isOpen ? sessionColors.open : sessionColors.closed}
          size="small"
        />
      </View>

      <View style={styles.row}>
        <MaterialCommunityIcons name="clock-outline" size={20} color={PRIMARY} />
        <Text style={styles.rowText}>
          {formatTimeRange(session.startTime, session.endTime)}
        </Text>
      </View>

      <View style={styles.row}>
        <MaterialCommunityIcons name="account-group-outline" size={20} color={PRIMARY} />
        <Text style={styles.rowText}>
          Sisa kuota: {session.remainingQuota} dari {session.quota}
        </Text>
      </View>

      {queue ? (
        <TouchableOpacity style={styles.button} onPress={onView}>
          <Text style={styles.buttonText}>Lihat Antrean</Text>
        </TouchableOpacity>
      ) : (
        canTake && (
          <TouchableOpacity
            style={[styles.button, loading && styles.buttonOff]}
            onPress={onTake}
            disabled={disabled}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Ambil Antrean</Text>
            )}
          </TouchableOpacity>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  date: { fontSize: 18, fontWeight: "700", color: "#111827" },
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
