import React, { useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";

import { LEVEL_LABELS, LEVEL_TONES, STATUS_TONES, curriculumCounts, type Course } from "@/screens/academics/courses/types";
import { useTheme } from "@/theme/ThemeContext";
import { gradients, radius, type Tone } from "@/theme/palette";
import { Badge, Card, Divider, Icon, IconButton, Row, T } from "@/ui";

// The kit fills a solid neutral badge with the muted text colour, which in dark mode is a light grey too pale for the
// badge's white label. Slate-600, the slate gradient's first stop (made to carry white text), reads in both themes.
const NEUTRAL_SOLID_FILL = { backgroundColor: gradients.slate[0] } as const;
const solidFill = (tone: Tone) => (tone === "neutral" ? NEUTRAL_SOLID_FILL : undefined);

interface CourseCardProps {
  course: Course;
  onMenu: (course: Course) => void;
  onCurriculum: (course: Course) => void;
  onStudents: (course: Course) => void;
}

/** One course: thumbnail with its status and level, the curriculum summary and the enrolled count */
export const CourseCard = React.memo(function CourseCard({ course, onMenu, onCurriculum, onStudents }: CourseCardProps) {
  const { c } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const { modules, lessons } = curriculumCounts(course);
  const levelTone: Tone = LEVEL_TONES[course.level ?? ""] ?? "neutral";
  const statusTone: Tone = STATUS_TONES[course.status ?? ""] ?? "neutral";

  useEffect(() => setImageFailed(false), [course.thumbnail]);

  return (
    <Card padding={0} style={{ overflow: "hidden" }}>
      <View style={{ height: 150, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
        {course.thumbnail && !imageFailed ? (
          <Image source={{ uri: course.thumbnail }} onError={() => setImageFailed(true)} resizeMode="cover" style={{ width: "100%", height: "100%" }} accessibilityLabel={course.title} />
        ) : (
          <Icon name="book-open" size={44} color={c.primary} style={{ opacity: 0.45 }} />
        )}

        {!course.isActive ? (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.overlay, alignItems: "center", justifyContent: "center" }}>
            {/* Badge pins itself to the start by default, which beats the overlay's centring */}
            <Badge label="Inactive" tone="neutral" solid style={[{ alignSelf: "center" }, NEUTRAL_SOLID_FILL]} />
          </View>
        ) : null}

        <View style={{ position: "absolute", top: 10, left: 10 }}>
          <Badge label={LEVEL_LABELS[course.level ?? ""] || course.level || "Course"} tone={levelTone} solid style={solidFill(levelTone)} />
        </View>
        <View style={{ position: "absolute", top: 10, right: 10 }}>
          <Badge label={course.status || "draft"} tone={statusTone} solid style={solidFill(statusTone)} />
        </View>
      </View>

      <View style={{ padding: 14, gap: 8 }}>
        <Row justify="space-between" align="flex-start" gap={8}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            {course.courseId ? (
              <T variant="mono" color="primary">
                {course.courseId}
              </T>
            ) : null}
            <T variant="title" numberOfLines={2}>
              {course.title}
            </T>
          </View>
          <IconButton icon="more-vertical" accessibilityLabel={`Actions for ${course.title}`} background={c.surfaceAlt} onPress={() => onMenu(course)} />
        </Row>

        <T variant="small" color="muted" numberOfLines={2}>
          {course.description || "No description."}
        </T>

        <Pressable
          onPress={() => onCurriculum(course)}
          accessibilityRole="button"
          accessibilityLabel="View or edit curriculum"
          android_ripple={{ color: c.border }}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 42, paddingHorizontal: 10, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}
        >
          <Icon name="layers" size={15} color={c.violet} />
          <T variant="smallStrong">Curriculum:</T>
          {modules > 0 ? (
            <T variant="small" color="muted" style={{ flex: 1 }} numberOfLines={1}>
              <T variant="smallStrong">{modules}</T> {modules === 1 ? "mod" : "mods"} • <T variant="smallStrong">{lessons}</T> {lessons === 1 ? "lesson" : "lessons"}
            </T>
          ) : (
            <T variant="smallStrong" color="warning" style={{ flex: 1 }} numberOfLines={1}>
              + Add Curriculum
            </T>
          )}
          <T variant="caption" color="violet">
            Edit
          </T>
          <Icon name="chevron-right" size={14} color={c.violet} />
        </Pressable>

        <Divider />

        <Row justify="space-between" gap={8}>
          <Pressable onPress={() => onStudents(course)} accessibilityRole="button" accessibilityLabel="View assigned students" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40 }}>
            <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
              <Icon name="users" size={14} color={c.primary} />
            </View>
            <T variant="bodyStrong">{course.enrolledCount ?? 0}</T>
            <T variant="small" color="muted">
              enrolled
            </T>
          </Pressable>

          <Row gap={5} style={{ flexShrink: 1 }}>
            <Icon name="globe" size={13} color={c.textFaint} />
            <T variant="small" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {course.language || "English"}
            </T>
          </Row>

          <Row gap={5}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: course.isActive ? c.success : c.borderStrong }} />
            <T variant="small" color={course.isActive ? "success" : "faint"}>
              {course.isActive ? "Active" : "Inactive"}
            </T>
          </Row>
        </Row>
      </View>
    </Card>
  );
});
