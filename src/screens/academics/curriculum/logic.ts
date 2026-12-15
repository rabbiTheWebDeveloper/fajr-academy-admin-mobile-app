/**
 * The curriculum builder's data rules, mirroring the handlers in the website's
 * src/app/(dashboard)/courses/CourseCurriculumModal.tsx (handleAddModule, handleDuplicateModule, handleAddLesson,
 * parseImageWiseText, handleApplyBulk, handleLoadTemplate, handleCopyDocumentText). Kept as pure functions so the
 * saved data is exactly what the website saves.
 */
import { escapeHtml } from "@/lib/format";
import type { CurriculumModule, Lesson, LessonType, LiveDrillType } from "@/screens/academics/courses/types";
import { CURRICULUM_TEMPLATES } from "@/screens/academics/curriculum/templates";
import type { IconName } from "@/ui";
import type { Tone } from "@/theme/palette";

export const DEFAULT_ASSESSMENT_NOTE = "Two assessments must be 1) Formative 2) Summative";

export const LESSON_TYPES: Record<LessonType, { label: string; icon: IconName; tone: Tone }> = {
  recitation: { label: "Recitation", icon: "mic", tone: "success" },
  lecture: { label: "Lecture", icon: "video", tone: "primary" },
  exercise: { label: "Exercise", icon: "file-text", tone: "warning" },
  quiz: { label: "Quiz", icon: "help-circle", tone: "violet" },
  reading: { label: "Reading", icon: "book-open", tone: "neutral" },
};

export const LESSON_TYPE_OPTIONS: { value: LessonType; label: string }[] = [
  { value: "recitation", label: "Recitation" },
  { value: "lecture", label: "Lecture" },
  { value: "exercise", label: "Exercise" },
  { value: "quiz", label: "Quiz" },
  { value: "reading", label: "Reading" },
];

export const LIVE_DRILL_OPTIONS: { value: LiveDrillType; label: string }[] = [
  { value: "Live Drill", label: "Live Drill" },
  { value: "Online Teaching Guide", label: "Online Teaching Guide" },
];

export function lessonTypeMeta(type?: string) {
  return LESSON_TYPES[(type as LessonType) || "recitation"] ?? LESSON_TYPES.recitation;
}

export interface CurriculumStats {
  moduleCount: number;
  lessonCount: number;
  previewCount: number;
  drillsCount: number;
  tasksCount: number;
}

export function curriculumStats(modules: CurriculumModule[]): CurriculumStats {
  let lessonCount = 0;
  let previewCount = 0;
  let drillsCount = 0;
  let tasksCount = 0;
  modules.forEach((m) => {
    lessonCount += m.lessons?.length || 0;
    m.lessons?.forEach((l) => {
      if (l.isFreePreview) previewCount++;
      if (l.liveDrill) drillsCount++;
      if (l.portalTask) tasksCount++;
    });
  });
  return { moduleCount: modules.length, lessonCount, previewCount, drillsCount, tasksCount };
}

/** "Add Phase": a new phase with one starter class */
export function newPhase(modules: CurriculumModule[], isPhaseStyle = true): CurriculumModule {
  const nextPhaseNum = modules.length + 1;
  const now = Date.now();
  return {
    id: `mod-${now}`,
    title: isPhaseStyle ? `Phase ${nextPhaseNum}: New Learning Topic (Class ${nextPhaseNum * 3 - 2}–${nextPhaseNum * 3})` : `Module ${nextPhaseNum}: New Learning Topic`,
    phaseNumber: `Phase ${nextPhaseNum}`,
    classRange: `Class ${nextPhaseNum * 3 - 2}–${nextPhaseNum * 3}`,
    duration: "3 Classes",
    description: "",
    hasTwoAssessments: true,
    assessmentNote: DEFAULT_ASSESSMENT_NOTE,
    formativeAssessment: "Continuous live drills & portal assignment evaluation",
    summativeAssessment: "Phase end oral exam & fluency verification",
    lessons: [
      {
        id: `les-${now}-1`,
        title: `Class-${nextPhaseNum * 3 - 2}: Topic Title (1-Alif Stretch)`,
        classNumber: `Class-${nextPhaseNum * 3 - 2}`,
        duration: "45 mins",
        type: "recitation",
        topic: "Specific pronunciation rule or reading drill...",
        liveDrillType: "Live Drill",
        liveDrill: "Gesturing with hand to guide duration and articulation...",
        portalTask: "Uploading recorded audio of words to student portal...",
        teacherCheckmark: 'The teacher will give "Done" after confirming accuracy.',
        isFreePreview: modules.length === 0,
      },
    ],
  };
}

