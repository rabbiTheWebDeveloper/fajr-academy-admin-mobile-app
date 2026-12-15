import React, { useState } from "react";
import { View } from "react-native";

import { academyMonthKey, formatDate, formatMoney, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { AfterSalesSection } from "@/screens/dashboard/parts/AfterSalesSection";
import { SalesTargetSection } from "@/screens/dashboard/parts/SalesTargetSection";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, HorizontalBars, Icon, KeyValue, MonthPicker, Row, Screen, SectionHeader, SkeletonList, SkeletonTiles, T, Tabs, Col, type ChartDatum } from "@/ui";
import { useTheme } from "@/theme/ThemeContext";

interface Overview {
  success: boolean;
  period: { month: number; year: number; label: string };
  kpis: {
    totalLeads: number;
    enrolledLeadsCount: number;
    conversionRate: number;
    newAdmissionsCount: number;
    totalAdmissionFees: number;
    newMonthlyFeeValue: number;
    totalRevenue: number;
    totalPaymentsCount: number;
    activeStudentsCount: number;
    expectedMrr: number;
    scheduledFollowUps: number;
    overdueFollowUps: number;
  };
  pipeline: { status: string; count: number }[];
  sources: { source: string; count: number }[];
  teamLeaderboard: { userId: string; fullName: string; role: string; avatar?: string; leadsCount: number; enrolledLeads: number; newStudents: number; revenueCollected: number; conversionRate: number }[];
  recentAdmissions: { _id: string; fullName: string; studentId: string; courseTitle: string; monthlyFee: number; crmName?: string; createdAt?: string }[];
  upcomingFollowUps: { _id: string; channel: string; category: string; summary: string; nextFollowUpDate?: string | null; student?: { fullName?: string; studentId?: string } | null; createdBy?: { fullName?: string } | null }[];
}

