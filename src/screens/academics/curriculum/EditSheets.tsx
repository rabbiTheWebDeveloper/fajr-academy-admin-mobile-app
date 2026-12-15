import React from "react";

import type { CurriculumModule, Lesson, LessonType, LiveDrillType } from "@/screens/academics/courses/types";
import { LESSON_TYPE_OPTIONS, LIVE_DRILL_OPTIONS } from "@/screens/academics/curriculum/logic";
import { Button, Input, Row, Select, Sheet, Toggle } from "@/ui";

/*
 * The builder's edit sheets. Like the website's inline inputs, every change goes straight into the curriculum
 * on screen (marked unsaved); nothing reaches the server until "Save Curriculum".
 */

/**
 * Fields that are one-line inputs on the website: the box still wraps long text so it can be read on a phone,
 * but the Enter key closes the keyboard instead of adding a line break the website never stores.
 */
const SINGLE_LINE = { multiline: true, submitBehavior: "blurAndSubmit" } as const;

interface LessonEditSheetProps {
  /** The class being edited; null keeps the sheet closed */
  lesson: Lesson | null;
  /** "Class 3 · Phase 2" */
  subtitle?: string;
  onChange: <K extends keyof Lesson>(field: K, value: Lesson[K]) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Every field of one class: title, type, duration, free preview and the four syllabus lines */
export function LessonEditSheet({ lesson, subtitle, onChange, onDelete, onClose }: LessonEditSheetProps) {
  return (
    <Sheet
      visible={!!lesson}
      onClose={onClose}
      full
      title="Edit Class"
      subtitle={subtitle}
      footer={
        <Row>
          <Button title="Delete Class" icon="trash-2" variant="dangerSoft" block style={{ flex: 1 }} onPress={onDelete} />
          <Button title="Done" icon="check" block style={{ flex: 1 }} onPress={onClose} />
        </Row>
      }
    >
      {lesson ? (
        <>
          <Input label="Class Title" value={lesson.title} onChangeText={(text) => onChange("title", text)} placeholder="Class-25: Madd Tabiyi and Madd Leen (1-Alif Stretch)" {...SINGLE_LINE} />
          <Row align="flex-start" gap={12}>
            <Select<LessonType> label="Type" value={lesson.type || "recitation"} options={LESSON_TYPE_OPTIONS} onChange={(value) => onChange("type", value)} containerStyle={{ flex: 1 }} />
            <Input label="Duration" value={lesson.duration || ""} onChangeText={(text) => onChange("duration", text)} placeholder="45m" containerStyle={{ flex: 1 }} />
          </Row>
          <Toggle label={lesson.isFreePreview ? "Free preview" : "Locked"} description="Free preview for trial students" value={!!lesson.isFreePreview} onChange={(next) => onChange("isFreePreview", next)} />
          <Input
            label="• Topic"
            value={lesson.topic || ""}
            onChangeText={(text) => onChange("topic", text)}
            placeholder="e.g. The 3 letters for reading with a 1-Alif stretch (ا, و, ي) and reading Leen letters softly"
            multiline
          />
          <Select<LiveDrillType> label="• Drill line" value={lesson.liveDrillType || "Live Drill"} options={LIVE_DRILL_OPTIONS} onChange={(value) => onChange("liveDrillType", value)} />
          <Input
            label={`• ${lesson.liveDrillType || "Live Drill"}`}
            value={lesson.liveDrill || ""}
            onChangeText={(text) => onChange("liveDrill", text)}
            placeholder='e.g. Showing wave symbol ( ~ ) on screen: "Our spaceship will give a really long stretch (3-4s)"'
            multiline
          />
          <Input
            label="• Portal Task"
            value={lesson.portalTask || ""}
            onChangeText={(text) => onChange("portalTask", text)}
            placeholder="e.g. Uploading the recorded pronunciation of Madd Tabiyi and Leen words to the portal panel."
            {...SINGLE_LINE}
          />
          <Input
            label="• Teacher Checkmark"
            value={lesson.teacherCheckmark || ""}
            onChangeText={(text) => onChange("teacherCheckmark", text)}
            placeholder='e.g. The teacher will give "Done" on the portal after seeing the correct measurement of 1 Alif.'
            {...SINGLE_LINE}
          />
        </>
      ) : null}
    </Sheet>
  );
}

interface PhaseEditSheetProps {
  /** The phase being edited; null keeps the sheet closed */
  mod: CurriculumModule | null;
  index: number;
  onChange: <K extends keyof CurriculumModule>(field: K, value: CurriculumModule[K]) => void;
  onClose: () => void;
}

/** A phase's title, duration and assessment requirement */
export function PhaseEditSheet({ mod, index, onChange, onClose }: PhaseEditSheetProps) {
  const assessmentsOn = mod ? mod.hasTwoAssessments !== false : true;
  return (
    <Sheet visible={!!mod} onClose={onClose} full title={`Edit Phase ${index + 1}`} footer={<Button title="Done" icon="check" block onPress={onClose} />}>
      {mod ? (
        <>
          <Input label="Phase Title" value={mod.title} onChangeText={(text) => onChange("title", text)} placeholder="Phase Title (e.g. Phase 5: Madd or Long Pronunciation (Class 25–27))" {...SINGLE_LINE} />
          <Input label="Duration" icon="clock" value={mod.duration || ""} onChangeText={(text) => onChange("duration", text)} placeholder="3 Classes" />
          <Toggle label="Include Phase Assessment Requirement" description="Two assessments must be 1) Formative 2) Summative" value={assessmentsOn} onChange={(next) => onChange("hasTwoAssessments", next)} />
          {assessmentsOn ? (
            <>
              <Input
                label="1) Formative Assessment Criteria"
                value={mod.formativeAssessment || ""}
                onChangeText={(text) => onChange("formativeAssessment", text)}
                placeholder="e.g. Live drills & weekly audio upload evaluation"
                {...SINGLE_LINE}
              />
              <Input
                label="2) Summative Assessment Criteria"
                value={mod.summativeAssessment || ""}
                onChangeText={(text) => onChange("summativeAssessment", text)}
                placeholder="e.g. Final phase oral exam assessing child's fluency"
                {...SINGLE_LINE}
              />
            </>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}
