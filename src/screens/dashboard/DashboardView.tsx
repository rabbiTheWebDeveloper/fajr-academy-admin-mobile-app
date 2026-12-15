import React, { useCallback, useMemo, useState } from "react";

import { AfterSalesSection } from "@/screens/dashboard/parts/AfterSalesSection";
import { AttendanceCard } from "@/screens/dashboard/parts/AttendanceCard";
import { RegistrationsCard, RevenueCard, TeacherActivityCard } from "@/screens/dashboard/parts/ChartCards";
import { CrmReportSection } from "@/screens/dashboard/parts/CrmReportSection";
import { HubHeader, KpiTiles, QuickLaunchpad } from "@/screens/dashboard/parts/HubTop";
import { RefreshProvider, useRefreshRegistry } from "@/screens/dashboard/parts/refresh";
import { SalesTargetSection } from "@/screens/dashboard/parts/SalesTargetSection";
import { recentMonths } from "@/screens/dashboard/parts/shared";
import { TaskOverviewSection } from "@/screens/dashboard/parts/TaskOverviewSection";
import { useDashboardStats } from "@/screens/dashboard/parts/useDashboardStats";
import { Screen } from "@/ui";

/**
 * The main dashboard: the website's "/" page (src/app/(dashboard)/admin/page.tsx), in the same order:
 * heading, own attendance, headline numbers, shortcuts, the student / revenue / class charts, sales targets,
 * the CRM report, after-sales fee collection and the task overview. Every block loads on its own and shows
 * its own loading, empty and error states; pulling the page down reloads all of them.
 */
export default function DashboardView() {
  const stats = useDashboardStats();
  const { register, refreshAll } = useRefreshRegistry();
  const [refreshing, setRefreshing] = useState(false);
  // The last three months for the chart filters, in academy time
  const months = useMemo(() => recentMonths(3), []);

  const statsReload = stats.reload;
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([statsReload(), refreshAll()]);
    setRefreshing(false);
  }, [statsReload, refreshAll]);

  return (
    <RefreshProvider value={register}>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <HubHeader onRefresh={() => void refresh()} refreshing={refreshing} />
        <AttendanceCard />
        <KpiTiles stats={stats} />
        <QuickLaunchpad />
        <RegistrationsCard stats={stats} months={months} />
        <RevenueCard stats={stats} months={months} />
        <TeacherActivityCard stats={stats} />
        <SalesTargetSection />
        <CrmReportSection />
        <AfterSalesSection />
        <TaskOverviewSection />
      </Screen>
    </RefreshProvider>
  );
}