type SalesTab = "overview" | "targets" | "collection";

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone: "primary" | "success" | "warning" | "danger" }) {
  const { c } = useTheme();
  const color = tone === "primary" ? c.primary : tone === "success" ? c.success : tone === "warning" ? c.warning : c.danger;
  return (
    <Card padding={12} style={{ flexBasis: "47%", flexGrow: 1 }}>
      <T variant="caption" color="muted">
        {label.toUpperCase()}
      </T>
      <T variant="title" style={{ color, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
      {hint ? (
        <T variant="small" color="muted" numberOfLines={1}>
          {hint}
        </T>
      ) : null}
    </Card>
  );
}

/** The website's Sales & CRM Hub (/sales): pipeline, team performance, follow-ups, sales targets and after-sales collection */
export default function SalesScreen() {
  const nav = useNav();
  const [tab, setTab] = useState<SalesTab>("overview");
  const [monthKey, setMonthKey] = useState(() => academyMonthKey());
  const [year, month] = monthKey.split("-").map(Number);
  const overviewOn = tab === "overview";
  const { data, loading, error, refresh, retry } = useFetch<Overview>(overviewOn ? "/api/admin/sales-overview" : null, { month, year });

  const header = (
    <Tabs<SalesTab>
      value={tab}
      onChange={setTab}
      options={[
        { value: "overview", label: "Overview", icon: "trending-up" },
        { value: "targets", label: "Sales Targets", icon: "target" },
        { value: "collection", label: "After-Sales Collection", icon: "dollar-sign" },
      ]}
    />
  );

  if (tab === "targets") {
    return (
      <Screen header={header}>
        <SalesTargetSection />
      </Screen>
    );
  }
  if (tab === "collection") {
    return (
      <Screen header={header}>
        <AfterSalesSection />
      </Screen>
    );
  }

  if (loading && !data) {
    return (
      <Screen header={header}>
        <SkeletonTiles count={4} />
        <SkeletonList />
      </Screen>
    );
  }
  if ((error && !data) || (data && !data.success)) {
    return (
      <Screen header={header}>
        <ErrorState message={error || "Could not load the sales overview."} onRetry={retry} />
      </Screen>
    );
  }

  const k = data?.kpis;
  const toBars = (rows: { label: string; value: number }[]): ChartDatum[] => rows.map((r) => ({ label: titleCase(r.label), value: r.value }));
  const pipeline = toBars((data?.pipeline ?? []).map((p) => ({ label: p.status, value: p.count })));
  const sources = toBars((data?.sources ?? []).map((s) => ({ label: s.source, value: s.count })));

  return (
    <Screen header={header} onRefresh={refresh}>
      <Col gap={14}>
        <MonthPicker value={monthKey} onChange={setMonthKey} />
        <Row gap={8} wrap>
          <Button title="Leads" icon="target" variant="secondary" size="sm" onPress={() => nav.go("Leads")} />
          <Button title="After Sales Report" icon="pie-chart" variant="secondary" size="sm" onPress={() => nav.go("AfterSalesReport")} />
          <Button title="Students" icon="users" size="sm" onPress={() => nav.go("Students")} />
        </Row>

        <Row gap={10} wrap align="stretch">
          <Kpi label="Total Leads" value={String(k?.totalLeads ?? 0)} hint={`Conversion ${k?.conversionRate ?? 0}%`} tone="primary" />
          <Kpi label="New Admissions" value={String(k?.newAdmissionsCount ?? 0)} hint={`Fees ${formatMoney(k?.totalAdmissionFees)}`} tone="success" />
          <Kpi label="Collected Revenue" value={formatMoney(k?.totalRevenue)} hint={`${k?.totalPaymentsCount ?? 0} payments`} tone="primary" />
          <Kpi label="Active MRR" value={formatMoney(k?.expectedMrr)} hint={`${k?.activeStudentsCount ?? 0} active students`} tone="success" />
          <Kpi label="Follow-Ups Due" value={String(k?.scheduledFollowUps ?? 0)} hint={`${k?.overdueFollowUps ?? 0} overdue`} tone={(k?.overdueFollowUps ?? 0) > 0 ? "danger" : "warning"} />
        </Row>

        <Card>
          <SectionHeader title="Lead Pipeline Funnel" icon="filter" />
          {pipeline.length ? <HorizontalBars data={pipeline} /> : <EmptyState compact icon="filter" title="No leads recorded in this period." />}
        </Card>
        <Card>
          <SectionHeader title="Lead Sources" icon="share-2" />
          {sources.length ? <HorizontalBars data={sources} /> : <EmptyState compact icon="share-2" title="No lead source data for this period." />}
        </Card>

        <Card>
          <SectionHeader title="Sales & CRM Team" subtitle={`${data?.teamLeaderboard.length ?? 0} executives`} icon="award" />
          {(data?.teamLeaderboard ?? []).length === 0 ? (
            <EmptyState compact icon="users" title="No sales executive activity for this period." />
          ) : (
            data!.teamLeaderboard.map((e, i) => (
              <Row key={e.userId} gap={10} style={{ paddingVertical: 8 }}>
                <T variant="bodyStrong" color="faint" style={{ width: 20 }}>
                  {i + 1}
                </T>
                <Avatar uri={e.avatar} name={e.fullName} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {e.fullName}
                  </T>
                  <T variant="small" color="muted" numberOfLines={1}>
                    {titleCase(e.role)} · {e.leadsCount} leads · {e.newStudents} new · {e.conversionRate}%
                  </T>
                </View>
                <T variant="bodyStrong">{formatMoney(e.revenueCollected)}</T>
              </Row>
            ))
          )}
        </Card>

        <Card>
          <SectionHeader title="Scheduled & Overdue Follow-Ups" icon="message-square" />
          {(data?.upcomingFollowUps ?? []).length === 0 ? (
            <EmptyState compact icon="check-circle" title="No pending scheduled follow-ups." />
          ) : (
            data!.upcomingFollowUps.map((f) => {
              const overdue = !!f.nextFollowUpDate && new Date(f.nextFollowUpDate).getTime() < Date.now();
              return (
                <View key={f._id} style={{ paddingVertical: 8, gap: 2 }}>
                  <Row gap={8} justify="space-between">
                    <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                      {f.student?.fullName || "Student"} {f.student?.studentId ? `· ${f.student.studentId}` : ""}
                    </T>
                    {f.nextFollowUpDate ? <Badge label={formatDate(f.nextFollowUpDate)} tone={overdue ? "danger" : "warning"} icon="clock" /> : null}
                  </Row>
                  <T color="muted" numberOfLines={2}>
                    {f.summary}
                  </T>
                  <T variant="caption" color="faint">
                    {titleCase(f.channel)} · {titleCase(f.category)}
                    {f.createdBy?.fullName ? ` · by ${f.createdBy.fullName}` : ""}
                  </T>
                </View>
              );
            })
          )}
        </Card>

        <Card>
          <SectionHeader title="Recent New Admissions" icon="user-plus" />
          {(data?.recentAdmissions ?? []).length === 0 ? (
            <EmptyState compact icon="user-plus" title="No new admissions in this period." />
          ) : (
            data!.recentAdmissions.map((s) => (
              <Row key={s._id} gap={10} style={{ paddingVertical: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {s.fullName}
                  </T>
                  <T variant="small" color="muted" numberOfLines={1}>
                    {s.courseTitle}
                    {s.crmName ? ` · CRM: ${s.crmName}` : ""}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <T variant="bodyStrong" color="success">
                    {formatMoney(s.monthlyFee)}/mo
                  </T>
                  <T variant="caption" color="faint">
                    {formatDate(s.createdAt)}
                  </T>
                </View>
              </Row>
            ))
          )}
        </Card>
      </Col>
    </Screen>
  );
}
