import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";

import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, ButtonRow, Chip, EmptyState, FilterRow, Icon, Row, SearchBar, Sheet, T } from "@/ui";

import { SessionDetailSheet } from "@/screens/classes/overview/SessionDetailSheet";
import { CompactSessionRow, LiveClassCard } from "@/screens/classes/overview/SessionCards";
import { useSecondsUntilSync } from "@/screens/classes/overview/SyncBar";
import { TYPE_FILTERS, clockWithSeconds, longDate, type ClassSession, type ListLayout, type TypeFilter } from "@/screens/classes/overview/types";

/** The academy's wall clock, ticking each second */
function AcademyClock() {
  const { c } = useTheme();
  const now = useNow(1000);
  return (
    <View style={{ alignItems: "center", paddingVertical: 8, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
      <Text style={{ color: c.warningText, fontSize: 18, fontWeight: "800", fontFamily: "monospace", letterSpacing: 1 }}>{clockWithSeconds(now)}</Text>
      <T variant="caption" color="muted">
        {longDate(now)} · academy time
      </T>
    </View>
  );
}

/** Refresh button that also tells how soon the next automatic sync is */
function SyncButton({ countdownFrom, intervalSec, autoRefresh, syncing, onPress }: { countdownFrom: number; intervalSec: number; autoRefresh: boolean; syncing: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const seconds = useSecondsUntilSync(countdownFrom, intervalSec);
  return (
    <Pressable
      onPress={syncing ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel="Refresh now"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 })}
    >
      {syncing ? <ActivityIndicator size="small" color={c.primary} /> : <Icon name="refresh-cw" size={13} color={c.textMuted} />}
      <T variant="smallStrong" color="muted">
        {autoRefresh ? (seconds > 0 ? `Sync in ${seconds}s` : "Syncing…") : "Refresh"}
      </T>
    </Pressable>
  );
}

interface LiveMonitorSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The live classes after the search and type filter */
  classes: ClassSession[];
  scheduledCount: number;
  search: string;
  onSearch: (text: string) => void;
  typeFilter: TypeFilter;
  onTypeFilter: (type: TypeFilter) => void;
  /** When the current "next sync in" countdown started */
  countdownFrom: number;
  intervalSec: number;
  autoRefresh: boolean;
  syncing: boolean;
  onRefresh: () => void;
  onSwitchToScheduled: () => void;
}

/**
 * The website's full-screen "Live Class Monitoring Console": every running class with its live clock, the
 * academy's wall clock, and the same search and type filter as the Live tab. It keeps syncing while open.
 */
export function LiveMonitorSheet({ visible, onClose, classes, scheduledCount, search, onSearch, typeFilter, onTypeFilter, countdownFrom, intervalSec, autoRefresh, syncing, onRefresh, onSwitchToScheduled }: LiveMonitorSheetProps) {
  const [layout, setLayout] = useState<ListLayout>("cards");
  const [detail, setDetail] = useState<ClassSession | null>(null);

  // A class left open must not pop up again the next time the monitor is opened
  const close = () => {
    setDetail(null);
    onClose();
  };

  const renderItem = useCallback(
    ({ item, index }: { item: ClassSession; index: number }) => (layout === "cards" ? <LiveClassCard cls={item} onOpen={setDetail} /> : <CompactSessionRow cls={item} index={index} onOpen={setDetail} />),
    [layout]
  );

  return (
    <Sheet visible={visible} onClose={close} title="Live class monitor" subtitle={`${classes.length} active in-progress · ${scheduledCount} upcoming`} full scroll={false}>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
        <AcademyClock />
        <SearchBar value={search} onChangeText={onSearch} placeholder="Search teacher, student..." />
        <FilterRow>
          {TYPE_FILTERS.map((option) => (
            <Chip key={option.value} label={option.label} selected={typeFilter === option.value} onPress={() => onTypeFilter(option.value)} />
          ))}
        </FilterRow>
        {/* The layout toggle and the only manual refresh get a row of their own, in plain view as on the website
            (at the end of the sideways-scrolling filter row they started off the screen edge) */}
        <Row justify="space-between" gap={8} wrap>
          <Row gap={8}>
            <Chip label="Cards" icon="grid" selected={layout === "cards"} onPress={() => setLayout("cards")} />
            <Chip label="Compact" icon="list" selected={layout === "compact"} onPress={() => setLayout("compact")} />
          </Row>
          <SyncButton countdownFrom={countdownFrom} intervalSec={intervalSec} autoRefresh={autoRefresh} syncing={syncing} onPress={onRefresh} />
        </Row>
      </View>

      <FlatList
        data={classes}
        keyExtractor={(item) => item._id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: layout === "cards" ? 14 : 8 }}
        initialNumToRender={4}
        windowSize={7}
        ListEmptyComponent={
          <View style={{ alignItems: "center" }}>
            <EmptyState
              icon="play"
              tone="warning"
              title="No In-Progress Classes Right Now"
              message="There are currently no active live class sessions running in the academy. The monitor refreshes by itself every few seconds."
            />
            <ButtonRow style={{ justifyContent: "center" }}>
              <Button
                title={`View scheduled classes (${scheduledCount})`}
                icon="clock"
                size="sm"
                onPress={() => {
                  close();
                  onSwitchToScheduled();
                }}
              />
              <Button title="Exit monitor" variant="secondary" size="sm" onPress={close} />
            </ButtonRow>
          </View>
        }
      />

      <SessionDetailSheet session={detail} onClose={() => setDetail(null)} />
    </Sheet>
  );
}
