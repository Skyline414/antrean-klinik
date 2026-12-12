import { View, Text, StyleSheet } from "react-native";

// Badge berwarna. size: "large" (status antrean) atau "small" (status sesi)
export default function BadgeStatus({ label, color, size = "large" }) {
  const small = size === "small";
  return (
    <View
      style={[
        styles.badge,
        small ? styles.badgeSmall : styles.badgeLarge,
        { backgroundColor: color },
      ]}
    >
      <Text style={[styles.text, small ? styles.textSmall : styles.textLarge]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "center", borderRadius: 999 },
  badgeLarge: { paddingHorizontal: 16, paddingVertical: 6 },
  badgeSmall: { paddingHorizontal: 12, paddingVertical: 4 },
  text: { color: "#fff", fontWeight: "700" },
  textLarge: { fontSize: 14 },
  textSmall: { fontSize: 12 },
});
