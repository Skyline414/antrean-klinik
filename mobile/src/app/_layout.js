import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { AuthProvider, useAuth } from "../context/auth";
import { PRIMARY } from "../constants/warna";

function RootStack() {
  const { ready, loggedIn, signOut } = useAuth();

  // tunggu sampai token selesai dicek
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Protected guard={loggedIn} redirectTo="index">
        <Stack.Screen
          name="beranda"
          options={{
            title: "Beranda",
            headerRight: () => (
              <TouchableOpacity onPress={signOut} hitSlop={10}>
                <Text style={{ color: PRIMARY, fontSize: 16, fontWeight: "600" }}>
                  Keluar
                </Text>
              </TouchableOpacity>
            ),
          }}
        />
        <Stack.Screen name="status" options={{ title: "Status Antrean" }} />
      </Stack.Protected>
      <Stack.Protected guard={!loggedIn} redirectTo="beranda">
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="daftar" options={{ title: "Daftar Akun" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootStack />
    </AuthProvider>
  );
}
