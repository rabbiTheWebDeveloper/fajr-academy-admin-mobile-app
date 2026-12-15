import React, { useMemo } from "react";
import { Pressable, View } from "react-native";

import type { CurriculumModule, Lesson } from "@/screens/academics/courses/types";
import { DEFAULT_ASSESSMENT_NOTE, lessonMatches, lessonTypeMeta } from "@/screens/academics/curriculum/logic";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Card, Checkbox, Icon, IconButton, Row, T, type IconName } from "@/ui";

export interface ModuleCardHandlers {
  onToggle: (modId: string) => void;
  onPhaseMenu: (modId: string) => void;
  onEditPhase: (modId: string) => void;
  onAddLesson: (modId: string) => void;
  onEditLesson: (modId: string, lesId: string) => void;
  onMoveLesson: (modId: string, lesId: string, direction: "up" | "down") => void;
  onToggleFree: (modId: string, lesId: string) => void;
  onToggleAssessments: (modId: string, next: boolean) => void;
}

/** The class card's move-up / move-down buttons */
const ARROW_SIZE = 34;

/** One line of a class card: "• Topic: …" */
function FieldLine({ icon, label, value, iconColor }: { icon: IconName; label: string; value?: string; iconColor: string }) {
  return (
    <Row align="flex-start" gap={8}>
      <Icon name={icon} size={13} color={iconColor} style={{ marginTop: 2 }} />
      <T variant="small" color={value ? "text" : "faint"} numberOfLines={3} style={{ flex: 1 }}>
        <T variant="smallStrong" color="primary">
          {label}:{" "}
        </T>
        {value || "Not set"}
      </T>
    </Row>
  );
}

interface LessonCardProps {
  modId: string;
  lesson: Lesson;
  index: number;
  count: number;
  handlers: ModuleCardHandlers;
}

