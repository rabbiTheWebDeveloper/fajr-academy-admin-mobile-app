import React from "react";
import { View } from "react-native";

import type { CurriculumModule } from "@/screens/academics/courses/types";
import { DEFAULT_ASSESSMENT_NOTE, drillLabel } from "@/screens/academics/curriculum/logic";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Card, Divider, Row, T } from "@/ui";

function Bullet({ label, value }: { label: string; value: string }) {
  return (
    <Row align="flex-start" gap={8}>
      <T variant="body" color="muted">
        •
      </T>
      <T variant="body" style={{ flex: 1 }} selectable>
        <T variant="bodyStrong" color="primary">
          {label}:{" "}
        </T>
        {value}
      </T>
    </Row>
  );
}

/** The "Image / Syllabus View": the curriculum laid out like the printed syllabus document */
export function DocumentView({ title, code, modules }: { title: string; code?: string; modules: CurriculumModule[] }) {
  const { c } = useTheme();
  return (
    <Card padding={18} style={{ gap: 18 }}>
      <View style={{ gap: 6, paddingBottom: 12, borderBottomWidth: 2, borderBottomColor: c.success }}>
        <T variant="label" color="success">
          Official Course Syllabus & Teaching Manual
        </T>
        <T variant="h2">{title}</T>
        {code ? <Badge label={code} tone="success" /> : null}
      </View>

      {modules.map((mod, modIdx) => (
        <View key={mod.id} style={{ gap: 14 }}>
          <T variant="title" color="success" center style={{ textDecorationLine: "underline" }}>
            {mod.title || `Phase ${modIdx + 1}: Pronunciation Foundations`}
          </T>

          {(mod.lessons || []).map((les, lesIdx) => (
            <View key={les.id} style={{ gap: 6 }}>
              <T variant="bodyStrong" color="danger">
                {les.title || `Class-${lesIdx + 1}: Learning Topic`}
              </T>
              {les.topic ? <Bullet label="Topic" value={les.topic} /> : null}
              {les.liveDrill ? <Bullet label={drillLabel(les, lesIdx)} value={les.liveDrill} /> : null}
              {les.portalTask ? <Bullet label="Portal Task" value={les.portalTask} /> : null}
              {les.teacherCheckmark ? <Bullet label="Teacher Checkmark" value={les.teacherCheckmark} /> : null}
              {/* Older curriculums kept a plain description instead of the four lines */}
              {!les.topic && !les.liveDrill && !les.portalTask && les.description ? <Bullet label="Lesson Overview" value={les.description} /> : null}
            </View>
          ))}

          {mod.hasTwoAssessments !== false ? (
            <View style={{ gap: 6, paddingTop: 4 }}>
              <T variant="bodyStrong" color="danger">
                {mod.assessmentNote || DEFAULT_ASSESSMENT_NOTE}
              </T>
              {mod.formativeAssessment || mod.summativeAssessment ? (
                <View style={{ gap: 3, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: c.dangerSoft }}>
                  {mod.formativeAssessment ? (
                    <T variant="small" color="muted">
                      <T variant="smallStrong">1) Formative: </T>
                      {mod.formativeAssessment}
                    </T>
                  ) : null}
                  {mod.summativeAssessment ? (
                    <T variant="small" color="muted">
                      <T variant="smallStrong">2) Summative: </T>
                      {mod.summativeAssessment}
                    </T>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          {modIdx < modules.length - 1 ? <Divider style={{ marginTop: 8 }} /> : null}
        </View>
      ))}
    </Card>
  );
}
