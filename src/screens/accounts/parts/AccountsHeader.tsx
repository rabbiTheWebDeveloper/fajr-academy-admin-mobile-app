import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { errorMessage } from "@/api/client";
import { useNav } from "@/navigation/nav";
import { useAccounts } from "@/screens/accounts/AccountsContext";
import { useAccountsLock } from "@/screens/accounts/AccountsLock";
import type { Params } from "@/screens/accounts/api";
import { GROUP_LABELS, PERIOD_PRESETS, formatPeriod, todayBD, type Granularity, type Period } from "@/screens/accounts/lib/shared";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { ActionMenu, Button, Chip, DateField, FilterRow, Icon, Row, Sheet, T, toast, type IconName } from "@/ui";

/** Mirrors the website's AccountsHeader.tsx: the page switcher, the period, extra filters and the shared actions. */

export type AccountsRoute = "AccountsDashboard" | "AccountsCashBook" | "AccountsPaymentList" | "AccountsReports";

const PAGES: { route: AccountsRoute; label: string; icon: IconName; page: "dashboard" | "cashbook" | "reports" }[] = [
  { route: "AccountsDashboard", label: "Dashboard", icon: "grid", page: "dashboard" },
  { route: "AccountsCashBook", label: "Cash book", icon: "book-open", page: "cashbook" },
  { route: "AccountsPaymentList", label: "Payment list", icon: "list", page: "cashbook" },
  { route: "AccountsReports", label: "Reports", icon: "file-text", page: "reports" },
];

export function AccountsHeader({
  current,
  subtitle,
  exportParams,
  filters,
  hideExport,
}: {
  current: AccountsRoute;
  subtitle: string;
  /** Filters the cash book CSV export carries (direction, category, source, search) */
  exportParams?: Params;
  /** Extra filters shown under the period */
  filters?: React.ReactNode;
  /** Hide the cash book CSV export (for pages with their own exports). */
  hideExport?: boolean;
}) {
  const { c } = useTheme();
  const nav = useNav();
  const { period, setPeriod, can, openCategories, openSettings } = useAccounts();
  const lock = useAccountsLock();
  const [periodOpen, setPeriodOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await lock.download("/entries", { format: "csv", from: period.from, to: period.to, ...exportParams }, `cash-book_${period.from}_to_${period.to}.csv`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const pages = PAGES.filter((p) => can.pages[p.page]);

  return (
    <View style={{ gap: 10 }}>
      {pages.length > 1 ? (
        <FilterRow>
          {/* A fresh params object each time: the website's switcher loads a fresh page, so a Payment list already
              in the stack starts over without its old filters. Like the website's links it carries the period, so
              a page opened for the first time (the Accounts tab too) keeps it instead of starting on this month. */}
          {pages.map((p) => (
            <Chip key={p.route} label={p.label} icon={p.icon} selected={p.route === current} onPress={() => (p.route === current ? undefined : nav.go(p.route, { from: period.from, to: period.to }))} />
          ))}
        </FilterRow>
      ) : null}
      <T variant="small" color="muted">
        {subtitle}
      </T>
      <Row gap={8}>
        <Pressable
          onPress={() => setPeriodOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Period: ${formatPeriod(period)}. Tap to change`}
          style={{ flex: 1, height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}
        >
          <Icon name="calendar" size={16} color={c.primary} />
          <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
            {formatPeriod(period)}
          </T>
          <Icon name="chevron-down" size={16} color={c.textFaint} />
        </Pressable>
        <Pressable
          onPress={() => setMenuOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Accounts actions"
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, opacity: exporting ? 0.6 : 1 }}
        >
          <Icon name={exporting ? "loader" : "more-vertical"} size={18} color={c.textMuted} />
        </Pressable>
      </Row>
      {filters ? <FilterRow>{filters}</FilterRow> : null}

      <PeriodSheet visible={periodOpen} value={period} onClose={() => setPeriodOpen(false)} onChange={setPeriod} />
      <ActionMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Accounts"
        actions={[
          {
            key: "export",
            label: exporting ? "Exporting…" : "Export cash book (CSV)",
            description: "Every movement in this period, with the filters on this page",
            icon: "download",
            hidden: !!hideExport || !can.pages.cashbook,
            disabled: exporting,
            onPress: () => void exportCsv(),
          },
          { key: "categories", label: "Payment categories", icon: "tag", onPress: openCategories },
          { key: "settings", label: "Cash book settings", description: "The day the books start", icon: "settings", onPress: openSettings },
          { key: "pin", label: "Accounts PIN", description: "Super admin", icon: "key", hidden: !lock.canManage, onPress: lock.openPinSettings },
          { key: "lock", label: "Lock Accounts now", icon: "lock", hidden: !lock.enabled, onPress: lock.lockNow },
        ]}
      />
    </View>
  );
}

/** A date field that shares a wrapping row: it moves to its own full-width line when the row is too narrow */
const DATE_HALF = { flexGrow: 1, flexBasis: 200 } as const;

/** Period filter: quick presets plus a custom range (the website's DateRangePicker). */
function PeriodSheet({ visible, value, onClose, onChange }: { visible: boolean; value: Period; onClose: () => void; onChange: (period: Period) => void }) {
  const today = todayBD();
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const active = PERIOD_PRESETS.find((p) => {
    const r = p.range(today);
    return r.from === value.from && r.to === value.to;
  });

  // Start from the period in force each time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setFrom(value.from);
    setTo(value.to);
  }, [visible, value.from, value.to]);

  const choose = (period: Period) => {
    onChange(period);
    onClose();
  };

  const ready = !!from && !!to && from <= to;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Period"
      subtitle={formatPeriod(value)}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} />
          <Button title="Apply" style={{ flex: 1 }} block disabled={!ready} onPress={() => choose({ from, to })} />
        </Row>
      }
    >
      <T variant="label" color="faint">
        Quick picks
      </T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {PERIOD_PRESETS.map((p) => (
          <Chip key={p.id} label={p.label} selected={active?.id === p.id} onPress={() => choose(p.range(today))} />
        ))}
      </View>
      <T variant="label" color="faint" style={{ marginTop: 6 }}>
        Custom range
      </T>
      {/* Side by side only when each half fits the whole date ("Thu, 5 Nov 2026"); stacked on a phone */}
      <Row align="flex-start" gap={10} wrap>
        <DateField
          label="First day"
          value={from}
          onChange={(day) => {
            setFrom(day);
            if (to && day > to) setTo(day);
          }}
          containerStyle={DATE_HALF}
        />
        <DateField label="Last day" value={to} onChange={setTo} min={from || undefined} containerStyle={DATE_HALF} />
      </Row>
      <T variant="caption" color="faint">
        {ready ? formatPeriod({ from, to }) : "Pick the first and last day"}
      </T>
    </Sheet>
  );
}

/** Day / Week / Month switch. Groupings too fine for the period are disabled (the website's GroupToggle). */
export function GroupToggle({ value, allowed, onChange }: { value: Granularity; allowed: Granularity[]; onChange: (g: Granularity) => void }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Group by" style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 3, gap: 3 }}>
      {(["day", "week", "month"] as const).map((g) => {
        const disabled = !allowed.includes(g);
        const active = value === g;
        return (
          <Pressable
            key={g}
            onPress={() => (disabled ? toast.info("Pick a shorter period to group this finely") : onChange(g))}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled }}
            style={{ height: 34, minWidth: 58, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, backgroundColor: active ? c.surface : "transparent", opacity: disabled ? 0.4 : 1 }}
          >
            <T variant="smallStrong" color={active ? "primary" : "muted"}>
              {GROUP_LABELS[g]}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