const LessonCard = React.memo(function LessonCard({ modId, lesson, index, count, handlers }: LessonCardProps) {
  const { c } = useTheme();
  const meta = lessonTypeMeta(lesson.type);
  return (
    <Pressable
      onPress={() => handlers.onEditLesson(modId, lesson.id)}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${lesson.title}`}
      android_ripple={{ color: c.border }}
      style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}
    >
      <View style={{ padding: 10, gap: 8, backgroundColor: c.surfaceAlt }}>
        <Row align="flex-start" gap={8}>
          <Badge label={`Class ${index + 1}`} tone="danger" />
          <T variant="bodyStrong" color="danger" numberOfLines={3} style={{ flex: 1 }}>
            {lesson.title || "Untitled class"}
          </T>
          <Icon name="edit-2" size={14} color={c.textFaint} style={{ marginTop: 3 }} />
        </Row>
        {/* Only the badges wrap; the two move arrows stay together on the right on narrow phones. The arrows are pinned
            to the top so that, when the badges wrap, they sit on the first badge line rather than between the lines;
            the badge block is at least as tall as an arrow and centres a single line, so it still lines up on wide phones */}
        <Row gap={6} align="flex-start">
          <View style={{ flex: 1, minWidth: 0, minHeight: ARROW_SIZE, justifyContent: "center" }}>
            <Row gap={6} wrap>
              <Badge label={meta.label} icon={meta.icon} tone={meta.tone} />
              {lesson.duration ? <Badge label={lesson.duration} icon="clock" tone="neutral" /> : null}
              <Pressable onPress={() => handlers.onToggleFree(modId, lesson.id)} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: !!lesson.isFreePreview }} accessibilityLabel="Free preview for trial students">
                <Badge label={lesson.isFreePreview ? "Free" : "Locked"} icon={lesson.isFreePreview ? "eye" : "lock"} tone={lesson.isFreePreview ? "success" : "neutral"} />
              </Pressable>
            </Row>
          </View>
          <Row gap={6}>
            <IconButton icon="arrow-up" size={ARROW_SIZE} accessibilityLabel="Move class up" disabled={index === 0} onPress={() => handlers.onMoveLesson(modId, lesson.id, "up")} />
            <IconButton icon="arrow-down" size={ARROW_SIZE} accessibilityLabel="Move class down" disabled={index === count - 1} onPress={() => handlers.onMoveLesson(modId, lesson.id, "down")} />
          </Row>
        </Row>
      </View>
      <View style={{ padding: 10, gap: 6 }}>
        <FieldLine icon="bookmark" label="Topic" value={lesson.topic} iconColor={c.primary} />
        <FieldLine icon="target" label={lesson.liveDrillType || "Live Drill"} value={lesson.liveDrill} iconColor={c.success} />
        <FieldLine icon="monitor" label="Portal Task" value={lesson.portalTask} iconColor={c.violet} />
        <FieldLine icon="check-circle" label="Teacher Checkmark" value={lesson.teacherCheckmark} iconColor={c.warning} />
      </View>
    </Pressable>
  );
});

interface ModuleCardProps {
  mod: CurriculumModule;
  index: number;
  expanded: boolean;
  /** The builder's search text; "" shows every class */
  search: string;
  handlers: ModuleCardHandlers;
}

/** One phase of the builder: a collapsible header, its classes, the assessment block and "Add class" */
export const ModuleCard = React.memo(function ModuleCard({ mod, index, expanded, search, handlers }: ModuleCardProps) {
  const { c } = useTheme();
  const lessons = useMemo(() => mod.lessons || [], [mod.lessons]);
  const lessonCount = lessons.length;
  // Keep each class's real position so moving works the same while a search is on
  const shown = useMemo(() => lessons.map((lesson, i) => ({ lesson, i })).filter(({ lesson }) => lessonMatches(lesson, search)), [lessons, search]);
  const assessmentsOn = mod.hasTwoAssessments !== false;

  return (
    <Card padding={0} style={{ overflow: "hidden" }}>
      <Pressable
        onPress={() => handlers.onToggle(mod.id)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        android_ripple={{ color: c.border }}
        style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, backgroundColor: expanded ? c.surfaceAlt : c.surface }}
      >
        <Icon name={expanded ? "chevron-down" : "chevron-right"} size={18} color={c.textMuted} style={{ marginTop: 2 }} />
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Row gap={6} wrap>
            <Badge label={`Phase ${index + 1}`} tone="success" solid />
            {mod.duration ? <Badge label={mod.duration} icon="clock" tone="neutral" /> : null}
            <Badge label={`${lessonCount} ${lessonCount === 1 ? "class" : "classes"}`} tone="neutral" />
          </Row>
          <T variant="bodyStrong" color="success" numberOfLines={3}>
            {mod.title || "Untitled phase"}
          </T>
        </View>
        <IconButton icon="more-vertical" accessibilityLabel={`Actions for phase ${index + 1}`} background={c.surface} onPress={() => handlers.onPhaseMenu(mod.id)} />
      </Pressable>

      {expanded ? (
        <View style={{ padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: c.border }}>
          {shown.length === 0 ? (
            <View style={{ alignItems: "center", gap: 8, paddingVertical: 18, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: c.border }}>
              <T variant="small" color="faint">
                {search && lessonCount > 0 ? "No class in this phase matches your search." : "No classes in this phase yet."}
              </T>
              <Button title="Add First Class" icon="plus" size="sm" variant="secondary" onPress={() => handlers.onAddLesson(mod.id)} />
            </View>
          ) : (
            shown.map(({ lesson, i }) => <LessonCard key={lesson.id} modId={mod.id} lesson={lesson} index={i} count={lessonCount} handlers={handlers} />)
          )}

          <Pressable onPress={() => handlers.onEditPhase(mod.id)} accessibilityRole="button" accessibilityLabel="Edit the phase assessments" style={{ padding: 12, gap: 8, borderRadius: radius.md, borderWidth: 1, borderColor: c.dangerSoft, backgroundColor: c.dangerSoft }}>
            <Row gap={8} align="flex-start">
              <Icon name="award" size={16} color={c.danger} />
              <T variant="smallStrong" color="danger" style={{ flex: 1 }}>
                {DEFAULT_ASSESSMENT_NOTE}
              </T>
              <Icon name="edit-2" size={13} color={c.dangerText} />
            </Row>
            <Checkbox checked={assessmentsOn} onChange={(next) => handlers.onToggleAssessments(mod.id, next)} label="Include Phase Assessment Requirement" />
            {assessmentsOn ? (
              <View style={{ gap: 4 }}>
                <T variant="small" color={mod.formativeAssessment ? "text" : "faint"} numberOfLines={3}>
                  <T variant="smallStrong">1) Formative: </T>
                  {mod.formativeAssessment || "Not set"}
                </T>
                <T variant="small" color={mod.summativeAssessment ? "text" : "faint"} numberOfLines={3}>
                  <T variant="smallStrong">2) Summative: </T>
                  {mod.summativeAssessment || "Not set"}
                </T>
              </View>
            ) : null}
          </Pressable>

          <Button title={`Add New Class to Phase ${index + 1}`} icon="plus" variant="outline" block onPress={() => handlers.onAddLesson(mod.id)} />
        </View>
      ) : null}
    </Card>
  );
});
