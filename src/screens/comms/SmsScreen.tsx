import React, { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Icon, Screen, Skeleton, StatTile, T, TileGrid, type IconName, type ScrollViewRef } from "@/ui";

import { ComposeTab } from "@/screens/comms/sms/ComposeTab";
import { GuideTab } from "@/screens/comms/sms/GuideTab";
import { HistoryTab } from "@/screens/comms/sms/HistoryTab";
import type { IssuedCode } from "@/screens/comms/sms/PairingCodeCard";
import { PhonesTab } from "@/screens/comms/sms/PhonesTab";
import type { CampaignListReply, DeviceListReply } from "@/screens/comms/sms/types";
import { usePoll } from "@/screens/comms/sms/usePoll";

type Tab = "compose" | "history" | "phones" | "guide";

/**
 * The page tabs, with the website's small badges: SMS still waiting on History, "!" on Phones when none is online.
 * As on the website at phone width, the four tabs share the width equally with the icon above the label, so
 * every tab (Guide included) is always on screen and the active one can never sit out of view.
 */
function SmsTabs({ value, onChange, tabs }: { value: Tab; onChange: (tab: Tab) => void; tabs: { id: Tab; label: string; icon: IconName; badge?: string }[] }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", paddingHorizontal: 6, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border }}>
      {tabs.map((tab) => {
        const active = tab.id === value;
        const alert = tab.badge === "!";
        return (
          <Pressable
            key={tab.id}
            onPress={() => {
              tapFeedback();
              onChange(tab.id);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.badge ? `${tab.label}, ${alert ? "no phone online" : `${tab.badge} waiting`}` : tab.label}
            android_ripple={{ color: c.border }}
            style={{ flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", gap: 3, height: 54, paddingHorizontal: 4, borderBottomWidth: 2.5, borderBottomColor: active ? c.primary : "transparent" }}
          >
            <Icon name={tab.icon} size={17} color={active ? c.primary : c.textFaint} />
            <T variant="bodyStrong" color={active ? "primary" : "muted"} weight={active ? "700" : "600"} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 12.5 }}>
              {tab.label}
            </T>
            {tab.badge ? (
              // Pinned to the icon's top-right corner, like a badge on an app icon; measured against the whole tab so a long count never wraps
              <View
                style={{
                  position: "absolute",
                  top: 4,
                  left: "50%",
                  marginLeft: 4,
                  minWidth: 18,
                  height: 18,
                  paddingHorizontal: 5,
                  borderRadius: 9,
                  borderWidth: 1.5,
                  borderColor: c.surface,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: alert ? c.danger : c.primary,
                }}
              >
                <T variant="caption" color="onDark" weight="800" numberOfLines={1} style={{ fontSize: 10, lineHeight: 12 }}>
                  {tab.badge}
                </T>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Bulk SMS (website /sms): send SMS through the paired Android gateway phones, follow each send, manage the phones */
export default function SmsScreen() {
  const { can } = usePermissions();
  const canCreate = can("bulk-sms", "create");
  const canUpdate = can("bulk-sms", "update");
  const canDelete = can("bulk-sms", "delete");

  const [tab, setTab] = useState<Tab>("compose");
  const scrollRef = useRef<ScrollViewRef>(null);
  // Every tab opens at its top. The tabs stay pinned above a page that may be scrolled far down (the long Send SMS
  // form ends with the send button), so the next tab would otherwise open part-way down, past its newest rows.
  const switchTab = useCallback((next: Tab) => {
    setTab(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);
  const [historyPage, setHistoryPage] = useState(1);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  // The send just queued opens its recipients once; later visits to History only keep it outlined
  const [autoOpenId, setAutoOpenId] = useState<string | null>(null);
  const [addPhoneRequested, setAddPhoneRequested] = useState(false);
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Campaign history + today's stats: every 4 s while SMS are going out, otherwise every 20 s (as on the website)
  const [busy, setBusy] = useState(false);
  const campaigns = useFetch<CampaignListReply>(
    "/api/admin/sms/campaigns",
    { page: historyPage, limit: 10 },
    { onData: (reply) => setBusy(reply.data.stats.queued + reply.data.stats.sending > 0) }
  );
  const devicesFetch = useFetch<DeviceListReply>("/api/admin/sms/devices", undefined, { pollMs: 10000 });
  const { reload: reloadCampaigns } = campaigns;
  const { reload: reloadDevices } = devicesFetch;
  usePoll(reloadCampaigns, busy ? 4000 : 20000);
  const reloadCampaignsQuietly = useCallback(() => void reloadCampaigns(), [reloadCampaigns]);
  const reloadDevicesQuietly = useCallback(() => void reloadDevices(), [reloadDevices]);

  const stats = campaigns.data?.data.stats ?? null;
  const devices = devicesFetch.data?.data ?? null;
  const deviceList = devices ?? [];
  const online = deviceList.filter((d) => d.online).length;
  const waiting = stats ? stats.queued + stats.sending : 0;

  const onRefresh = useCallback(async () => {
    setRefreshTick((t) => t + 1);
    await Promise.all([campaigns.refresh(), devicesFetch.refresh()]);
  }, [campaigns, devicesFetch]);

  const onQueued = useCallback(
    (id: string) => {
      setHighlightId(id);
      setAutoOpenId(id);
      if (historyPage === 1) void reloadCampaigns();
      else setHistoryPage(1);
      switchTab("history");
    },
    [historyPage, reloadCampaigns, switchTab]
  );

  const openAddPhone = useCallback(() => {
    setAddPhoneRequested(canCreate);
    switchTab("phones");
  }, [canCreate, switchTab]);
  const onAddHandled = useCallback(() => setAddPhoneRequested(false), []);
  const onAutoOpened = useCallback(() => setAutoOpenId(null), []);

  const tiles: { label: string; value: string | null; sub: string; icon: IconName; gradient: "amber" | "emerald" | "rose" | "blue" }[] = [
    { label: "Waiting to send", value: stats ? formatNumber(waiting) : null, sub: stats?.sending ? `${stats.sending} sending now` : "in the queue", icon: "clock", gradient: "amber" },
    { label: "Sent today", value: stats ? formatNumber(stats.sentToday) : null, sub: "since midnight", icon: "check-circle", gradient: "emerald" },
    { label: "Failed today", value: stats ? formatNumber(stats.failedToday) : null, sub: "can be retried", icon: "x-circle", gradient: "rose" },
    { label: "Phones online", value: devices ? `${online} / ${deviceList.filter((d) => d.status !== "pending").length}` : null, sub: online ? "ready to send" : "no phone running", icon: "smartphone", gradient: "blue" },
  ];

  const tabs: { id: Tab; label: string; icon: IconName; badge?: string }[] = [
    { id: "compose", label: "Send SMS", icon: "send" },
    { id: "history", label: "History", icon: "clock", badge: waiting > 0 ? String(waiting) : undefined },
    { id: "phones", label: "Phones", icon: "smartphone", badge: devices && deviceList.length > 0 && online === 0 ? "!" : undefined },
    { id: "guide", label: "Guide", icon: "book-open" },
  ];

  return (
    <Screen header={<SmsTabs value={tab} onChange={switchTab} tabs={tabs} />} onRefresh={onRefresh} refreshing={campaigns.refreshing || devicesFetch.refreshing} scrollRef={scrollRef}>
      <T variant="small" color="muted">
        Send SMS to teachers or any number. Messages go out from your paired Android phone's SIM.
      </T>
      <ReadOnlyNotice module="bulk-sms" featureName="Bulk SMS" />

      <TileGrid>
        {tiles.map((tile) =>
          tile.value === null ? (
            <Skeleton key={tile.label} height={92} rounded={16} />
          ) : (
            <StatTile key={tile.label} label={tile.label} value={tile.value} sub={tile.sub} icon={tile.icon} gradient={tile.gradient} />
          )
        )}
      </TileGrid>

      {/* Send SMS stays mounted on the other tabs so a half-written message is kept, as on the website */}
      <View style={{ display: tab === "compose" ? "flex" : "none" }}>
        <ComposeTab devices={deviceList} canSend={canCreate} onQueued={onQueued} onAddPhone={openAddPhone} refreshTick={refreshTick} />
      </View>

      {tab === "history" ? (
        <HistoryTab
          key={highlightId ?? "history"}
          campaigns={campaigns.data?.data.campaigns ?? null}
          pagination={campaigns.data?.pagination ?? null}
          loading={campaigns.loading}
          error={campaigns.error}
          page={historyPage}
          onPage={setHistoryPage}
          onRetry={campaigns.retry}
          onReload={reloadCampaignsQuietly}
          highlightId={highlightId}
          autoOpenId={autoOpenId}
          onAutoOpened={onAutoOpened}
          canUpdate={canUpdate}
          onCompose={() => switchTab("compose")}
        />
      ) : null}

      {tab === "phones" ? (
        <PhonesTab
          devices={devices}
          error={devicesFetch.error}
          onRetry={devicesFetch.retry}
          onReload={reloadDevicesQuietly}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          startAdding={addPhoneRequested}
          onStartHandled={onAddHandled}
          issued={issued}
          onIssued={setIssued}
          onOpenGuide={() => switchTab("guide")}
        />
      ) : null}

      {tab === "guide" ? <GuideTab canAddPhone={canCreate} onAddPhone={openAddPhone} onCompose={() => switchTab("compose")} /> : null}
    </Screen>
  );
}
