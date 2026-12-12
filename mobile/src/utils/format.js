const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

// "2026-12-15" -> "15 Des 2026"
export function formatDate(value) {
  if (!value) return "-";
  const [year, month, day] = value.split("-");
  return Number(day) + " " + MONTHS[Number(month) - 1] + " " + year;
}

// "08:00", "12:00" -> "08:00 - 12:00"
export const formatTimeRange = (start, end) => (start ?? "-") + " - " + (end ?? "-");

// 7 -> "7", kosong -> "-"
export const formatNumber = (n) => (n == null ? "-" : String(n));
