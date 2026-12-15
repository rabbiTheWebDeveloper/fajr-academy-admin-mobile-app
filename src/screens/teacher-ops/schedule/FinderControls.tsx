import React from "react";
import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { Card, Chip, Icon, Row, T, TimeField } from "@/ui";
import { DAY_END_MINS, DAY_KEYS, DAY_LABELS, DAY_START_MINS, formatDuration, minsToDisplay, minsToHHMM, type DayKey } from "@/screens/teacher-ops/lib/time-utils";
import type { HourlySlot } from "@/screens/teacher-ops/schedule/types";

export const DURATION_OPTIONS = [30, 45, 60, 90, 120];
const HOUR_OPTIONS = Array.from({ length: (DAY_END_MINS - DAY_START_MINS) / 60 }, (_, i) => DAY_START_MINS + i * 60);

function StepTitle({ step, title, action }: { step: number; title: string; action?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Row justify="space-between" gap={8}>
      <Row gap={8} style={{ flex: 1 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "800" }}>{step}</Text>
        </View>
        <T variant="title">{title}</T>
      </Row>
      {action}
    </Row>
  );
}

function LinkButton({ label, icon, onPress }: { label: string; icon?: React.ComponentProps<typeof Icon>["name"]; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 }}>
      {icon ? <Icon name={icon} size={13} color={c.primaryText} /> : null}
      <Text style={{ color: c.primaryText, fontSize: 12.5, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

const DAY_PRESETS: { label: string; days: DayKey[] }[] = [
  { label: "Sat · Mon · Wed", days: ["monday", "wednesday", "saturday"] },
  { label: "Sun · Tue · Thu", days: ["sunday", "tuesday", "thursday"] },
  { label: "All 7 days", days: [...DAY_KEYS] },
];

export function sameDays(a: DayKey[], b: DayKey[]): boolean {
  return a.length === b.length && a.every((d, i) => d === b[i]);
}

/** "Monday", "Sun, Tue, Thu" or "All 7 days" */
export function formatSelectedDays(days: DayKey[]): string {
  if (days.length === 1) return DAY_LABELS[days[0]].long;
  if (days.length === DAY_KEYS.length) return "All 7 days";
  return days.map((d) => DAY_LABELS[d].short).join(", ");
}

interface PickerProps {
  days: DayKey[];
  today: DayKey;
  startMins: number;
  endMins: number;
  exactMode: boolean;
  /** Tap a day: add or remove it (at least one stays) */
  onToggleDay: (day: DayKey) => void;
  onDays: (days: DayKey[]) => void;
  onToggleExact: () => void;
  onPickHour: (mins: number) => void;
  onPickDuration: (mins: number) => void;
  onExactStart: (value: string) => void;
  onExactEnd: (value: string) => void;
}

/** Step 1 "Pick a day" and step 2 "Pick a time" */
export function DayTimePicker({ days, today, startMins, endMins, exactMode, onToggleDay, onDays, onToggleExact, onPickHour, onPickDuration, onExactStart, onExactEnd }: PickerProps) {
  const { c } = useTheme();
  const duration = endMins - startMins;

  return (
    <Card style={{ gap: 18 }}>
      <View style={{ gap: 10 }}>
        <StepTitle step={1} title={days.length > 1 ? `Pick day(s) · ${days.length} selected` : "Pick day(s)"} action={!sameDays(days, [today]) ? <LinkButton label="Today only" onPress={() => onDays([today])} /> : undefined} />
        <Row gap={6} wrap>
          {DAY_PRESETS.map((preset) => (
            <Chip key={preset.label} label={preset.label} selected={sameDays(days, preset.days)} onPress={() => onDays(preset.days)} />
          ))}
        </Row>
        <Row gap={5}>
          {DAY_KEYS.map((key) => {
            const active = days.includes(key);
            const isToday = key === today;
            return (
              <Pressable
                key={key}
                onPress={() => onToggleDay(key)}
                accessibilityRole="button"
                accessibilityLabel={`${DAY_LABELS[key].long}${isToday ? ", today" : ""}`}
                accessibilityState={{ selected: active }}
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: radius.md,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: active ? c.primary : c.border,
                  backgroundColor: active ? c.primary : c.surfaceAlt,
                }}
              >
                <Text style={{ color: active ? "#ffffff" : c.text, fontSize: 12.5, fontWeight: "800" }}>{DAY_LABELS[key].short}</Text>
                {isToday ? <Text style={{ color: active ? "rgba(255,255,255,0.85)" : c.successText, fontSize: 8.5, fontWeight: "800", letterSpacing: 0.5 }}>TODAY</Text> : null}
              </Pressable>
            );
          })}
        </Row>
        <T variant="caption" color="faint">
          Tap several days to find teachers free on all of them at the same time.
        </T>
      </View>

      <View style={{ gap: 10 }}>
        <StepTitle step={2} title="Pick a time" action={<LinkButton label={exactMode ? "Use quick hours" : "Set exact time"} icon="clock" onPress={onToggleExact} />} />
        {exactMode ? (
          <View style={{ gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
            <Row gap={10} align="flex-start">
              <TimeField label="From" value={minsToHHMM(startMins)} onChange={onExactStart} containerStyle={{ flex: 1 }} />
              <TimeField label="To" value={minsToHHMM(endMins)} onChange={onExactEnd} containerStyle={{ flex: 1 }} />
            </Row>
            <T variant="smallStrong" color="primary">
              {formatDuration(duration)} window
            </T>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {HOUR_OPTIONS.map((h) => (
                <Chip key={h} label={minsToDisplay(h)} selected={h === startMins} onPress={() => onPickHour(h)} />
              ))}
            </View>
            <Row gap={6} wrap>
              <T variant="caption" color="muted" weight="700">
                Class length:
              </T>
              {DURATION_OPTIONS.map((d) => (
                <Chip key={d} label={formatDuration(d)} selected={d === duration} onPress={() => onPickDuration(d)} />
              ))}
            </Row>
          </View>
        )}
        <T variant="small" color="muted">
          Showing teachers free on{" "}
          <T variant="smallStrong">{days.length > 1 ? `all ${days.length} days (${formatSelectedDays(days)})` : formatSelectedDays(days)}</T> from <T variant="smallStrong">{minsToDisplay(startMins)}</T> to <T variant="smallStrong">{minsToDisplay(endMins)}</T>.
        </T>
      </View>
    </Card>
  );
}

/** How free an hour is: no one free (red) … most free (deep green), as on the website */
function hourTone(freeCount: number, total: number): { level: 0 | 1 | 2 | 3 } {
  if (total === 0 || freeCount === 0) return { level: 0 };
  const ratio = freeCount / total;
  if (ratio < 0.34) return { level: 1 };
  if (ratio < 0.67) return { level: 2 };
  return { level: 3 };
}

/** "Free teachers by hour": tap an hour to jump to it */
export function HourlyOverview({ hourly, totalTeachers, dayLong, startMins, endMins, onPickHour }: { hourly: HourlySlot[]; totalTeachers: number; dayLong: string; startMins: number; endMins: number; onPickHour: (mins: number) => void }) {
  const { c } = useTheme();
  const rows: HourlySlot[][] = [];
  for (let i = 0; i < hourly.length; i += 7) rows.push(hourly.slice(i, i + 7));

  const look = (level: 0 | 1 | 2 | 3) => {
    if (level === 0) return toneColors(c, "danger");
    if (level === 1) return toneColors(c, "warning");
    return toneColors(c, "success");
  };

  return (
    <Card style={{ gap: 10 }}>
      <Row justify="space-between" gap={8} wrap>
        <Row gap={6}>
          <Icon name="clock" size={14} color={c.primary} />
          <T variant="label" color="muted">
            Free teachers by hour · {dayLong}
          </T>
        </Row>
        <T variant="caption" color="faint">
          Tap an hour to jump to it
        </T>
      </Row>
      {rows.map((row, rowIndex) => (
        <Row key={rowIndex} gap={5} align="stretch">
          {row.map((slot) => {
            const { level } = hourTone(slot.freeCount, totalTeachers);
            const t = look(level);
            const strong = level === 3;
            const fg = strong ? "#ffffff" : t.fg;
            const selected = slot.startMins < endMins && slot.endMins > startMins;
            return (
              <Pressable
                key={slot.startMins}
                onPress={() => onPickHour(slot.startMins)}
                accessibilityRole="button"
                accessibilityLabel={`${slot.label}: ${slot.freeCount} free, ${slot.busyCount} busy`}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 7,
                  borderRadius: radius.md,
                  backgroundColor: strong ? t.solid : t.bg,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? c.primary : `${t.solid}40`,
                }}
              >
                <Text style={{ color: fg, fontSize: 9.5, fontWeight: "700", opacity: 0.85 }}>{slot.label.replace(":00", "")}</Text>
                <Text style={{ color: fg, fontSize: 17, fontWeight: "900" }}>{slot.freeCount}</Text>
                <Text style={{ color: fg, fontSize: 8, fontWeight: "700", opacity: 0.75 }}>FREE</Text>
              </Pressable>
            );
          })}
          {row.length < 7 ? Array.from({ length: 7 - row.length }, (_, i) => <View key={`pad-${i}`} style={{ flex: 1 }} />) : null}
        </Row>
      ))}
    </Card>
  );
}