/** "Duplicate Phase": a copy placed right after the original, with fresh ids */
export function duplicatePhase(src: CurriculumModule): CurriculumModule {
  const now = Date.now();
  return {
    ...src,
    id: `mod-${now}`,
    title: `${src.title} (Copy)`,
    lessons: (src.lessons || []).map((l, i) => ({ ...l, id: `les-${now}-${i + 1}` })),
  };
}

/** "Add Class": numbered after the phase's last class when its title or number carries one (Class-25 -> Class-26) */
export function newLesson(targetMod: CurriculumModule | undefined): Lesson {
  const existingCount = targetMod?.lessons?.length || 0;
  let nextClassNo = `Class-${existingCount + 1}`;
  if (targetMod?.lessons && targetMod.lessons.length > 0) {
    const last = targetMod.lessons[targetMod.lessons.length - 1];
    const match = last.title.match(/Class[- ]?(\d+)/i) || (last.classNumber && last.classNumber.match(/(\d+)/));
    if (match) nextClassNo = `Class-${parseInt(match[1], 10) + 1}`;
  }
  return {
    id: `les-${Date.now()}-${existingCount + 1}`,
    title: `${nextClassNo}: New Pronunciation / Tajweed Rule`,
    classNumber: nextClassNo,
    duration: "45 mins",
    type: "recitation",
    topic: "",
    liveDrillType: existingCount % 2 === 0 ? "Live Drill" : "Online Teaching Guide",
    liveDrill: "",
    portalTask: "",
    teacherCheckmark: 'The teacher will give "Done" on the portal.',
    isFreePreview: false,
  };
}

/** Moves one item of a list up or down by one place; returns the same list when it cannot move */
export function moveItem<T>(list: T[], index: number, direction: "up" | "down"): T[] {
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

/* ─── Smart Image-Wise Bulk Parser ─── */
export function parseImageWiseText(text: string): { modules: CurriculumModule[] } {
  const lines = text.split("\n");
  const parsedModules: CurriculumModule[] = [];
  let currentModule: CurriculumModule | null = null;
  let currentLesson: Lesson | null = null;
  // One time stamp and one class counter for the whole paste. The website restarts the counter in every phase, so
  // pasting several phases into one existing phase gave classes the same id (one edit or delete hit both).
  const stamp = Date.now();
  let lessonSeq = 0;

  const commitLesson = () => {
    if (currentLesson && currentModule) {
      currentModule.lessons.push(currentLesson);
      currentLesson = null;
    }
  };

  const commitModule = () => {
    commitLesson();
    if (currentModule) {
      parsedModules.push(currentModule);
      currentModule = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Phase / Module header, e.g. "Phase 5: Madd or Long Pronunciation (Class 25–27)"
    if (/^(phase|module)\s+\d+[:\s]/i.test(line)) {
      commitModule();
      const phaseMatch = line.match(/(phase\s+\d+)/i);
      const classRangeMatch = line.match(/\((class[^)]+)\)/i);
      currentModule = {
        id: `mod-${Date.now()}-${parsedModules.length + 1}`,
        title: line,
        phaseNumber: phaseMatch ? phaseMatch[1] : `Phase ${parsedModules.length + 1}`,
        classRange: classRangeMatch ? classRangeMatch[1] : "",
        duration: "3 Classes",
        hasTwoAssessments: true,
        assessmentNote: DEFAULT_ASSESSMENT_NOTE,
        lessons: [],
      };
      continue;
    }

    // Class / Lesson header, e.g. "Class-25: Madd Tabiyi and Madd Leen (1-Alif Stretch)"
    if (/^(class[- ]?\d+|lesson[- ]?\d+)[:\s]/i.test(line)) {
      const owner: CurriculumModule = currentModule ?? {
        id: `mod-${Date.now()}-${parsedModules.length + 1}`,
        title: `Phase ${parsedModules.length + 1}: Imported Topics`,
        hasTwoAssessments: true,
        assessmentNote: DEFAULT_ASSESSMENT_NOTE,
        lessons: [],
      };
      currentModule = owner;
      commitLesson();

      const classMatch = line.match(/(class[- ]?\d+)/i);
      currentLesson = {
        id: `les-${stamp}-${++lessonSeq}`,
        title: line,
        classNumber: classMatch ? classMatch[1] : "",
        duration: "45 mins",
        type: "recitation",
        topic: "",
        liveDrillType: "Live Drill",
        liveDrill: "",
        portalTask: "",
        teacherCheckmark: "",
        isFreePreview: false,
      };
      continue;
    }

    // Assessment footer, e.g. "Two assessments must be 1) Formative 2) Summative"
    if (/two assessments must be/i.test(line) || /assessments?:\s*1\)/i.test(line)) {
      const owner = currentModule as CurriculumModule | null;
      if (owner) {
        owner.assessmentNote = line;
        owner.hasTwoAssessments = true;
      }
      continue;
    }

    // Bullet points under a class
    const lesson = currentLesson as Lesson | null;
    if (lesson) {
      const cleanBullet = line.replace(/^[•\-*]\s*/, "");
      if (/^topic[:\s]/i.test(cleanBullet)) {
        lesson.topic = cleanBullet.replace(/^topic[:\s]+/i, "").trim();
      } else if (/^live drill[:\s]/i.test(cleanBullet)) {
        lesson.liveDrillType = "Live Drill";
        lesson.liveDrill = cleanBullet.replace(/^live drill[:\s]+/i, "").trim();
      } else if (/^online teaching guide[:\s]/i.test(cleanBullet)) {
        lesson.liveDrillType = "Online Teaching Guide";
        lesson.liveDrill = cleanBullet.replace(/^online teaching guide[:\s]+/i, "").trim();
      } else if (/^portal task[:\s]/i.test(cleanBullet)) {
        lesson.portalTask = cleanBullet.replace(/^portal task[:\s]+/i, "").trim();
      } else if (/^teacher checkmark[:\s]/i.test(cleanBullet)) {
        lesson.teacherCheckmark = cleanBullet.replace(/^teacher checkmark[:\s]+/i, "").trim();
      } else if (lesson.liveDrill && !lesson.portalTask) {
        // An extra line continues the field above it
        lesson.liveDrill += " " + cleanBullet;
      } else if (lesson.topic && !lesson.liveDrill) {
        lesson.topic += " " + cleanBullet;
      }
    }
  }

  commitModule();
  return { modules: parsedModules };
}

