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
import { useAuth } from "../context/auth";
import { PRIMARY } from "../constants/warna";

const FIELDS = [
  {
    key: "name",
    label: "Nama lengkap",
    placeholder: "Nama sesuai identitas",
    props: { autoCapitalize: "words" },
  },
  {
    key: "nik",
    label: "NIK",
    placeholder: "16 digit",
    props: { keyboardType: "number-pad", maxLength: 16 },
  },
  {
    key: "phone",
    label: "No. HP",
    placeholder: "08xxxxxxxxxx",
    props: { keyboardType: "phone-pad", maxLength: 15 },
  },
  {
    key: "address",
    label: "Alamat",
    placeholder: "Alamat tempat tinggal",
    props: { autoCapitalize: "sentences" },
  },
  {
    key: "email",
    label: "Email",
    placeholder: "nama@email.com",
    props: { keyboardType: "email-address", autoCapitalize: "none", autoCorrect: false },
  },
  {
    key: "password",
    label: "Password",
    placeholder: "Minimal 6 karakter",
    props: { secureTextEntry: true, autoCapitalize: "none" },
  },
  {
    key: "confirmPassword",
    label: "Konfirmasi password",
    placeholder: "Ketik ulang password",
    props: { secureTextEntry: true, autoCapitalize: "none" },
  },
];

const EMPTY = { name: "", nik: "", phone: "", address: "", email: "", password: "", confirmPassword: "" };

// Hasilnya teks kesalahan, atau null kalau isian sudah benar
function validate(form) {
  if (form.name.length < 2) return "Nama minimal 2 huruf";
  if (!/^\d{16}$/.test(form.nik)) return "NIK harus 16 angka";
  if (!/^\d{8,15}$/.test(form.phone)) return "No. HP harus 8 sampai 15 angka";
  if (form.address.length < 3) return "Alamat harus diisi";
  if (!/^\S+@\S+\.\S+$/.test(form.email)) return "Format email tidak benar";
  if (form.password.length < 6) return "Password minimal 6 karakter";
  if (form.confirmPassword !== form.password) return "Konfirmasi password tidak sama";
  return null;
}

export default function Register() {
  const { signUp } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const setField = (key, value) => setForm((old) => ({ ...old, [key]: value }));

  const onSubmit = async () => {
    const clean = {
      name: form.name.trim(),
      nik: form.nik.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      email: form.email.trim(),
      password: form.password,
      confirmPassword: form.confirmPassword,
    };
    const problem = validate(clean);
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // kalau berhasil, layout otomatis pindah ke beranda
      await signUp(clean);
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
        <Image
          source={require("../../assets/new-icon.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />

        <View style={styles.card}>
          {FIELDS.map((field) => (
            <View key={field.key}>
              <Text style={styles.label}>{field.label}</Text>
              <TextInput
                style={styles.input}
                value={form[field.key]}
                onChangeText={(value) => setField(field.key, value)}
                placeholder={field.placeholder}
                editable={!loading}
                {...field.props}
              />
            </View>
          ))}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonOff]}
            onPress={onSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Daftar</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  content: { flexGrow: 1, padding: 16 },
  logoImage: { width: 72, height: 72, alignSelf: "center", marginVertical: 16 },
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
  label: { fontSize: 14, fontWeight: "600", color: "#374151", marginTop: 4, marginBottom: 4 },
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
});
