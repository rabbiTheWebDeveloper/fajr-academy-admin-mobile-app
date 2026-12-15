/**
 * Mirrors the website's CURRICULUM_TEMPLATES and the "Load Image Sample Text" sample in
 * src/app/(dashboard)/courses/CourseCurriculumModal.tsx (copied unchanged).
 */
import type { CurriculumModule } from "@/screens/academics/courses/types";

/* ─── Pre-built Islamic Curriculum Templates ─── */
export const CURRICULUM_TEMPLATES: Record<string, { name: string; tag: string; description: string; modules: CurriculumModule[] }> = {
  phase5_madd: {
    name: "Phase 5: Madd or Long Pronunciation",
    tag: "Image Format",
    description: "Exact syllabus format: Class 25-27 with Topics, Live Drills, Online Teaching Guides, Portal Tasks & Assessments",
    modules: [
      {
        id: "mod-p5",
        title: "Phase 5: Madd or Long Pronunciation (Class 25–27)",
        phaseNumber: "Phase 5",
        classRange: "Class 25–27",
        duration: "3 Classes",
        hasTwoAssessments: true,
        assessmentNote: "Two assessments must be 1) Formative 2) Summative",
        formativeAssessment: "Continuous live drill gesture evaluation & portal audio submission check",
        summativeAssessment: "Oral examination assessing child's fluency in 1-Alif, 3-Alif, and 4-Alif stretch rules",
        lessons: [
          {
            id: "les-p5-25",
            title: "Class-25: Madd Tabiyi and Madd Leen (1-Alif Stretch)",
            classNumber: "Class-25",
            duration: "45 mins",
            type: "recitation",
            topic: "The 3 letters for reading with a 1-Alif stretch (ا, و, ي) and reading Leen letters softly",
            liveDrillType: "Live Drill",
            liveDrill: "Gesturing with the hand to explain the duration of a 1-Alif stretch, and teaching the soft-toned pronunciation without stretch in the case of Leen",
            portalTask: "Uploading the recorded pronunciation of Madd Tabiyi and Leen words to the portal panel.",
            teacherCheckmark: 'The teacher will give "Done" on the portal after seeing the correct measurement of 1 Alif.',
          },
          {
            id: "les-p5-26",
            title: "Class-26: Long Madd (3-Alif Stretch—Muttasil and Munfasil)",
            classNumber: "Class-26",
            duration: "45 mins",
            type: "recitation",
            topic: "Stretching 3 to 4 Alifs when Hamzah comes after a letter of Madd",
            liveDrillType: "Online Teaching Guide",
            liveDrill: 'Showing the wave symbol of Madd ( ~ ) on screen and saying: "If we see this wave, our spaceship will give a really long stretch (3-4 seconds)!"',
            portalTask: "Completing a quiz identifying words with the wave symbol.",
            teacherCheckmark: 'The teacher will do "Approved" after confirming the correct measurement of the long stretch.',
          },
          {
            id: "les-p5-27",
            title: "Class-27: Madd Lazim (4-Alif Stretch)",
            classNumber: "Class-27",
            duration: "50 mins",
            type: "recitation",
            topic: "The rule of the longest stretch when Sukoon or Shaddah comes after a letter of Madd",
            liveDrillType: "Online Teaching Guide",
            liveDrill: 'Sharing examples of heavy Madd Lazim, like the word "الضَّالِّينَ" on screen to confirm a full 4-Alif stretch',
            portalTask: "Recording and submitting audio of 3 words with a 4-Alif stretch.",
            teacherCheckmark: 'The teacher will give "Phase 5 Complete" on the portal after seeing the child\'s fluency in long stretches.',
          },
        ],
      },
    ],
  },
  qaida: {
    name: "Quran Reading & Qaida Foundation",
    tag: "4 Modules",
    description: "Alphabet, Makharij, Harakat, and Stopping signs with full live drills & portal tasks",
    modules: [
      {
        id: "mod-q1",
        title: "Phase 1: Arabic Alphabet & Articulation (Makharij)",
        phaseNumber: "Phase 1",
        classRange: "Class 1–8",
        duration: "2 Weeks",
        hasTwoAssessments: true,
        assessmentNote: "Two assessments must be 1) Formative 2) Summative",
        description: "Foundations of Arabic letters, throat and tongue articulation points",
        lessons: [
          {
            id: "les-q1-1",
            title: "Class-1: Single Letters (Mufradat) & Pronunciation",
            classNumber: "Class-1",
            duration: "40 mins",
            type: "recitation",
            topic: "Pronouncing the 29 single letters clearly from their accurate articulation points",
            liveDrillType: "Live Drill",
            liveDrill: "Camera-close drill demonstrating lip shape and tongue placement for Alif, Ba, Ta, Tha",
            portalTask: "Record clear audio of the first 10 letters and submit via student portal",
            teacherCheckmark: 'Teacher verifies audio accuracy and gives "Approved" mark on student dashboard',
            isFreePreview: true,
          },
          {
            id: "les-q1-2",
            title: "Class-2: Throat Letters (Huruf Halqiyyah)",
            classNumber: "Class-2",
            duration: "45 mins",
            type: "recitation",
            topic: "The 6 throat letters (ء ,هـ ,ع ,ح ,غ ,خ) and distinguishing upper, middle, lower throat",
            liveDrillType: "Online Teaching Guide",
            liveDrill: "Hand on throat exercise to feel vocal cord vibration for Ayn vs Hamzah",
            portalTask: "Submit 2-minute recitation clip differentiating Hamzah and Ayn pairs",
            teacherCheckmark: 'Teacher checks throat depth resonance and awards "Done"',
          },
          {
            id: "les-q1-3",
            title: "Class-3: Tongue & Lip Letters (Huruf Lisaaniyyah & Shafawiyyah)",
            classNumber: "Class-3",
            duration: "45 mins",
            type: "recitation",
            topic: "Qaf, Kaf, Jeem, Sheen, Ya, and lip letters (Fa, Waw, Ba, Meem)",
            liveDrillType: "Live Drill",
            liveDrill: "Visual articulation chart pointer drill with rapid responsive student repeats",
            portalTask: "Interactive online quiz matching letters to mouth articulation diagrams",
            teacherCheckmark: "Score verification and teacher approval note on portal",
          },
          {
            id: "les-q1-4",
            title: "Class-4: Compound Letter Combinations (Murakkabat)",
            classNumber: "Class-4",
            duration: "40 mins",
            type: "exercise",
            topic: "Recognizing connected and overlapping letter shapes in Quranic script",
            liveDrillType: "Online Teaching Guide",
            liveDrill: "Highlighter tool on screen identifying head, middle, and tail shapes of joined letters",
            portalTask: "Complete 15-question compound letter identification worksheet",
            teacherCheckmark: 'Teacher reviews submitted worksheet and marks "Phase 1 Complete"',
          },
        ],
      },
      {
        id: "mod-q2",
        title: "Phase 2: Short & Long Vowels (Harakat & Madd)",
        phaseNumber: "Phase 2",
        classRange: "Class 9–16",
        duration: "3 Weeks",
        hasTwoAssessments: true,
        assessmentNote: "Two assessments must be 1) Formative 2) Summative",
        description: "Mastering Fatha, Kasra, Damma and Natural Elongation",
        lessons: [
          {
            id: "les-q2-1",
            title: "Class-9: Harakat Mechanics (Fathah, Kasrah, Dammah)",
            classNumber: "Class-9",
            duration: "45 mins",
            type: "lecture",
            topic: "Opening mouth for Fatha, smiling for Kasra, rounding lips for Damma without stretching",
            liveDrillType: "Live Drill",
            liveDrill: "Visual lip gestures with quick staccato vocal feedback (no dragging)",
            portalTask: "Record 12 short-vowel three-letter words",
            teacherCheckmark: 'Teacher checks zero dragging and marks "Approved"',
          },
          {
            id: "les-q2-2",
            title: "Class-10: Tanween (Double Fathah, Kasrah, Dammah)",
            classNumber: "Class-10",
            duration: "45 mins",
            type: "recitation",
            topic: "The hidden Noon Sakin sound in Tanween (an, in, un)",
            liveDrillType: "Online Teaching Guide",
            liveDrill: "Auditory recognition game: spotting hidden Noon sounds in word endings",
            portalTask: "Submit recorded recitation of 10 Tanween words",
            teacherCheckmark: 'Verified on portal with "Done"',
          },
        ],
      },
    ],
  },
  tajweed: {
    name: "Tajweed & Tilawah Mastery",
    tag: "Advanced",
    description: "Rules of Noon & Meem Sakinah, Mudood elongation, and Sifaat Al-Huroof",
    modules: [
      {
        id: "mod-t1",
        title: "Phase 1: Rules of Noon Sakinah & Tanween",
        phaseNumber: "Phase 1",
        classRange: "Class 1–6",
        duration: "3 Weeks",
        hasTwoAssessments: true,
        assessmentNote: "Two assessments must be 1) Formative 2) Summative",
        lessons: [
          {
            id: "les-t1-1",
            title: "Class-1: Introduction to Izhar Halqi",
            classNumber: "Class-1",
            duration: "45 mins",
            type: "recitation",
            topic: "Clear pronunciation of Noon Sakinah and Tanween before throat letters",
            liveDrillType: "Live Drill",
            liveDrill: "Pointing to throat letters in Surah Al-Falaq and Surah Al-Ikhlas",
            portalTask: "Highlight and record 5 Izhar examples in Juz 30",
            teacherCheckmark: 'Teacher grades audio sample and confirms "Approved"',
            isFreePreview: true,
          },
          {
            id: "les-t1-2",
            title: "Class-2: Idgham with & without Ghunnah",
            classNumber: "Class-2",
            duration: "50 mins",
            type: "recitation",
            topic: "Merging Noon into Yanmoo letters (with nasalization) and Ra/Laam (without)",
            liveDrillType: "Online Teaching Guide",
            liveDrill: "Nasal pinch check to demonstrate Ghunnah vibration in the nasal cavity",
            portalTask: "Submit 2-minute recording comparing Idgham with and without Ghunnah",
            teacherCheckmark: 'Teacher verifies nasal quality and gives "Done"',
          },
        ],
      },
    ],
  },
};

