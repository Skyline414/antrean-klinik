import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Beranda" }} />
      <Stack.Screen name="status" options={{ title: "Status Antrean" }} />
    </Stack>
  );
}
