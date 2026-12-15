import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { tapFeedback } from "@/lib/device";
import { academyDateKey, academyMonthKey, formatMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { useOnPullRefresh } from "@/screens/dashboard/parts/refresh";
import { SalesTargetForm } from "@/screens/dashboard/parts/SalesTargetForm";
import { SectionCard } from "@/screens/dashboard/parts/SectionCard";
import { calculatePercentage, money, replyError, targetTone } from "@/screens/dashboard/parts/shared";
import type { SalesTargetData, SalesTargetReply, SalesUserBreakdown } from "@/screens/dashboard/parts/types";
import { Badge, Button, ErrorState, Icon, ProgressBar, ProgressRing, Row, Select, SkeletonCard, T, type IconName } from "@/ui";

/** "05-11-2026", the way the website writes the custom range (read in academy time) */
function dayMonthYear(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const [y, m, day] = academyDateKey(d).split("-");
  return `${day}-${m}-${y}`;
}

interface TargetCardProps {
  icon: IconName;
  title: string;
  subtitle: string;
  achieved: number;
  admission: number;
  monthly: number;
  target: number;
  count: number;
  countText: string;
}

/** One of the three quotas: today, the 15-day / custom window, and the month */
function TargetCard({ icon, title, subtitle, achieved, admission, monthly, target, count, countText }: TargetCardProps) {
  const { c } = useTheme();
  // The website divides by the target, or by 1 when no target is set
  const pct = calculatePercentage(achieved, target || 1);
  const tone = toneColors(c, targetTone(pct));
  const done = pct >= 100;

  return (
    <View style={{ gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
      <Row justify="space-between" align="flex-start">
        <Row gap={8} style={{ flex: 1 }}>
          <Icon name={icon} size={16} color={c.primary} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{title}</T>
            <T variant="caption" color="faint">
              {subtitle}
            </T>
          </View>
        </Row>
        <Badge label={`${pct}%`} tone={targetTone(pct)} />
      </Row>

      <Row gap={14} align="center">
        <ProgressRing percent={pct} size={96} strokeWidth={9} color={tone.solid}>
          <View style={{ alignItems: "center" }}>
            <T variant="h2">{`${Math.round(pct)}%`}</T>
            <T variant="caption" color="faint" style={{ fontSize: 9.5, textTransform: "uppercase" }}>
              {done ? "Goal Met" : "Achieved"}
            </T>
          </View>
        </ProgressRing>
        <View style={{ flex: 1, gap: 8 }}>
          <View>
            <T variant="caption" color="muted">
              Achievement
            </T>
            <T variant="title" numberOfLines={1} adjustsFontSizeToFit>
              {money(achieved)}
            </T>
          </View>
          <View>
            <T variant="caption" color="muted">
              Target quota
            </T>
            <T variant="smallStrong" color="muted">
              {money(target)}
            </T>
          </View>
        </View>
      </Row>

      <Row gap={8}>
        <View style={{ flex: 1, padding: 8, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}>
          <T variant="caption" color="faint">
            Admission Fee
          </T>
          <T variant="smallStrong" color="success">
            {money(admission)}
          </T>
        </View>
        <View style={{ flex: 1, padding: 8, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}>
          <T variant="caption" color="faint">
            Monthly Fee
          </T>
          <T variant="smallStrong" color="primary">
            {money(monthly)}
          </T>
        </View>
      </Row>

      <Row justify="space-between" gap={8} style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border }}>
        <Row gap={4} style={{ flex: 1 }}>
          <Icon name="users" size={12} color={c.textMuted} />
          <T variant="caption" color="muted" numberOfLines={2} style={{ flex: 1 }}>
            {count} {countText}
          </T>
        </Row>
        <T variant="caption" weight="700" color={done ? "success" : "warning"}>
          {done ? "✓ Quota Completed" : `${money(Math.max(0, target - achieved))} left`}
        </T>
      </Row>
    </View>
  );
}

const RepRow = React.memo(function RepRow({ rep, onSelect }: { rep: SalesUserBreakdown; onSelect: (id: string) => void }) {
  const { c } = useTheme();
  const tone = targetTone(rep.percentage);
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onSelect(rep._id);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${rep.fullName}: ${rep.percentage}% of target. Show this rep's targets`}
      android_ripple={{ color: c.border }}
      style={{ padding: 12, gap: 8, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}
    >
      <Row justify="space-between" gap={8}>
        <View style={{ flex: 1 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {rep.fullName}
          </T>
          <T variant="caption" color="faint" numberOfLines={1}>
            {rep.designation || "New Sales"}
          </T>
        </View>
        <Badge label={`${rep.percentage}%`} tone={tone} />
      </Row>
      <ProgressBar value={Math.min(rep.percentage, 100)} tone={tone} height={6} />
      <Row justify="space-between">
        <T variant="caption" color="muted">
          Adm <T variant="caption" color="success" weight="700">{money(rep.admissionFee)}</T>
        </T>
        <T variant="caption" color="muted">
          Mo <T variant="caption" color="primary" weight="700">{money(rep.monthlyFee)}</T>
        </T>
        <Row gap={3}>
          <Icon name="users" size={11} color={c.textMuted} />
          <T variant="caption" color="muted">
            {rep.studentCount || 0}
          </T>
        </Row>
      </Row>
      <Row justify="space-between">
        <T variant="smallStrong">{money(rep.achievement)}</T>
        <T variant="caption" color="faint">
          Target: {money(rep.target)}
        </T>
      </Row>
    </Pressable>
  );
});

/** The website's "Sales Target & Revenue Quotas": daily, 15-day / custom and monthly goals against new admissions' fees */
export function SalesTargetSection() {
  const [selectedUser, setSelectedUser] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<SalesTargetReply>("/api/admin/sales-target", { userId: selectedUser });
  useOnPullRefresh(reload);

  const ok = data?.success ? data : null;
  // The reply names whose targets it holds ("all" for the team), so the cards never show one rep under another's name
  const target: SalesTargetData | null = ok?.salesTarget && (ok.salesTarget.userId || "all") === selectedUser ? ok.salesTarget : null;
  const salesUsers = useMemo(() => ok?.salesUsers ?? [], [ok]);
  const breakdown = ok?.userBreakdown ?? [];
  const failed = replyError(data, error, "Could not load the sales targets.");

  const userOptions = useMemo(
    () => [{ value: "all", label: "All New Sales Team (Overall)" }, ...salesUsers.map((u) => ({ value: u._id, label: u.fullName, description: u.designation || "New Sales" }))],
    [salesUsers]
  );

  const amounts = target?.amounts ?? {};
  const counts = target?.counts ?? {};
  const customTarget = target ? target.custom || target.fifteenDays || 0 : 0;
  const range = target?.from_date && target?.to_date ? `(${dayMonthYear(target.from_date)} — ${dayMonthYear(target.to_date)})` : "Mid-month milestone period";

  return (
    <SectionCard
      icon="target"
      tone="violet"
      title="Sales Target & Revenue Quotas"
      badge="BDT (৳) Real-Time"
      subtitle="Live tracking for Daily, 15-Day / Custom, and Monthly sales quotas across admissions & student fees."
      onRefresh={() => void refresh()}
      refreshing={refreshing || loading}
    >
      <Select value={selectedUser} options={userOptions} onChange={setSelectedUser} icon="users" title="Sales team member" />
      {ok?.canEdit ? <Button title="Update Sales Target" icon="edit-3" block onPress={() => setFormOpen(true)} disabled={!target} /> : null}

      {!target ? (
        failed && !loading ? (
          <ErrorState compact message={failed} onRetry={retry} />
        ) : (
          <View style={{ gap: 12 }}>
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
          </View>
        )
      ) : (
        <>
          <TargetCard
            icon="clock"
            title="Today (Daily)"
            subtitle="24-hour revenue objective"
            achieved={amounts.daily_total ?? 0}
            admission={amounts.daily_admission ?? 0}
            monthly={amounts.daily_monthly ?? 0}
            target={target.daily ?? 0}
            count={counts.daily_sales_count ?? 0}
            countText="student(s) created today"
          />
          <TargetCard
            icon="calendar"
            title="15 Days / Custom Range"
            subtitle={range}
            achieved={amounts.custom_total ?? 0}
            admission={amounts.custom_admission ?? 0}
            monthly={amounts.custom_monthly ?? 0}
            target={customTarget}
            count={counts.custom_sales_count ?? 0}
            countText="student(s) created in window"
          />
          <TargetCard
            icon="trending-up"
            title="Monthly Target"
            subtitle={formatMonthKey(target.month || academyMonthKey())}
            achieved={amounts.monthly_total ?? 0}
            admission={amounts.monthly_admission ?? 0}
            monthly={amounts.monthly_monthly ?? 0}
            target={target.monthly ?? 0}
            count={counts.monthly_sales_count ?? 0}
            countText="student(s) created this month"
          />
        </>
      )}

      {/* The team breakdown, only on the overall view (as on the website); tapping a rep shows their targets */}
      {selectedUser === "all" && target && breakdown.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Row justify="space-between">
            <Row gap={6} style={{ flex: 1 }}>
              <Icon name="award" size={15} />
              <T variant="bodyStrong" style={{ flex: 1 }}>
                New Sales Reps: Target & Achievement
              </T>
            </Row>
            <T variant="caption" color="faint">
              {breakdown.length} rep(s)
            </T>
          </Row>
          {breakdown.map((rep) => (
            <RepRow key={rep._id} rep={rep} onSelect={setSelectedUser} />
          ))}
        </View>
      ) : null}

      {target ? <SalesTargetForm visible={formOpen} onClose={() => setFormOpen(false)} salesTarget={target} salesUsers={salesUsers} onSaved={() => void reload()} /> : null}
    </SectionCard>
  );
}