/** The "Load Image Sample Text" text of the Smart Paste dialog */
export const SAMPLE_PASTE_TEXT = `Phase 5: Madd or Long Pronunciation (Class 25–27)

Class-25: Madd Tabiyi and Madd Leen (1-Alif Stretch)
• Topic: The 3 letters for reading with a 1-Alif stretch (ا, و, ي) and reading Leen letters softly
• Live Drill: Gesturing with the hand to explain the duration of a 1-Alif stretch, and teaching the soft-toned pronunciation without stretch in the case of Leen
• Portal Task: Uploading the recorded pronunciation of Madd Tabiyi and Leen words to the portal panel.
• Teacher Checkmark: The teacher will give "Done" on the portal after seeing the correct measurement of 1 Alif.

Class-26: Long Madd (3-Alif Stretch—Muttasil and Munfasil)
• Topic: Stretching 3 to 4 Alifs when Hamzah comes after a letter of Madd
• Online Teaching Guide: Showing the wave symbol of Madd ( ~ ) on screen and saying: "If we see this wave, our spaceship will give a really long stretch (3-4 seconds)!"
• Portal Task: Completing a quiz identifying words with the wave symbol.
• Teacher Checkmark: The teacher will do "Approved" after confirming the correct measurement of the long stretch.

Class-27: Madd Lazim (4-Alif Stretch)
• Topic: The rule of the longest stretch when Sukoon or Shaddah comes after a letter of Madd
• Online Teaching Guide: Sharing examples of heavy Madd Lazim, like the word "الضَّالِّينَ" on screen to confirm a full 4-Alif stretch
• Portal Task: Recording and submitting audio of 3 words with a 4-Alif stretch.
• Teacher Checkmark: The teacher will give "Phase 5 Complete" on the portal after seeing the child's fluency in long stretches.

Two assessments must be 1) Formative 2) Summative`;
