import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { cellText, formatGenerated, isNegative, isNumericColumn, type Cell, type ReportDoc, type ReportSection } from "@/screens/accounts/lib/reportDoc";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Icon, T, type ScrollViewRef } from "@/ui";

/** Mirrors the website's ReportView.tsx: a report laid out like the printed page (letterhead, summary, tables, sign-off). */

function Value({ cell, strong, numeric }: { cell: Cell; strong?: boolean; numeric?: boolean }) {
  return (
    <T variant={strong ? "smallStrong" : "small"} color={isNegative(cell) ? "danger" : "text"} weight={strong ? "800" : undefined} style={{ textAlign: numeric ? "right" : "left" }} numberOfLines={2}>
      {cellText(cell, "screen")}
    </T>
  );
}

export function ReportView({ doc }: { doc: ReportDoc }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 18 }}>
      <View style={{ gap: 4, borderBottomWidth: 2, borderBottomColor: c.primary, paddingBottom: 12 }}>
        <T variant="label" color="primary">
          Fajr Academy
        </T>
        <T variant="h2">{doc.title}</T>
        <T variant="bodyStrong" color="muted">
          {doc.periodLabel}
        </T>
        <T variant="caption" color="faint">
          Generated {formatGenerated(doc.generatedAt)} · Amounts in Bangladeshi Taka (BDT)
        </T>
      </View>

      {doc.notes.length > 0 ? (
        <View style={{ gap: 2 }}>
          {doc.notes.map((note) => (
            <T key={note} variant="caption" color="muted">
              {note}
            </T>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {doc.summary.map((s) => (
          <View
            key={s.label}
            style={{ width: "48%", flexGrow: 1, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, borderColor: s.emphasis ? c.primary : c.border, backgroundColor: s.emphasis ? c.primarySoft : c.surfaceAlt }}
          >
            <T variant="label" color="muted" numberOfLines={1}>
              {s.label}
            </T>
            <T variant="title" color={isNegative(s.value) ? "danger" : "text"} numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 2 }}>
              {cellText(s.value, "screen")}
            </T>
          </View>
        ))}
      </View>

      {doc.sections.map((section) => (
        <SectionTable key={section.heading} section={section} />
      ))}

      <View style={{ gap: 28, paddingTop: 4 }}>
        <T variant="caption" color="muted">
          {doc.footnote}
        </T>
        <View style={{ flexDirection: "row", gap: 14 }}>
          {["Prepared by", "Checked by", "Approved by"].map((label) => (
            <View key={label} style={{ flex: 1, borderTopWidth: 1, borderTopColor: c.borderStrong, paddingTop: 4 }}>
              <T variant="caption" color="muted">
                {label}
              </T>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const FIRST_COL = 156;
const NUM_COL = 118;
const widthOf = (i: number) => (i === 0 ? FIRST_COL : NUM_COL);

/**
 * A report table: many numeric columns, so it scrolls sideways. On a narrow phone the visible part can end exactly
 * at a column edge, so nothing would show there is more: while columns are off to the right, a "N more" button by
 * the heading says so (and brings the next one in), and the scroll bar stays visible on Android.
 */
function SectionTable({ section }: { section: ReportSection }) {
  const { c } = useTheme();
  const cellStyle = (i: number) => ({ width: widthOf(i), paddingHorizontal: 10, paddingVertical: 8, justifyContent: "center" as const });
  // The right edge of each column, from the table's left edge
  const edges = useMemo(() => {
    let right = 0;
    return section.columns.map((_col, i) => (right += widthOf(i)));
  }, [section.columns]);
  const tableWidth = edges[edges.length - 1] ?? 0;

  const scrollRef = useRef<ScrollViewRef>(null);
  // Scrolling only moves a ref; the table re-renders only when the number of hidden columns changes
  const scrollX = useRef(0);
  const [viewport, setViewport] = useState(0);
  const [hidden, setHidden] = useState(0);
  const overflows = viewport > 0 && tableWidth > viewport + 1;

  /** The columns not fully in view on the right, counted again on every scroll, resize and change of columns */
  const measure = useCallback(() => {
    if (viewport <= 0) return;
    const visibleTo = scrollX.current + viewport + 1;
    setHidden(edges.filter((right) => right > visibleTo).length);
  }, [edges, viewport]);
  useEffect(measure, [measure]);

  /** Scrolls just far enough to show the first column that is cut off on the right */
  const showNext = () => {
    const next = edges.find((right) => right > scrollX.current + viewport + 1);
    if (next !== undefined) scrollRef.current?.scrollTo({ x: next - viewport, animated: true });
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T variant="title" style={{ flex: 1 }}>
          {section.heading}
        </T>
        {hidden > 0 ? (
          <Pressable
            onPress={showNext}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`${hidden} more ${hidden === 1 ? "column" : "columns"} to the right. Show the next one`}
            style={{ minHeight: 34, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: c.primarySoft }}
          >
            <T variant="smallStrong" color="primary">
              {hidden} more {hidden === 1 ? "column" : "columns"}
            </T>
            <Icon name="chevrons-right" size={14} color={c.primary} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, overflow: "hidden" }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={overflows}
          persistentScrollbar={overflows}
          scrollEventThrottle={32}
          onScroll={(e) => {
            scrollX.current = e.nativeEvent.contentOffset.x;
            measure();
          }}
          onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
        >
          <View style={{ minWidth: tableWidth }}>
            <View style={{ flexDirection: "row", backgroundColor: c.surfaceAlt }}>
              {section.columns.map((col, i) => (
                <View key={`${col.label}-${i}`} style={cellStyle(i)}>
                  <T variant="caption" color="muted" weight="800" style={{ textAlign: isNumericColumn(col) ? "right" : "left", textTransform: "uppercase" }} numberOfLines={2}>
                    {col.label}
                  </T>
                </View>
              ))}
            </View>
            {section.rows.length === 0 ? (
              <View style={{ width: tableWidth, paddingVertical: 18, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: c.border }}>
                <T variant="small" color="muted">
                  {section.emptyText ?? "No data."}
                </T>
              </View>
            ) : (
              section.rows.map((row, r) => (
                <View key={r} style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: c.border }}>
                  {row.map((cell, i) => (
                    <View key={i} style={cellStyle(i)}>
                      <Value cell={cell} numeric={isNumericColumn(section.columns[i])} />
                    </View>
                  ))}
                </View>
              ))
            )}
            {section.total ? (
              <View style={{ flexDirection: "row", borderTopWidth: 2, borderTopColor: c.borderStrong, backgroundColor: c.surfaceAlt }}>
                {section.total.map((cell, i) => (
                  <View key={i} style={cellStyle(i)}>
                    <Value cell={cell} strong numeric={isNumericColumn(section.columns[i])} />
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}