export type BulkMode = "smart" | "simple";

/**
 * "Parse & Add to Curriculum". `target` is "new" or a phase id. Returns the next modules and the ids of the
 * phases to open.
 */
export function applyBulk(modules: CurriculumModule[], mode: BulkMode, target: string, bulkText: string): { modules: CurriculumModule[]; expand: string[] } {
  if (mode === "smart") {
    const parsed = parseImageWiseText(bulkText);
    if (parsed.modules.length > 0) {
      if (target === "new" || modules.length === 0) {
        return { modules: [...modules, ...parsed.modules], expand: parsed.modules.map((m) => m.id) };
      }
      // Classes from every parsed phase go into the chosen phase
      const lessonsToAdd = parsed.modules.flatMap((m) => m.lessons);
      return { modules: modules.map((m) => (m.id !== target ? m : { ...m, lessons: [...(m.lessons || []), ...lessonsToAdd] })), expand: [] };
    }
  }

  // Simple line-by-line (also the fallback when the smart parser finds no phase or class)
  const lines = bulkText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const newLessons: Lesson[] = lines.map((title, i) => ({
    id: `les-${Date.now()}-${i + 1}`,
    title,
    duration: "45 mins",
    type: "recitation",
    topic: title,
    liveDrillType: "Live Drill",
    isFreePreview: false,
  }));

  if (target === "new" || modules.length === 0) {
    const newModId = `mod-${Date.now()}`;
    const newMod: CurriculumModule = {
      id: newModId,
      title: `Phase ${modules.length + 1}: Bulk Topics`,
      duration: `${lines.length} Classes`,
      hasTwoAssessments: true,
      assessmentNote: DEFAULT_ASSESSMENT_NOTE,
      lessons: newLessons,
    };
    return { modules: [...modules, newMod], expand: [newModId] };
  }
  return { modules: modules.map((m) => (m.id !== target ? m : { ...m, lessons: [...(m.lessons || []), ...newLessons] })), expand: [] };
}

/** A template's phases with fresh ids */
export function templateModules(key: string): CurriculumModule[] {
  const template = CURRICULUM_TEMPLATES[key];
  if (!template) return [];
  const now = Date.now();
  return template.modules.map((m, mIdx) => ({
    ...m,
    id: `mod-${now}-${mIdx}`,
    lessons: m.lessons.map((l, lIdx) => ({ ...l, id: `les-${now}-${mIdx}-${lIdx}` })),
  }));
}

/** Does a class match the builder's search box? */
export function lessonMatches(lesson: Lesson, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    lesson.title.toLowerCase().includes(q) ||
    !!lesson.topic?.toLowerCase().includes(q) ||
    !!lesson.liveDrill?.toLowerCase().includes(q) ||
    !!lesson.portalTask?.toLowerCase().includes(q) ||
    !!lesson.teacherCheckmark?.toLowerCase().includes(q)
  );
}

