import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../context/auth";
import { PRIMARY } from "../constants/warna";

export default function Login() {
  const { signIn, expired } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      setError("Email dan password harus diisi");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // kalau berhasil, layout otomatis pindah ke beranda
      await signIn(email.trim(), password);
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Image
            source={require("../../assets/new-icon.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />

          <Text style={styles.title}>Masuk</Text>
          <Text style={styles.subtitle}>Sistem Pendaftaran Antrean Klinik</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="nama@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            secureTextEntry
            autoCapitalize="none"
            editable={!loading}
            onSubmitEditing={onSubmit}
          />

          {expired && !error && (
            <Text style={styles.noticeText}>
              Sesi habis, silakan masuk lagi
            </Text>
          )}
          {error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonOff]}
            onPress={onSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Masuk</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.link}
            onPress={() => router.push("/daftar")}
            disabled={loading}
          >
            <Text style={styles.linkText}>
              Belum punya akun? <Text style={styles.linkBold}>Daftar</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  content: { flexGrow: 1, padding: 16, justifyContent: "center" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  logoImage: { width: 72, height: 72, alignSelf: "center", marginBottom: 8 },
  title: { fontSize: 28, fontWeight: "800", color: PRIMARY },
  subtitle: { fontSize: 14, color: "#6b7280", marginBottom: 12 },
  label: { fontSize: 14, fontWeight: "600", color: "#374151", marginTop: 4 },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#111827",
  },
  errorText: { fontSize: 14, color: "#ef4444", marginTop: 4 },
  button: {
    height: 48,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  buttonOff: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  noticeText: { color: "#92400e", marginTop: 8, fontSize: 14 },
  link: { alignItems: "center", paddingVertical: 12 },
  linkText: { fontSize: 14, color: "#6b7280" },
  linkBold: { color: PRIMARY, fontWeight: "700" },
});
