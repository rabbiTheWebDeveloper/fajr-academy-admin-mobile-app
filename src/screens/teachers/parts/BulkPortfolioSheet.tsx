import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Checkbox, Icon, IconChip, ProgressBar, Row, Sheet, T, type IconName } from "@/ui";

export type BulkScope = "all" | "filtered";
export type BulkFormat = "booklet" | "zip";

export interface BulkProgress {
  current: number;
  total: number;
  label: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Every teacher on record; null while it is being counted or when counting failed */
  totalCount: number | null;
  /** Why the all-teachers count failed ("" when it did not) */
  countError: string;
  onRetryCount: () => void;
  /** Teachers matching the search and filters on screen */
  filteredCount: number;
  hasActiveFilters: boolean;
  loading: boolean;
  progress: BulkProgress | null;
  onDownload: (options: { scope: BulkScope; format: BulkFormat; includeCover: boolean }) => void;
}

function Choice({ selected, disabled, icon, title, subtitle, badge, onPress, children }: { selected: boolean; disabled?: boolean; icon: IconName; title: string; subtitle: string; badge?: string; onPress: () => void; children?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !!disabled }}
      style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: radius.md, borderWidth: selected ? 2 : 1, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surface, opacity: disabled ? 0.5 : 1 }}
    >
      <IconChip icon={icon} tone={selected ? "primary" : "neutral"} size={36} />
      <View style={{ flex: 1, gap: 4 }}>
        <Row justify="space-between" gap={8}>
          <T variant="bodyStrong" style={{ flex: 1 }}>
            {title}
          </T>
          {selected ? <Icon name="check" size={16} color={c.primary} /> : null}
        </Row>
        <T variant="small" color="muted">
          {subtitle}
        </T>
        {badge ? <Badge label={badge} tone={selected ? "primary" : "neutral"} /> : null}
        {children}
      </View>
    </Pressable>
  );
}

/** "Download Faculty Portfolios (PDF)": all or filtered teachers, as one booklet or a ZIP of single PDFs */
export function BulkPortfolioSheet({ visible, onClose, totalCount, countError, onRetryCount, filteredCount, hasActiveFilters, loading, progress, onDownload }: Props) {
  const [scope, setScope] = useState<BulkScope>("all");
  const [format, setFormat] = useState<BulkFormat>("booklet");
  const [includeCover, setIncludeCover] = useState(true);

  useEffect(() => {
    if (visible) setScope(hasActiveFilters && filteredCount > 0 ? "filtered" : "all");
  }, [visible, hasActiveFilters, filteredCount]);

  // null when the whole roster is not counted (yet): the download fetches every teacher itself, so it stays available
  const count = scope === "filtered" ? filteredCount : totalCount;
  const countFailed = totalCount === null && !!countError;
  const pct = progress && progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : progress?.current ? 100 : 0;

  return (
    <Sheet
      visible={visible}
      onClose={loading ? () => undefined : onClose}
      title="Download Faculty Portfolios (PDF)"
      subtitle="Official faculty credential dossiers with photos, sanads & qualifications"
      full
      footer={
        <>
          <T variant="small" color="muted" center>
            {count === null ? "Ready to generate the portfolio of every teacher on record" : `Ready to generate ${count} teacher portfolio${count === 1 ? "" : "s"}`}
          </T>
          <Row>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={loading} onPress={onClose} />
            {/* A short label so it fits half a 360dp footer; the chosen format is the selected card above */}
            <Button
              title={loading ? "Processing..." : "Download"}
              accessibilityLabel={format === "booklet" ? "Download booklet" : "Download ZIP"}
              icon="download"
              style={{ flex: 1 }}
              block
              loading={loading}
              disabled={count === 0}
              onPress={() => onDownload({ scope, format, includeCover })}
            />
          </Row>
        </>
      }
    >
      <T variant="label" color="muted">
        1. Select faculty scope
      </T>
      <Choice
        selected={scope === "all"}
        disabled={loading}
        icon="users"
        title="All Faculty"
        subtitle="Entire registered roster"
        badge={totalCount !== null ? `${totalCount.toLocaleString("en-US")} teachers` : countFailed ? undefined : "Counting…"}
        onPress={() => setScope("all")}
      >
        {countFailed ? (
          <Row wrap gap={8}>
            <Badge label="Could not count the teachers" tone="danger" icon="alert-circle" />
            <Button title="Retry" icon="refresh-cw" variant="ghost" size="sm" disabled={loading} onPress={onRetryCount} />
          </Row>
        ) : null}
      </Choice>
      <Choice selected={scope === "filtered"} disabled={loading || filteredCount === 0} icon="filter" title="Current Filtered" subtitle="Matches current search/filter" badge={`${filteredCount.toLocaleString("en-US")} teachers`} onPress={() => setScope("filtered")} />

      <T variant="label" color="muted">
        2. Choose output format
      </T>
      <Choice
        selected={format === "booklet"}
        disabled={loading}
        icon="book-open"
        title="Consolidated Dossier Booklet (Single PDF)"
        subtitle="One institutional booklet with an Executive Cover Page, Faculty Directory Index, and full verified dossiers. Best for board review and archiving."
        badge="Recommended"
        onPress={() => setFormat("booklet")}
      >
        {format === "booklet" ? <Checkbox checked={includeCover} disabled={loading} onChange={setIncludeCover} label="Include Executive Cover Page & Directory Index Table" /> : null}
      </Choice>
      <Choice selected={format === "zip"} disabled={loading} icon="archive" title="ZIP Archive (Individual PDF for Each Teacher)" subtitle="Standalone PDF files named by Faculty ID and Name, packed into one .zip archive." onPress={() => setFormat("zip")} />

      {loading ? (
        <View style={{ gap: 8 }}>
          <Row justify="space-between" gap={8}>
            <T variant="smallStrong" color="primary" style={{ flex: 1 }} numberOfLines={2}>
              {progress?.label || "Compiling verified portfolio documents..."}
            </T>
            {progress && progress.total > 0 ? (
              <T variant="mono" color="primary">
                {progress.current} / {progress.total} ({pct}%)
              </T>
            ) : null}
          </Row>
          <ProgressBar value={Math.max(5, pct)} />
          <T variant="caption" color="muted">
            Please keep the app open while the credentials are rendered.
          </T>
        </View>
      ) : null}

      <Banner tone="success" icon="shield" message="All generated PDFs include official Fajr Academy registrar stamps, verified security codes, and complete qualification transcripts." />
    </Sheet>
  );
}
