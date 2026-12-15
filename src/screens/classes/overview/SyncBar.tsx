import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { tapFeedback } from "@/lib/device";
import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { GradientCard, Icon, Row, T } from "@/ui";

import { GLASS, SYNC_INTERVALS, clockWithSeconds } from "@/screens/classes/overview/types";

/** Seconds left until the next quick sync, counted from when the current countdown started */
export function useSecondsUntilSync(countdownFrom: number, intervalSec: number): number {
  const now = useNow(1000);
  return Math.max(0, intervalSec - Math.floor((now.getTime() - countdownFrom) / 1000));
}

function NextSyncPill({ countdownFrom, intervalSec, syncing }: { countdownFrom: number; intervalSec: number; syncing: boolean }) {
  const { c } = useTheme();
  const seconds = useSecondsUntilSync(countdownFrom, intervalSec);
  return (
    <Row gap={6} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: GLASS }}>
      {syncing ? <ActivityIndicator size="small" color={c.gold} /> : <Icon name="refresh-cw" size={11} color={c.onDarkMuted} />}
      <Text style={{ color: c.onDark, fontSize: 11.5, fontWeight: "600", fontFamily: "monospace" }}>{seconds > 0 ? `Next sync in ${seconds}s` : "Syncing…"}</Text>
    </Row>
  );
}

/** A small see-through button for the dark bar */
function GlassButton({ label, active, onPress, accessibilityLabel }: { label: string; active?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => ({ minHeight: 34, paddingHorizontal: 12, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: active ? c.primary : GLASS, opacity: pressed ? 0.75 : 1 })}
    >
      <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

interface SyncBarProps {
  autoRefresh: boolean;
  onToggleAuto: () => void;
  intervalSec: number;
  onIntervalChange: (seconds: number) => void;
  /** When the lists were last refreshed (a timestamp), or null before the first load */
  updatedAt: number | null;
  /** When the current "next sync in" countdown started (a timestamp) */
  countdownFrom: number;
  syncing: boolean;
  liveCount: number;
  scheduledCount: number;
  onOpenMonitor: () => void;
  onRefresh: () => void;
}

/**
 * The real-time engine's status: whether live sync is on, how many classes run now, when the lists were
 * last updated, and the controls for the sync interval.
 */
export function SyncBar({ autoRefresh, onToggleAuto, intervalSec, onIntervalChange, updatedAt, countdownFrom, syncing, liveCount, scheduledCount, onOpenMonitor, onRefresh }: SyncBarProps) {
  const { c } = useTheme();

  return (
    <GradientCard gradient="navyDeep" padding={14} style={{ gap: 12 }}>
      <Row justify="space-between">
        <Row gap={8} style={{ flex: 1 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: autoRefresh ? c.success : c.textFaint }} />
          <T variant="label" color={autoRefresh ? c.success : c.onDarkMuted}>
            {autoRefresh ? "Real-time live sync" : "Sync paused"}
          </T>
        </Row>
        <Pressable
          onPress={syncing ? undefined : onRefresh}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Refresh all data"
          style={({ pressed }) => ({ width: 40, height: 34, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: GLASS, opacity: pressed ? 0.7 : 1 })}
        >
          {syncing ? <ActivityIndicator size="small" color={c.onDark} /> : <Icon name="refresh-cw" size={15} color={c.onDark} />}
        </Pressable>
      </Row>

      <Row gap={8} wrap>
        {liveCount > 0 ? (
          <>
            <Row gap={5}>
              <Icon name="zap" size={13} color={c.gold} />
              <T variant="smallStrong" color="gold">
                {liveCount} in-progress live class{liveCount > 1 ? "es" : ""}
              </T>
            </Row>
            <Pressable
              onPress={onOpenMonitor}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Open the live class monitor"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 30, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: c.gold, opacity: pressed ? 0.8 : 1 })}
            >
              <Icon name="maximize-2" size={12} color={c.navy} />
              <Text style={{ color: c.navy, fontSize: 11.5, fontWeight: "800" }}>Live monitor</Text>
            </Pressable>
          </>
        ) : (
          <T variant="small" color="onDarkMuted">
            0 classes running now
          </T>
        )}
        <T variant="small" color="onDarkMuted">
          •
        </T>
        <T variant="smallStrong" color="onDark">
          {scheduledCount} scheduled
        </T>
      </Row>

      <Row gap={10} wrap>
        {updatedAt ? (
          <T variant="caption" color="onDarkMuted" style={{ fontFamily: "monospace" }}>
            Updated: {clockWithSeconds(updatedAt)}
          </T>
        ) : null}
        {autoRefresh ? <NextSyncPill countdownFrom={countdownFrom} intervalSec={intervalSec} syncing={syncing} /> : null}
      </Row>

      <Row gap={8} wrap>
        <T variant="caption" color="onDarkMuted">
          Every:
        </T>
        {SYNC_INTERVALS.map((seconds) => (
          <GlassButton key={seconds} label={`${seconds}s`} active={intervalSec === seconds} onPress={() => onIntervalChange(seconds)} accessibilityLabel={`Sync every ${seconds} seconds`} />
        ))}
        <View style={{ flex: 1 }} />
        <GlassButton label={autoRefresh ? "Auto sync on" : "Resume auto sync"} active={!autoRefresh} onPress={onToggleAuto} accessibilityLabel={autoRefresh ? "Pause auto sync" : "Resume auto sync"} />
      </Row>
    </GradientCard>
  );
}
