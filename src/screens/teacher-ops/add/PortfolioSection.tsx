import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { openExternal } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Badge, Button, Chip, Field, Icon, Input, Row, T } from "@/ui";
import type { CategoryProgress } from "@/screens/teacher-ops/lib/teacher-profile-helper";
import { SUGGESTED_EXPERTISE } from "@/screens/teacher-ops/lib/teacher-profile-helper";
import { FormSection } from "@/screens/teacher-ops/add/sections";

interface Props {
  headline: string;
  url: string;
  urlError?: string;
  impact: string;
  expertise: string[];
  progress: CategoryProgress;
  onHeadline: (value: string) => void;
  onUrl: (value: string) => void;
  onImpact: (value: string) => void;
  onExpertise: (tags: string[]) => void;
}

function progressTone(pct: number): Tone {
  if (pct >= 80) return "success";
  if (pct >= 50) return "warning";
  return "violet";
}

/** "Public Portfolio & Credentials": headline, link, expertise tags and teaching impact */
export function PortfolioSection({ headline, url, urlError, impact, expertise, progress, onHeadline, onUrl, onImpact, onExpertise }: Props) {
  const { c } = useTheme();
  const [tagInput, setTagInput] = useState("");

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !expertise.includes(tag)) {
      onExpertise([...expertise, tag]);
      setTagInput("");
    }
  };
  const removeTag = (tag: string) => onExpertise(expertise.filter((t) => t !== tag));
  const toggleSuggestion = (tag: string) => (expertise.includes(tag) ? removeTag(tag) : onExpertise([...expertise, tag]));

  return (
    <FormSection title="Public Portfolio & Credentials" subtitle="Visible to students and parents on the public Teacher Directory & faculty profiles." icon="star" tone="violet">
      <Badge label={`${progress.done} / ${progress.total} filled (${progress.pct}%)`} tone={progressTone(progress.pct)} />

      <Input
        label="Portfolio Headline / Professional Tagline"
        icon="zap"
        value={headline}
        onChangeText={onHeadline}
        placeholder="e.g. Certified Sanad Holder & 10+ Years Tajweed Reciter"
        hint={headline ? undefined : "Appears as the prominent tagline under teacher's name."}
      />
      {headline ? (
        <View style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.violetSoft, gap: 2 }}>
          <T variant="caption" color="violet" weight="700">
            Live Preview
          </T>
          <T variant="small" style={{ fontStyle: "italic" }} numberOfLines={2}>
            “{headline}”
          </T>
        </View>
      ) : null}

      <Input
        label="Portfolio / Sanad Website URL"
        icon="globe"
        value={url}
        onChangeText={onUrl}
        error={urlError}
        placeholder="https://fajracademy.com/portfolio/... or LinkedIn / YouTube"
        hint="Personal website, LinkedIn, research portfolio, or recitation video link."
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        right={
          url ? (
            <Pressable onPress={() => void openExternal(url.startsWith("http") ? url : `https://${url}`)} hitSlop={8} accessibilityRole="link" accessibilityLabel="Test link">
              <Row gap={4}>
                <Text style={{ color: c.primaryText, fontSize: 12, fontWeight: "700" }}>Test Link</Text>
                <Icon name="external-link" size={13} color={c.primaryText} />
              </Row>
            </Pressable>
          ) : undefined
        }
      />

      <Field label="Key Areas of Expertise">
        <Row justify="space-between">
          <Badge label={`${expertise.length} specialties added`} tone="violet" />
        </Row>
        <Row gap={8} align="flex-start">
          <Input
            value={tagInput}
            onChangeText={setTagInput}
            placeholder="e.g. Tajweed Rules, Makharij, Hifz"
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={addTag}
            containerStyle={{ flex: 1 }}
          />
          <Button title="Add Tag" onPress={addTag} style={{ height: 46 }} />
        </Row>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, minHeight: 40, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}>
          {expertise.length === 0 ? (
            <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
              No expertise tags added yet. Type above or choose from popular suggestions below.
            </T>
          ) : (
            expertise.map((tag) => (
              <View key={tag} style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 10, paddingRight: 4, height: 32, borderRadius: radius.pill, borderWidth: 1, borderColor: `${c.violet}55`, backgroundColor: c.surface }}>
                <Text style={{ color: c.violetText, fontSize: 12, fontWeight: "700" }}>{tag}</Text>
                <Pressable onPress={() => removeTag(tag)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${tag}`} style={{ padding: 4 }}>
                  <Icon name="x" size={13} color={c.textMuted} />
                </Pressable>
              </View>
            ))
          )}
        </View>
        <T variant="label" color="faint" style={{ marginTop: 4 }}>
          Quick add popular suggestions
        </T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {SUGGESTED_EXPERTISE.map((tag) => {
            const added = expertise.includes(tag);
            return <Chip key={tag} label={tag} icon={added ? "check" : "plus"} selected={added} onPress={() => toggleSuggestion(tag)} />;
          })}
        </View>
      </Field>

      <Input
        label="Teaching Philosophy & Impact"
        value={impact}
        onChangeText={onImpact}
        multiline
        placeholder="Describe instructor's methodology, student tarbiyah approach, Hifz retention rate, or track record..."
        hint="E.g. “Over 6 years, mentored 200+ students in Tajweed, with 25 graduating full Quran Hifz with connected Sanad.”"
      />
    </FormSection>
  );
}
