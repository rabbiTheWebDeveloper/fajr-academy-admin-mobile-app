import { api } from "@/api/client";
import { shareHtmlAsPdf } from "@/lib/files";
import { escapeHtml, formatDateTime, formatMonthKey } from "@/lib/format";
import { RATING_CRITERIA, rangeLabel, scoreWord, type FeedbackComment, type MonthRange, type TeacherFeedbackReport } from "@/screens/crm-extras/feedback/student-feedback";

/**
 * One teacher's feedback summary as an A4 PDF: the website's src/lib/feedback-report-pdf.ts with the same sections in
 * the same order. Student names are left out, so the report can be shared with the teacher.
 */

const NAVY = "#0b1a45";
const MUTED = "#64748b";
const EMERALD = "#047857";
const AMBER = "#b45309";
const ROSE = "#be123c";

const fmt = (value: number | null | undefined) => (typeof value === "number" ? value.toFixed(2) : "—");
const scoreInk = (value: number | null) => (value === null ? MUTED : value >= 4 ? EMERALD : value >= 3 ? AMBER : ROSE);
const rateInk = (value: number | null) => (value === null ? MUTED : value >= 80 ? EMERALD : value >= 60 ? AMBER : ROSE);

const section = (title: string, note: string, body: string) => `<h2>${escapeHtml(title)}${note ? ` <small>${escapeHtml(note)}</small>` : ""}</h2>${body}`;