/** "Copy Formatted Text": the syllabus as plain text, laid out like the source document */
export function documentText(modules: CurriculumModule[]): string {
  let output = "";
  modules.forEach((mod) => {
    output += `${mod.title}\n\n`;
    mod.lessons.forEach((les) => {
      output += `${les.title}\n`;
      if (les.topic) output += `  • Topic: ${les.topic}\n`;
      if (les.liveDrill) output += `  • ${les.liveDrillType || "Live Drill"}: ${les.liveDrill}\n`;
      if (les.portalTask) output += `  • Portal Task: ${les.portalTask}\n`;
      if (les.teacherCheckmark) output += `  • Teacher Checkmark: ${les.teacherCheckmark}\n`;
      output += `\n`;
    });
    if (mod.hasTwoAssessments || mod.assessmentNote) {
      output += `${mod.assessmentNote || DEFAULT_ASSESSMENT_NOTE}\n\n`;
    }
    output += `--------------------------------------------------\n\n`;
  });
  return output;
}

/** The label of a class's drill line in the syllabus view (the website falls back by position) */
export function drillLabel(lesson: Lesson, index: number): string {
  return lesson.liveDrillType || (index === 0 ? "Live Drill" : "Online Teaching Guide");
}

/** "Print Document": the Image / Syllabus view as a printable page, in the website's colours */
export function documentHtml(courseTitle: string, courseCode: string, modules: CurriculumModule[]): string {
  const bullet = (label: string, value: string) => `<li><b class="lbl">${escapeHtml(label)}:</b> ${escapeHtml(value)}</li>`;
  const phases = modules
    .map((mod, modIdx) => {
      const classes = (mod.lessons || [])
        .map((les, lesIdx) => {
          const items = [
            les.topic ? bullet("Topic", les.topic) : "",
            les.liveDrill ? bullet(drillLabel(les, lesIdx), les.liveDrill) : "",
            les.portalTask ? bullet("Portal Task", les.portalTask) : "",
            les.teacherCheckmark ? bullet("Teacher Checkmark", les.teacherCheckmark) : "",
            !les.topic && !les.liveDrill && !les.portalTask && les.description ? bullet("Lesson Overview", les.description) : "",
          ].join("");
          return `<div class="cls"><h3>${escapeHtml(les.title || `Class-${lesIdx + 1}: Learning Topic`)}</h3><ul>${items}</ul></div>`;
        })
        .join("");
      const assessment =
        mod.hasTwoAssessments !== false
          ? `<div class="assess"><p class="note">${escapeHtml(mod.assessmentNote || DEFAULT_ASSESSMENT_NOTE)}</p>${
              mod.formativeAssessment || mod.summativeAssessment
                ? `<div class="crit">${mod.formativeAssessment ? `<p><b>1) Formative:</b> ${escapeHtml(mod.formativeAssessment)}</p>` : ""}${
                    mod.summativeAssessment ? `<p><b>2) Summative:</b> ${escapeHtml(mod.summativeAssessment)}</p>` : ""
                  }</div>`
                : ""
            }</div>`
          : "";
      return `<section><h2>${escapeHtml(mod.title || `Phase ${modIdx + 1}: Pronunciation Foundations`)}</h2>${classes}${assessment}</section>${modIdx < modules.length - 1 ? "<hr/>" : ""}`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { margin: 32px; }
  body { font-family: -apple-system, Roboto, "Noto Naskh Arabic", "Noto Sans Bengali", Helvetica, Arial, sans-serif; color: #111827; font-size: 13px; margin: 0; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #047857; padding-bottom: 12px; margin-bottom: 24px; }
  .kicker { font-family: monospace; text-transform: uppercase; letter-spacing: 2px; color: #047857; font-size: 10px; font-weight: 700; }
  .head h1 { margin: 2px 0 0; font-size: 22px; }
  .code { font-family: monospace; font-weight: 700; font-size: 11px; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; padding: 4px 9px; border-radius: 6px; }
  section { page-break-inside: auto; }
  h2 { text-align: center; color: #2e6930; text-decoration: underline; text-underline-offset: 4px; font-size: 18px; margin: 0 0 18px; }
  .cls { margin-bottom: 16px; page-break-inside: avoid; }
  h3 { color: #a51d2a; font-size: 14.5px; margin: 0 0 6px; }
  ul { margin: 0; padding-left: 22px; }
  li { margin: 0 0 4px; line-height: 1.5; }
  .lbl { color: #0c2a5e; }
  .assess { margin-top: 20px; }
  .note { color: #d01e23; font-weight: 700; font-size: 14px; margin: 0; }
  .crit { margin-top: 6px; padding-left: 12px; border-left: 2px solid #fecaca; color: #4b5563; font-size: 11.5px; }
  .crit p { margin: 2px 0; }
  hr { border: none; border-top: 1px solid #e5e7eb; margin: 28px 0; }
</style></head><body>
  <div class="head">
    <div><div class="kicker">Official Course Syllabus &amp; Teaching Manual</div><h1>${escapeHtml(courseTitle)}</h1></div>
    ${courseCode ? `<span class="code">${escapeHtml(courseCode)}</span>` : ""}
  </div>
  ${phases}
</body></html>`;
}
