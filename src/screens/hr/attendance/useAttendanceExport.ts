// The app's version of the website's use-attendance-export.ts: the PDF of the month on screen. It asks the report
// endpoint for all of it (not the page being shown), builds the same report as HTML and hands the PDF to the share sheet.
import { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { shareHtmlAsPdf } from "@/lib/files";
import type { AttendanceRow, CountingRules, EmployeeAttendanceRow, ReportView } from "@/screens/hr/lib/attendance-config";
import { describeFilters, reportFileName, reportParams, type ReportFilters } from "@/screens/hr/lib/attendance-report";
import { buildAttendanceReportHtml, type AttendancePdfInput } from "@/screens/hr/lib/attendance-report-html";

interface ReportBody {
  success: boolean;
  message?: string;
  month: string;
  total: number;
  truncated: boolean;
  items: AttendanceRow[] | EmployeeAttendanceRow[];
  /** How the days were counted: only the by-employee report has it, and its PDF explains itself with it */
  rules?: CountingRules;
}

const FAILED = "Could not prepare the PDF.";

/** The buttons stay disabled while `busy`. */
export function useAttendanceExport() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Set when the report is saved but could not hold everything */
  const [notice, setNotice] = useState("");

  async function run(view: ReportView, month: string, filters: ReportFilters) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      let body: ReportBody;
      try {
        body = await api.get<ReportBody>("/api/hr/attendance/report", reportParams(view, month, filters), { timeoutMs: 60_000 });
      } catch (cause) {
        throw new Error(errorMessage(cause, FAILED));
      }
      if (!body.success) throw new Error(body.message || FAILED);
      // The by-employee PDF explains how days are counted, so it cannot be made without the rules
      if (view === "employees" && !body.rules) throw new Error(FAILED);

      const common = { month: body.month, total: body.total, truncated: body.truncated, filters: describeFilters(view, filters), generatedAt: new Date() };
      const input: AttendancePdfInput =
        view === "daily"
          ? { ...common, view, items: body.items as AttendanceRow[] }
          : { ...common, view, items: body.items as EmployeeAttendanceRow[], rules: body.rules as CountingRules };
      try {
        await shareHtmlAsPdf(buildAttendanceReportHtml(input), reportFileName(view, body.month), { landscape: view === "employees" });
      } catch {
        throw new Error("The PDF could not be created. Try again, or narrow the filters.");
      }
      if (body.truncated) {
        setNotice(`The PDF holds the first ${body.items.length} of ${body.total} ${view === "daily" ? "records" : "employees"}. Narrow the filters (a role, a person or one day) to get the rest.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : FAILED);
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, notice, run };
}
