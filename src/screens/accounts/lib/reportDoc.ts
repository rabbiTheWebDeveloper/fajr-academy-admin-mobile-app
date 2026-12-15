// Mirrors the website's components/dashboard/accounts/reportDoc.ts: one layout model per report, shown on screen and
// exported to PDF and Excel from the same data. Only the Intl number and date formatters are replaced with the
// hand-built ones from ./shared (same output), because a phone's Intl data cannot be relied on.
import {
  GROUP_LABELS,
  addDays,
  formatBDT,
  formatDay,
  formatIndian,
  formatInstantBD,
  formatPeriod,
  nextBucket,
  type CashflowReport,
  type ReportData,
  type SalesReport,
  type StatementLine,
  type StatementReport,
} from "@/screens/accounts/lib/shared";

export type Cell =
  | string
  | { kind: "money"; value: number }
  | { kind: "count"; value: number }
  | { kind: "percent"; value: number | null; signed?: boolean }
  | null;

export interface ReportColumn {
  label: string;
  kind?: "text" | "money" | "count" | "percent";
}

export interface ReportSection {
  heading: string;
  columns: ReportColumn[];
  rows: Cell[][];
  total?: Cell[];
  emptyText?: string;
}

export interface ReportDoc {
  title: string;
  fileName: string;
  periodLabel: string;
  generatedAt: string;
  notes: string[];
  summary: { label: string; value: Cell; emphasis?: boolean }[];
  sections: ReportSection[];
  footnote: string;
}

const money = (value: number): Cell => ({ kind: "money", value });
const count = (value: number): Cell => ({ kind: "count", value });
const share = (part: number, whole: number): Cell => ({ kind: "percent", value: whole ? part / whole : null });

/** Change against the previous period: "New" when it was zero, blank when both are zero. */
function change(current: number, previous: number | null): Cell {
  if (previous === null) return null;
  if (previous === 0) return current === 0 ? "—" : "New";
  return { kind: "percent", value: (current - previous) / Math.abs(previous), signed: true };
}

/** "13 Nov 2026, 14:35" on the Bangladesh clock */
export const formatGenerated = (iso: string) => formatInstantBD(iso);

/**
 * Text for a cell. PDFs use the built-in Helvetica font, which has no ৳ or Unicode minus,
 * so money there is a plain number (columns say BDT) with an ASCII minus.
 */
export function cellText(cell: Cell, target: "screen" | "pdf"): string {
  if (cell === null) return "";
  if (typeof cell === "string") return cell;
  if (cell.kind === "count") return formatIndian(cell.value, 0);
  if (cell.kind === "money") return target === "screen" ? formatBDT(cell.value) : `${cell.value < 0 ? "-" : ""}${formatIndian(cell.value)}`;
  if (cell.value === null) return "—";
  const pct = `${(Math.abs(cell.value) * 100).toFixed(1)}%`;
  if (!cell.signed || cell.value === 0) return pct;
  return `${cell.value >= 0 ? "+" : target === "screen" ? "−" : "-"}${pct}`;
}

export const isNegative = (cell: Cell) => typeof cell === "object" && cell !== null && cell.kind === "money" && cell.value < 0;

export const isNumericColumn = (c: ReportColumn | undefined) => !!c?.kind && c.kind !== "text";

const CASH_BASIS =
  "Cash basis: money actually received and paid out. Finance sales count on the day they were paid; a refund counts on the day the payment was marked refunded.";

function statementDoc(d: StatementReport): ReportDoc {
  const cmp = d.previous !== null;
  const columns: ReportColumn[] = [
    { label: "Category" },
    { label: "Transactions", kind: "count" },
    { label: "This period", kind: "money" },
    ...(cmp ? ([{ label: "Previous period", kind: "money" }, { label: "Change", kind: "percent" }] as ReportColumn[]) : []),
  ];
  const compare = (current: number, previous: number | null): Cell[] => (cmp ? [money(previous ?? 0), change(current, previous)] : []);
  const line = (l: StatementLine): Cell[] => [l.name, count(l.count), money(l.amount), ...compare(l.amount, l.previous)];
  const countOf = (lines: StatementLine[]) => count(lines.reduce((s, l) => s + l.count, 0));
  const { cashIn, cashOut, net, prevCashIn, prevCashOut, prevNet } = d.totals;
  const netLabel = net >= 0 ? "Net surplus" : "Net deficit";

  return {
    title: "Income & expense statement",
    fileName: `fajr-income-expense_${d.period.from}_to_${d.period.to}`,
    periodLabel: formatPeriod(d.period),
    generatedAt: d.generatedAt,
    notes: [
      cmp && d.previous
        ? `Compared with ${formatPeriod(d.previous)}.`
        : `No comparison: the previous period is before the cash book starts (${formatDay(d.startDay)}).`,
      "Balance is what the cash book holds at the end of the period, counting from the day the books start.",
    ],
    summary: [
      { label: "Total cash in", value: money(cashIn) },
      { label: "Total cash out", value: money(cashOut) },
      { label: netLabel, value: money(net), emphasis: true },
      { label: "Balance at end", value: money(d.balance), emphasis: true },
    ],
    sections: [
      {
        heading: "Cash in (income)",
        columns,
        rows: d.income.map(line),
        total: ["Total cash in", countOf(d.income), money(cashIn), ...compare(cashIn, prevCashIn)],
        emptyText: "No cash in during this period.",
      },
      {
        heading: "Cash out (expenses)",
        columns,
        rows: d.expense.map(line),
        total: ["Total cash out", countOf(d.expense), money(cashOut), ...compare(cashOut, prevCashOut)],
        emptyText: "No cash out during this period.",
      },
      {
        heading: "Result",
        columns: [{ label: "" }, { label: "This period", kind: "money" }, ...columns.slice(3)],
        rows: [
          ["Total cash in", money(cashIn), ...compare(cashIn, prevCashIn)],
          ["Total cash out", money(cashOut), ...compare(cashOut, prevCashOut)],
          ["Balance at end", money(d.balance), ...(cmp ? [null, null] : [])],
        ],
        total: [netLabel, money(net), ...compare(net, prevNet)],
      },
    ],
    footnote: CASH_BASIS,
  };
}

