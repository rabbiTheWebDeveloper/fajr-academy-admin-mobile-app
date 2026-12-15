import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Button, Card, IconButton, IconChip, Input, Row, T, type IconName } from "@/ui";
import type { Achievement, Experience, Qualification } from "@/screens/teacher-ops/add/form";

/** One titled card of the form (the website's white section boxes) */
export function FormSection({ title, subtitle, icon, tone = "primary", right, children }: { title: string; subtitle?: string; icon: IconName; tone?: Tone; right?: React.ReactNode; children: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Card padding={0}>
      <Row gap={10} style={{ paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <IconChip icon={icon} tone={tone} size={34} />
        <View style={{ flex: 1 }}>
          <T variant="title">{title}</T>
          {subtitle ? (
            <T variant="caption" color="muted">
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </Row>
      <View style={{ padding: 14, gap: 14 }}>{children}</View>
    </Card>
  );
}

/** A tinted box around one repeatable row, with its remove button */
function EntryBox({ tone, index, onRemove, label, children }: { tone: Tone; index: number; onRemove: () => void; label: string; children: React.ReactNode }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: `${t.solid}33`, backgroundColor: t.bg }}>
      <Row justify="space-between">
        <T variant="label" color="faint">
          {label} {index + 1}
        </T>
        <IconButton icon="trash-2" size={36} color={c.dangerText} onPress={onRemove} accessibilityLabel={`Remove ${label.toLowerCase()} ${index + 1}`} />
      </Row>
      {children}
    </View>
  );
}

function AddRowButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <Button title={title} icon="plus" variant="secondary" size="sm" onPress={onPress} />;
}

function EmptyLine({ text }: { text: string }) {
  return (
    <T variant="small" color="muted" center style={{ paddingVertical: 8 }}>
      {text}
    </T>
  );
}

function update<T>(list: T[], index: number, patch: Partial<T>): T[] {
  const next = [...list];
  next[index] = { ...next[index], ...patch };
  return next;
}

export function QualificationsSection({ items, onChange, onAdd }: { items: Qualification[]; onChange: (items: Qualification[]) => void; onAdd: () => void }) {
  return (
    <FormSection title="Academic Qualifications & Sanad" icon="award" tone="violet" right={<AddRowButton title="Add Row" onPress={onAdd} />}>
      {items.length === 0 ? <EmptyLine text="No qualifications added yet." /> : null}
      {items.map((q, index) => (
        <EntryBox key={index} tone="violet" index={index} label="Qualification" onRemove={() => onChange(items.filter((_, i) => i !== index))}>
          <Input label="Degree / Sanad" value={q.degree} onChangeText={(v) => onChange(update(items, index, { degree: v }))} placeholder="e.g. Hafiz-e-Quran / Ijazaah" />
          <Input label="Institute / Board" value={q.institute} onChangeText={(v) => onChange(update(items, index, { institute: v }))} placeholder="e.g. Al-Azhar / Befaqul Madaris" />
          <Input label="Passing Year" value={q.passingYear} onChangeText={(v) => onChange(update(items, index, { passingYear: v.replace(/[^\d]/g, "") }))} placeholder="2020" keyboardType="number-pad" maxLength={4} />
        </EntryBox>
      ))}
    </FormSection>
  );
}

export function ExperiencesSection({ items, onChange, onAdd }: { items: Experience[]; onChange: (items: Experience[]) => void; onAdd: () => void }) {
  return (
    <FormSection title="Teaching Experience" icon="briefcase" right={<AddRowButton title="Add Experience" onPress={onAdd} />}>
      {items.length === 0 ? <EmptyLine text="No past experience added yet." /> : null}
      {items.map((e, index) => (
        <EntryBox key={index} tone="primary" index={index} label="Experience" onRemove={() => onChange(items.filter((_, i) => i !== index))}>
          <Input label="Institution / Academy" value={e.institute} onChangeText={(v) => onChange(update(items, index, { institute: v }))} placeholder="e.g. Al-Noor Islamic Academy" />
          <Input label="Designation / Role" value={e.position} onChangeText={(v) => onChange(update(items, index, { position: v }))} placeholder="e.g. Senior Tajweed Instructor" />
          <Input label="Duration / Time" value={e.time} onChangeText={(v) => onChange(update(items, index, { time: v }))} placeholder="e.g. 2018 - 2022" />
          <Input
            label="Role summary"
            value={e.description}
            onChangeText={(v) => onChange(update(items, index, { description: v }))}
            placeholder="Brief role summary (e.g. Conducted daily Tajweed classes for adults and children)..."
          />
        </EntryBox>
      ))}
    </FormSection>
  );
}

export function AchievementsSection({ items, onChange, onAdd }: { items: Achievement[]; onChange: (items: Achievement[]) => void; onAdd: () => void }) {
  return (
    <FormSection title="Key Achievements & Awards" icon="award" tone="warning" right={<AddRowButton title="Add Award" onPress={onAdd} />}>
      {items.length === 0 ? <EmptyLine text="No awards or honors recorded." /> : null}
      {items.map((a, index) => (
        <EntryBox key={index} tone="warning" index={index} label="Award" onRemove={() => onChange(items.filter((_, i) => i !== index))}>
          <Input label="Award / Achievement Title" value={a.title} onChangeText={(v) => onChange(update(items, index, { title: v }))} placeholder="e.g. 1st Place National Hifz Competition" />
          <Input label="Year" value={a.year} onChangeText={(v) => onChange(update(items, index, { year: v }))} placeholder="e.g. 2021" />
          <Input label="Context" value={a.description} onChangeText={(v) => onChange(update(items, index, { description: v }))} placeholder="Optional achievement context or issuing institution..." />
        </EntryBox>
      ))}
    </FormSection>
  );
}
