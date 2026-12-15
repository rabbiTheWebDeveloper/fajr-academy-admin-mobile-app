import React from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Badge, Card, Icon, IconButton, IconChip, Row, Sheet, Skeleton, T, type IconName, type MIconName } from "@/ui";

interface SectionCardProps {
  icon?: IconName;
  mIcon?: MIconName;
  tone?: Tone;
  title: string;
  /** A small pill beside the title */
  badge?: string;
  badgeTone?: Tone;
  subtitle?: string;
  /** The block's own refresh button (the website gives every block one) */
  onRefresh?: () => void;
  /** While the block is loading, its refresh button turns into a spinner and cannot be pressed (as the website's icon spins and is disabled) */
  refreshing?: boolean;
  /** Extra controls on the right of the heading */
  action?: React.ReactNode;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A dashboard block: a card with an icon, heading and refresh button on top */
export function SectionCard({ icon, mIcon, tone = "primary", title, badge, badgeTone, subtitle, onRefresh, refreshing, action, children, style }: SectionCardProps) {
  const { c } = useTheme();
  return (
    <Card style={[{ gap: 14 }, style]}>
      <Row gap={12} align="flex-start">
        <IconChip icon={icon} mIcon={mIcon} tone={tone} size={40} />
        <View style={{ flex: 1, gap: 3 }}>
          <T variant="title" accessibilityRole="header">
            {title}
          </T>
          {badge ? <Badge label={badge} tone={badgeTone ?? tone} /> : null}
          {subtitle ? (
            <T variant="small" color="muted">
              {subtitle}
            </T>
          ) : null}
        </View>
        {action}
        {onRefresh ? (
          refreshing ? (
            <View accessibilityRole="progressbar" accessibilityLabel={`Refreshing ${title}`} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator size="small" color={c.primary} />
            </View>
          ) : (
            <IconButton icon="refresh-cw" onPress={onRefresh} accessibilityLabel={`Refresh ${title}`} />
          )
        ) : null}
      </Row>
      {children}
    </Card>
  );
}

interface MiniStatProps {
  label: string;
  value: string | number;
  caption?: string;
  tone?: Tone;
  icon?: IconName;
  /** Small text right after the value, e.g. "(64%)" */
  suffix?: string;
  loading?: boolean;
  /** Shows an "i" that explains how the number is worked out (the website shows this on hover) */
  onInfo?: () => void;
}

export interface InfoText {
  title: string;
  body: string;
  formula?: string;
  /** An extra line under the body (e.g. a warning in amber) */
  note?: string;
}

/** How a number is worked out: the website's hover tooltips, opened by tapping the "i" */
export function InfoSheet({ info, onClose }: { info: InfoText | null; onClose: () => void }) {
  const { c } = useTheme();
  return (
    <Sheet visible={!!info} onClose={onClose} title={info?.title}>
      {info ? (
        <>
          <T>{info.body}</T>
          {info.note ? <T color="warning">{info.note}</T> : null}
          {info.formula ? (
            <View style={{ padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt, gap: 2 }}>
              <T variant="label" color="faint">
                Formula
              </T>
              <T variant="mono">{info.formula}</T>
            </View>
          ) : null}
        </>
      ) : null}
    </Sheet>
  );
}

/**
 * A quiet tinted number tile, for the figures inside a block (the big gradient tiles are for the page's headline KPIs).
 * It grows to its grid cell's height, so a tile whose caption wraps does not leave its neighbour shorter.
 */
export function MiniStat({ label, value, caption, tone = "neutral", icon, suffix, loading, onInfo }: MiniStatProps) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ flexGrow: 1, minHeight: 84, padding: 12, borderRadius: radius.md, backgroundColor: t.bg, justifyContent: "space-between", gap: 4 }}>
      <Row justify="space-between" gap={6}>
        <T variant="caption" weight="700" color={t.fg} numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </T>
        {onInfo ? (
          <Pressable onPress={onInfo} hitSlop={14} accessibilityRole="button" accessibilityLabel={`How ${label} is worked out`}>
            <Icon name="info" size={14} color={t.fg} />
          </Pressable>
        ) : icon ? (
          <Icon name={icon} size={14} color={t.fg} />
        ) : null}
      </Row>
      {loading ? (
        <Skeleton width="60%" height={22} />
      ) : (
        <Row gap={6} align="baseline">
          <T variant="h2" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>
            {value}
          </T>
          {suffix ? (
            <T variant="smallStrong" color={t.fg}>
              {suffix}
            </T>
          ) : null}
        </Row>
      )}
      {/* A tile is about 95 dp wide inside on a 360 dp phone: captions such as "Assigned to CRM in-charge" need a second line */}
      {caption ? (
        <T variant="caption" color="muted" numberOfLines={2}>
          {caption}
        </T>
      ) : null}
    </View>
  );
}