function cashflowDoc(d: CashflowReport): ReportDoc {
  const unit = GROUP_LABELS[d.group];
  const t = d.totals;
  // Label each row with the days it really covers, so a week starting before the period reads "1 Oct – 2 Oct"
  const firstDay = d.period.from > d.startDay ? d.period.from : d.startDay;
  const rowLabel = (key: string) => {
    if (d.group === "day") return formatDay(key);
    const end = addDays(nextBucket(key, d.group), -1);
    return formatPeriod({ from: key > firstDay ? key : firstDay, to: end < d.period.to ? end : d.period.to });
  };
  return {
    title: "Cash flow summary",
    fileName: `fajr-cash-flow_${d.group}_${d.period.from}_to_${d.period.to}`,
    periodLabel: formatPeriod(d.period),
    generatedAt: d.generatedAt,
    notes: [
      `One row per ${unit.toLowerCase()}.`,
      ...(d.period.from < d.startDay ? [`Days before the cash book starts (${formatDay(d.startDay)}) are left out.`] : []),
    ],
    summary: [
      { label: "Cash in", value: money(t.cashIn) },
      { label: "Cash out", value: money(t.cashOut) },
      { label: "Net cash flow", value: money(t.net), emphasis: true },
      { label: "Balance at end", value: money(t.balance), emphasis: true },
    ],
    sections: [
      {
        heading: `Cash flow by ${unit.toLowerCase()}`,
        columns: [
          { label: unit },
          { label: "Cash in", kind: "money" },
          { label: "Cash out", kind: "money" },
          { label: "Net", kind: "money" },
          { label: "Balance", kind: "money" },
          { label: "Entries", kind: "count" },
        ],
        rows: d.rows.map((r) => [rowLabel(r.key), money(r.cashIn), money(r.cashOut), money(r.net), money(r.balance), count(r.count)]),
        total: ["Total", money(t.cashIn), money(t.cashOut), money(t.net), money(t.balance), count(t.count)],
        emptyText: "This period is before the cash book starts.",
      },
    ],
    footnote: CASH_BASIS,
  };
}

function salesDoc(d: SalesReport): ReportDoc {
  const t = d.totals;
  const namedSection = (heading: string, label: string, items: SalesReport["byType"]): ReportSection => ({
    heading,
    columns: [{ label }, { label: "Payments", kind: "count" }, { label: "Amount", kind: "money" }, { label: "Share", kind: "percent" }],
    rows: items.map((i) => [i.label, count(i.count), money(i.amount), share(i.amount, t.sales)]),
    total: ["Total", count(t.payments), money(t.sales), share(t.sales, t.sales)],
    emptyText: "No sales in this period.",
  });

  return {
    title: "Sales report",
    fileName: `fajr-sales_${d.period.from}_to_${d.period.to}`,
    periodLabel: formatPeriod(d.period),
    generatedAt: d.generatedAt,
    notes: ["Payments recorded on the Finance page, for the whole period (not limited to the cash book start date)."],
    summary: [
      { label: "Total sales", value: money(t.sales) },
      { label: "Payments", value: count(t.payments) },
      { label: "Students", value: count(t.students) },
      { label: "Average payment", value: money(t.payments ? t.sales / t.payments : 0) },
      { label: `Refunds (${t.refundCount})`, value: money(t.refunds) },
      { label: "Net sales", value: money(t.net), emphasis: true },
    ],
    sections: [
      {
        heading: "By salesperson",
        columns: [
          { label: "Salesperson" },
          { label: "Students", kind: "count" },
          { label: "Payments", kind: "count" },
          { label: "Amount", kind: "money" },
          { label: "Share", kind: "percent" },
        ],
        rows: d.bySeller.map((s) => [s.name, count(s.students), count(s.count), money(s.amount), share(s.amount, t.sales)]),
        total: ["Total", count(t.students), count(t.payments), money(t.sales), share(t.sales, t.sales)],
        emptyText: "No sales in this period.",
      },
      namedSection("By payment type", "Payment type", d.byType),
      namedSection("By payment method", "Method", d.byMethod),
    ],
    footnote: "Salesperson is the student's CRM in charge. Refunds are payments marked refunded during this period.",
  };
}

export function buildReportDoc(data: ReportData): ReportDoc {
  if (data.type === "statement") return statementDoc(data);
  if (data.type === "cashflow") return cashflowDoc(data);
  return salesDoc(data);
}
