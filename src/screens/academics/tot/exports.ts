import { sharePdfTable, shareCsv } from "@/lib/export";
import { bnClock, bnDateTime, formatDurationBn, OPTION_LABELS, toBanglaDigits, type AttemptItem, type QuestionItem, type QuizStats } from "@/screens/academics/tot/types";

/** The website's "Excel (CSV)" export: same columns, same values, same file name */
export async function exportAttemptsCsv(attempts: AttemptItem[]): Promise<void> {
  const headers = [
    "মেধা ক্রম (Rank)",
    "পরীক্ষার্থীর নাম (Name)",
    "WhatsApp নম্বর",
    "স্ট্যাটাস (Status)",
    "অর্জিত নম্বর (Score)",
    "মোট প্রশ্ন (Total)",
    "সঠিক (Correct)",
    "ভুল (Wrong)",
    "অনূত্তর (Unanswered)",
    "শতকরা (Percentage %)",
    "সময় ব্যয় (Time Taken)",
    "জমার ধরন (Submit Reason)",
    "ট্যাব পরিবর্তন (Tab Switches)",
    "জমার তারিখ ও সময় (Submitted At)",
    "IP Address",
  ];
  const rows = attempts.map((a) => [
    a.rank ? a.rank : "N/A",
    a.name,
    a.whatsapp,
    a.status === "submitted" ? "জমা দেওয়া হয়েছে" : "চলমান",
    a.correct,
    a.total,
    a.correct,
    a.wrong,
    a.unanswered,
    `${a.percentage}%`,
    formatDurationBn(a.timeTakenSec),
    a.submitReason || "N/A",
    a.violations?.tabSwitch || 0,
    a.submittedAt ? bnDateTime(a.submittedAt) : "N/A",
    a.ip || "",
  ]);
  await shareCsv(headers, rows, `tot-final-round-results-${new Date().toISOString().slice(0, 10)}`);
}

function statSummary(stats: QuizStats | null) {
  if (!stats) return undefined;
  return [
    { label: "মোট পরীক্ষার্থী", value: toBanglaDigits(stats.totalCandidates) },
    { label: "খাতা জমা সম্পন্ন", value: toBanglaDigits(stats.submittedCount) },
    { label: "পরীক্ষা চলমান", value: toBanglaDigits(stats.inProgressCount) },
    { label: "সর্বোচ্চ স্কোর", value: `${toBanglaDigits(stats.highestScore)} / ${toBanglaDigits(stats.totalQuestions)}` },
    { label: "গড় শতকরা", value: `${toBanglaDigits(stats.averagePercentage)}%` },
    { label: "পাস হার (৫০%+)", value: `${toBanglaDigits(stats.passPercentage)}%` },
  ];
}

/**
 * The website's "PDF রিপোর্ট" prints the page as it stands. The app prints the same thing: the merit list
 * with the filters in force, under the summary figures.
 */
export async function exportAttemptsPdf(attempts: AttemptItem[], stats: QuizStats | null, filterNote: string): Promise<void> {
  await sharePdfTable({
    title: "TOT ফাইনাল রাউন্ড — অংশগ্রহণকারী ও মেধা তালিকা",
    subtitle: `কুরআন ও তাজবিদ মূল্যায়ন ব্যবস্থাপনা${filterNote ? ` · ${filterNote}` : ""}`,
    summary: statSummary(stats),
    columns: [
      { header: "মেধা ক্রম", align: "center", width: "8%" },
      { header: "পরীক্ষার্থীর নাম" },
      { header: "WhatsApp" },
      { header: "স্কোর", align: "center" },
      { header: "শতকরা", align: "center" },
      { header: "সময় ব্যয়" },
      { header: "ট্যাব সুইচ", align: "center" },
      { header: "স্ট্যাটাস" },
    ],
    rows: attempts.map((a) => {
      const isSub = a.status === "submitted";
      return [
        isSub && a.rank ? toBanglaDigits(a.rank) : "—",
        `${a.name} · শুরু: ${bnClock(a.startedAt)}`,
        a.whatsapp,
        isSub ? `${toBanglaDigits(a.correct)} / ${toBanglaDigits(a.total)}` : "অপেক্ষমাণ",
        isSub ? `${toBanglaDigits(a.percentage)}%` : "—",
        isSub ? formatDurationBn(a.timeTakenSec) : "চলমান...",
        toBanglaDigits(a.totalViolations > 0 ? a.violations?.tabSwitch || 0 : 0),
        isSub ? "জমা দেওয়া" : "চলমান",
      ];
    }),
    fileName: `tot-final-round-report-${new Date().toISOString().slice(0, 10)}`,
    landscape: true,
  });
}

/** The question bank tab printed: every question in view with its options and the answer key */
export async function exportQuestionsPdf(questions: QuestionItem[], stats: QuizStats | null, filterNote: string): Promise<void> {
  await sharePdfTable({
    title: "TOT ফাইনাল রাউন্ড — প্রশ্নব্যাংক ও উত্তরমালা",
    subtitle: `কুরআন ও তাজবিদ মূল্যায়ন ব্যবস্থাপনা${filterNote ? ` · ${filterNote}` : ""}`,
    summary: statSummary(stats),
    columns: [
      { header: "প্রশ্ন নং", align: "center", width: "7%" },
      { header: "পর্ব", width: "16%" },
      { header: "প্রশ্ন", width: "32%" },
      { header: "বিকল্প", width: "30%" },
      { header: "সঠিক উত্তর", width: "15%" },
    ],
    rows: questions.map((q, idx) => [
      `${toBanglaDigits(idx + 1)} (#${toBanglaDigits(q.id)})`,
      q.partTitle,
      q.q,
      q.options.map((opt, i) => `${OPTION_LABELS[i]}. ${opt}`).join("  ·  "),
      `${OPTION_LABELS[q.answer] ?? ""}. ${q.options[q.answer] ?? ""}`,
    ]),
    fileName: `tot-question-bank-${new Date().toISOString().slice(0, 10)}`,
  });
}