const bars = (rows: { label: string; share: number; value: string; color?: string; bold?: boolean }[]) =>
  `<table class="bars">${rows
    .map(
      (row) =>
        `<tr><td class="name"${row.bold ? ' style="font-weight:700"' : ""}>${escapeHtml(row.label)}</td><td><div class="track"><div style="width:${Math.round(Math.min(1, row.share) * 1000) / 10}%;background:${row.color ?? "#2563eb"}"></div></div></td><td class="value" style="color:${row.color ?? "#0f172a"}">${escapeHtml(row.value)}</td></tr>`
    )
    .join("")}</table>`;

const table = (head: string[], rows: string[][]) =>
  `<table class="grid"><thead><tr>${head.map((h, i) => `<th${i ? ' class="right"' : ""}>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell, i) => `<td${i ? ' class="right"' : ""}>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

function comments(title: string, list: FeedbackComment[], color = "#0f172a"): string {
  if (!list.length) return "";
  const rows = list.map((c) => `<tr><td class="faint">${escapeHtml(formatMonthKey(c.period))}</td><td class="faint">${escapeHtml(c.course || "—")}</td><td class="answer" style="color:${color}">${escapeHtml(c.text)}</td></tr>`).join("");
  return section(title, `${list.length} answer${list.length === 1 ? "" : "s"}, newest first`, `<table class="grid"><thead><tr><th style="width:15%">Month</th><th style="width:23%">Course</th><th>What the student wrote</th></tr></thead><tbody>${rows}</tbody></table>`);
}

export function feedbackReportFileName(report: TeacherFeedbackReport): string {
  const name = report.teacher.fullName.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-") || "teacher";
  const { from, to } = report.range;
  return `Feedback-Summary_${name}_${from || to ? `${from ?? "start"}_to_${to ?? "now"}` : "all-time"}.pdf`;
}

export function feedbackReportHtml(report: TeacherFeedbackReport): string {
  const { teacher, analytics } = report;
  const { summary, distribution } = analytics;
  const period = rangeLabel(report.range);
  const overall = summary.averages.rating;
  const most = Math.max(1, ...distribution);

  const tile = (label: string, value: string, color: string, note = "") => `<div class="tile"><span>${label}</span><b style="color:${color}">${escapeHtml(value)}</b><i>${escapeHtml(note)}</i></div>`;
  const tiles = [
    tile("EVALUATIONS", String(summary.count), NAVY, `${summary.students} students`),
    tile("OVERALL RATING", summary.count ? `${fmt(overall)} / 5` : "—", scoreInk(overall), scoreWord(overall)),
    tile("WOULD RECOMMEND", summary.recommendRate === null ? "—" : `${summary.recommendRate}%`, rateInk(summary.recommendRate)),
    tile("CONCERNS REPORTED", String(summary.issuesCount), summary.issuesCount > 0 ? ROSE : NAVY),
  ].join("");

  const body =
    summary.count === 0
      ? `<p class="note">No student evaluations for this teacher in this period.</p>`
      : [
          section(
            "Average score by area",
            "1 = Poor · 5 = Excellent",
            bars(
              RATING_CRITERIA.map(({ key, label }) => {
                const value = summary.averages[key];
                return { label, share: (value ?? 0) / 5, value: `${fmt(value)}  ${scoreWord(value)}`, ...(key === "rating" ? { color: NAVY, bold: true } : {}) };
              })
            )
          ),
          section(
            "How students rated overall",
            "number of evaluations per score",
            bars(
              [5, 4, 3, 2, 1].map((score) => {
                const count = distribution[score - 1] ?? 0;
                return { label: `${score} – ${scoreWord(score)}`, share: count / most, value: `${count}  (${Math.round((count / summary.count) * 100)}%)` };
              })
            )
          ),
          analytics.trend.length
            ? section("Month by month", "", table(["Month", "Evaluations", "Overall average", "Would recommend"], analytics.trend.map((t) => [escapeHtml(formatMonthKey(t.period)), String(t.count), `${fmt(t.avgRating)} / 5`, `${t.recommendRate}%`])))
            : "",
          analytics.courses.length
            ? section(
                "By course",
                "",
                table(
                  ["Course", "Evaluations", "Overall", "Recommend", "Concerns"],
                  analytics.courses.map((c) => [escapeHtml(c.name), String(c.count), `<b style="color:${scoreInk(c.avgRating)}">${fmt(c.avgRating)} / 5</b>`, `${c.recommendRate}%`, c.issuesCount ? `<span style="color:${ROSE}">${c.issuesCount}</span>` : "0"])
                )
              )
            : "",
          comments("What students liked most", report.comments.likeMost),
          comments("What could be improved", report.comments.couldImprove),
          comments("Problems and concerns reported", report.comments.issuesConcerns, ROSE),
          `<p class="note">Student names are left out on purpose. Averages are of whole-number scores from 1 (Poor) to 5 (Excellent).</p>`,
        ].join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><title>Teacher Feedback Summary</title><style>
  @page { margin: 34px 38px; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font: 10.5px Roboto, "Noto Sans Bengali", "Noto Naskh Arabic", Helvetica, Arial, sans-serif; color: #0f172a; }
  .brand { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #dfb76c; padding-bottom: 8px; }
  .brand + div { border-bottom: 1px solid ${NAVY}; height: 3px; margin-bottom: 16px; }
  .brand strong { font-size: 19px; color: ${NAVY}; } .brand strong span { color: #b8893a; }
  .brand h1 { margin: 0; font-size: 15px; color: ${NAVY}; text-align: right; } .brand p { margin: 3px 0 0; color: ${MUTED}; text-align: right; }
  .who { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 12px; color: ${MUTED}; }
  .who b { display: block; font-size: 15px; color: #0f172a; margin-bottom: 3px; }
  .tiles { display: flex; gap: 8px; margin-bottom: 18px; }
  .tile { flex: 1; border: 1px solid #e2e8f0; border-left: 3px solid #dfb76c; border-radius: 6px; padding: 7px 9px; }
  .tile span { display: block; font-size: 7.5px; color: ${MUTED}; } .tile b { font-size: 15px; } .tile i { font-style: normal; font-size: 8px; color: ${MUTED}; margin-left: 5px; }
  h2 { font-size: 12.5px; color: ${NAVY}; border-left: 3px solid #dfb76c; padding-left: 7px; margin: 18px 0 7px; page-break-after: avoid; } h2 small { font-weight: 400; font-size: 9px; color: ${MUTED}; margin-left: 5px; }
  table { width: 100%; border-collapse: collapse; } tr { page-break-inside: avoid; } thead { display: table-header-group; }
  .bars td { padding: 3px 0; } .bars .name { width: 25%; } .bars .value { width: 20%; text-align: right; font-weight: 700; }
  .track { height: 9px; background: #e2e8f0; border-radius: 3px; overflow: hidden; } .track div { height: 100%; border-radius: 3px; }
  .grid th { background: ${NAVY}; color: #fff; text-align: left; font-size: 9px; padding: 5px 7px; } .grid td { border: 1px solid #e2e8f0; padding: 5px 7px; vertical-align: top; } .grid tr:nth-child(even) td { background: #f8fafc; }
  .grid .right { text-align: right; } .faint { color: ${MUTED}; font-size: 9.5px; } .answer { white-space: pre-wrap; }
  .note { font-style: italic; color: ${MUTED}; margin: 14px 0; } footer { border-top: 1px solid #e2e8f0; padding-top: 5px; color: #9ca3af; font-size: 8.5px; margin-top: 18px; }
</style></head><body>
  <div class="brand"><strong>FAJR <span>ACADEMY</span></strong><div><h1>TEACHER FEEDBACK SUMMARY</h1><p>${escapeHtml(period)}</p></div></div><div></div>
  <div class="who"><div><b>${escapeHtml(teacher.fullName)}</b>${escapeHtml([teacher.teacherId, teacher.designation, teacher.email].filter(Boolean).join("  ·  "))}</div><div>Generated ${escapeHtml(formatDateTime(new Date()))} (Dhaka time)</div></div>
  <div class="tiles">${tiles}</div>
  ${body}
  <footer>Fajr Academy · Teacher Feedback Summary · ${escapeHtml(period)} · Confidential</footer>
</body></html>`;
}

/** Fetches one teacher's summary for the months and opens the share sheet with the PDF */
export async function shareTeacherPdf(teacherId: string, range: MonthRange): Promise<void> {
  const reply = await api.get<{ success: boolean; data: TeacherFeedbackReport }>("/api/feedback/teacher-summary", { teacher: teacherId, from: range.from ?? "", to: range.to ?? "" }, { timeoutMs: 60000 });
  await shareHtmlAsPdf(feedbackReportHtml(reply.data), feedbackReportFileName(reply.data));
}
