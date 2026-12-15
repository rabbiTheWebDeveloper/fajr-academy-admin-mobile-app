import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { useFetch } from "@/lib/hooks";
import type { Period } from "@/screens/dashboard/parts/shared";
import { replyError } from "@/screens/dashboard/parts/shared";
import type { DashboardChartData, DashboardKpis, RevenuePoint, StatsReply, StudentPoint } from "@/screens/dashboard/parts/types";

/** The two daily series of one month */
interface MonthSeries {
  students: StudentPoint[];
  revenue: RevenuePoint[];
}

interface MonthState {
  status: "loading" | "ready" | "error";
  series?: MonthSeries;
  error?: string;
}

export interface DashboardStats {
  kpis: DashboardKpis | null;
  chartData: DashboardChartData | null;
  /** First load of the main request */
  loading: boolean;
  error: string;
  retry: () => void;
  reload: () => Promise<void>;
  /** Loads a month's daily series unless it is already on hand ("2026-9") */
  ensureMonth: (monthKey: string) => void;
  monthState: (monthKey: string) => MonthState;
  retryMonth: (monthKey: string) => void;
  /** The month the main request's monthly series belong to, "" until it has answered */
  serverMonthKey: string;
}

/**
 * The headline numbers and chart series of the dashboard.
 *
 * One request (`type=all`) brings the KPIs, the last 7 days and the current month's daily series. Another
 * month's series is fetched (`type=chart&month=&year=`) the first time a chart asks for it and then kept,
 * exactly as the website's page caches them.
 */
export function useDashboardStats(): DashboardStats {
  const main = useFetch<StatsReply>("/api/dashboard/stats", { type: "all" });
  const ok = main.data?.success ? main.data : null;
  const chartData = ok?.chartData ?? null;
  const kpis = ok?.kpis ?? null;
  // Keyed by what the server says it sent, so the series can never sit under the wrong month's name
  const serverMonthKey = chartData?.year && chartData?.month ? `${chartData.year}-${chartData.month}` : "";

  const [extra, setExtra] = useState<Record<string, MonthState>>({});
  const extraRef = useRef(extra);
  extraRef.current = extra;
  const serverKeyRef = useRef(serverMonthKey);
  serverKeyRef.current = serverMonthKey;
  const inFlight = useRef(new Set<string>());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const loadMonth = useCallback(async (monthKey: string, quiet: boolean) => {
    if (inFlight.current.has(monthKey)) return;
    const [year, month] = monthKey.split("-").map(Number);
    if (!year || !month) return;
    inFlight.current.add(monthKey);
    if (!quiet) setExtra((prev) => ({ ...prev, [monthKey]: { status: "loading" } }));
    try {
      const reply = await api.get<StatsReply>("/api/dashboard/stats", { type: "chart", month, year });
      if (!reply.success || !reply.chartData) throw new Error(reply.message || "Could not load this month's chart.");
      const series: MonthSeries = { students: reply.chartData.monthlyStudentData ?? [], revenue: reply.chartData.monthlyDailyData ?? [] };
      if (alive.current) setExtra((prev) => ({ ...prev, [monthKey]: { status: "ready", series } }));
    } catch (e) {
      // A quiet refresh that fails keeps the series already on screen
      const keep = quiet && extraRef.current[monthKey]?.status === "ready";
      if (alive.current && !keep) setExtra((prev) => ({ ...prev, [monthKey]: { status: "error", error: errorMessage(e) } }));
    } finally {
      inFlight.current.delete(monthKey);
    }
  }, []);

  const ensureMonth = useCallback(
    (monthKey: string) => {
      if (serverKeyRef.current === monthKey || extraRef.current[monthKey]) return;
      void loadMonth(monthKey, false);
    },
    [loadMonth]
  );

  const retryMonth = useCallback((monthKey: string) => void loadMonth(monthKey, false), [loadMonth]);

  const monthState = useCallback(
    (monthKey: string): MonthState => {
      if (chartData && serverMonthKey === monthKey) {
        return { status: "ready", series: { students: chartData.monthlyStudentData ?? [], revenue: chartData.monthlyDailyData ?? [] } };
      }
      return extra[monthKey] ?? { status: "loading" };
    },
    [chartData, serverMonthKey, extra]
  );

  const reloadMain = main.reload;
  const reload = useCallback(async () => {
    await Promise.all([reloadMain(), ...Object.keys(extraRef.current).map((monthKey) => loadMonth(monthKey, true))]);
  }, [reloadMain, loadMonth]);

  const error = replyError(main.data, main.error, "Could not load the dashboard numbers.");

  return useMemo(
    () => ({ kpis, chartData, loading: main.loading, error, retry: main.retry, reload, ensureMonth, monthState, retryMonth, serverMonthKey }),
    [kpis, chartData, main.loading, error, main.retry, reload, ensureMonth, monthState, retryMonth, serverMonthKey]
  );
}

export interface PeriodSeries {
  loading: boolean;
  error: string;
  retry: () => void;
  students: StudentPoint[];
  revenue: RevenuePoint[];
}

/**
 * The series a chart should draw for its Weekly / Monthly switch and month filter.
 * Weekly is the last 7 days; monthly is every day of the chosen month (fetched on first use).
 */
export function usePeriodSeries(stats: DashboardStats, period: Period, monthKey: string): PeriodSeries {
  const { ensureMonth, loading, serverMonthKey } = stats;

  // Wait for the main request first: it usually already carries the current month
  useEffect(() => {
    if (period === "monthly" && !loading) ensureMonth(monthKey);
  }, [period, monthKey, loading, serverMonthKey, ensureMonth]);

  return useMemo(() => {
    if (period === "weekly") {
      return {
        loading: stats.loading,
        error: stats.chartData ? "" : stats.error,
        retry: stats.retry,
        students: stats.chartData?.weeklyStudentData ?? [],
        revenue: stats.chartData?.weeklyData ?? [],
      };
    }
    const state = stats.monthState(monthKey);
    return {
      loading: state.status === "loading",
      error: state.status === "error" ? state.error || "Could not load this month's chart." : "",
      retry: () => stats.retryMonth(monthKey),
      students: state.series?.students ?? [],
      revenue: state.series?.revenue ?? [],
    };
  }, [stats, period, monthKey]);
}
