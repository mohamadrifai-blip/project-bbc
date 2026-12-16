import { StatusBadge } from "@/components/status-badge";

export function Status({ map, value }: { map: Record<string, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }>; value: string }) {
  const s = map[value] ?? { label: value, tone: "neutral" as const };
  return <StatusBadge tone={s.tone}>{s.label}</StatusBadge>;
}
