import { View, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { AuthProvider, useAuth } from "../context/auth";
import { PRIMARY } from "../constants/warna";

function RootStack() {
  const { ready, loggedIn } = useAuth();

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
        <Stack.Screen name="beranda" options={{ title: "Beranda" }} />
        <Stack.Screen name="status" options={{ title: "Status Antrean" }} />
      </Stack.Protected>
      <Stack.Protected guard={!loggedIn} redirectTo="beranda">
        <Stack.Screen name="index" options={{ headerShown: false }} />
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
