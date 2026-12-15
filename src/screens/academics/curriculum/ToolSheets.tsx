import React, { useMemo } from "react";
import { Pressable, View } from "react-native";

import type { CurriculumModule } from "@/screens/academics/courses/types";
import type { BulkMode } from "@/screens/academics/curriculum/logic";
import { CURRICULUM_TEMPLATES, SAMPLE_PASTE_TEXT } from "@/screens/academics/curriculum/templates";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Icon, Input, Row, Segmented, Select, Sheet, T } from "@/ui";

interface BulkPasteSheetProps {
  visible: boolean;
  modules: CurriculumModule[];
  mode: BulkMode;
  onModeChange: (mode: BulkMode) => void;
  /** "new" or a phase id */
  target: string;
  onTargetChange: (target: string) => void;
  text: string;
  onTextChange: (text: string) => void;
  onApply: () => void;
  onClose: () => void;
}

/** "Smart Paste": turns syllabus text laid out like the source document into phases and classes */
export function BulkPasteSheet({ visible, modules, mode, onModeChange, target, onTargetChange, text, onTextChange, onApply, onClose }: BulkPasteSheetProps) {
  const targets = useMemo(() => [{ value: "new", label: "+ Create as New Phase(s)" }, ...modules.map((m, idx) => ({ value: m.id, label: `Phase ${idx + 1}: ${m.title}` }))], [modules]);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title="Smart Image-Wise Curriculum Parser"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
          <Button title="Parse & Add" icon="zap" variant="success" block style={{ flex: 1 }} disabled={!text.trim()} onPress={onApply} />
        </Row>
      }
    >
      <T variant="small" color="muted">
        Paste your syllabus text exactly like your image document. The smart parser picks out{" "}
        <T variant="smallStrong">Phases, Classes, Topics, Live Drills, Online Teaching Guides, Portal Tasks</T> and <T variant="smallStrong">Assessments</T>.
      </T>
      <Segmented<BulkMode>
        value={mode}
        onChange={onModeChange}
        options={[
          { value: "smart", label: "Smart Image-Wise" },
          { value: "simple", label: "One-Per-Line" },
        ]}
      />
      <Button
        title="Load Image Sample Text"
        icon="file-text"
        variant="ghost"
        size="sm"
        onPress={() => {
          onModeChange("smart");
          onTextChange(SAMPLE_PASTE_TEXT);
        }}
      />
      <Select label="Target Location" value={target} options={targets} onChange={onTargetChange} />
      <Input
        label="Syllabus Content"
        value={text}
        onChangeText={onTextChange}
        placeholder="Paste Phase, Class-XX, Topic, Live Drill, Portal Task, Teacher Checkmark..."
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        numberOfLines={10}
      />
    </Sheet>
  );
}

interface TemplatesSheetProps {
  visible: boolean;
  onPick: (key: string) => void;
  onClose: () => void;
}

/** "Templates": the ready-made Islamic syllabus presets */
export function TemplatesSheet({ visible, onPick, onClose }: TemplatesSheetProps) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Islamic Syllabus Presets" subtitle="1-tap populate image-formatted curriculums">
      {Object.entries(CURRICULUM_TEMPLATES).map(([key, template]) => (
        <Pressable
          key={key}
          onPress={() => onPick(key)}
          accessibilityRole="button"
          android_ripple={{ color: c.border }}
          style={{ padding: 14, gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}
        >
          <Row justify="space-between" align="flex-start" gap={8}>
            <Row gap={8} style={{ flex: 1 }}>
              <Icon name="star" size={15} color={c.success} />
              <T variant="bodyStrong" style={{ flex: 1 }}>
                {template.name}
              </T>
            </Row>
            <Badge label={template.tag} tone="success" />
          </Row>
          <T variant="small" color="muted">
            {template.description}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <T variant="caption" color="faint">
              {template.modules.length} {template.modules.length === 1 ? "phase" : "phases"} · {template.modules.reduce((sum, m) => sum + m.lessons.length, 0)} classes
            </T>
          </View>
        </Pressable>
      ))}
    </Sheet>
  );
}
