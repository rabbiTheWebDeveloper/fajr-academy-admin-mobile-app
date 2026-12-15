// The Daily log's "Show one day" box (the website's date input in attendance-filters.tsx). The kit's DateField opens
// its calendar on today's month; this one always opens on the month on screen, the only month whose days can be picked.
import React, { useState } from "react";
import { Pressable } from "react-native";

import { academyDateKey, formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Calendar, Icon, Row, Sheet, T } from "@/ui";
import { daysInMonth, monthLabel } from "@/screens/hr/lib/attendance-config";

interface Props {
  /** "YYYY-MM": the month on screen */
  month: string;
  /** "YYYY-MM-DD", or "" for the whole month */
  value: string;
  onChange: (dateKey: string) => void;
}

export function DayFilterField({ month, value, onChange }: Props) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const min = `${month}-01`;
  const max = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  const today = academyDateKey();
  const todayInMonth = today >= min && today <= max;

  const pick = (dateKey: string) => {
    onChange(dateKey);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={value ? `Showing ${formatDate(value, "long")}. Tap to choose another day` : "Show one day of the month"}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg }}
      >
        <Icon name="calendar" size={16} color={c.textFaint} />
        <T numberOfLines={1} color={value ? "text" : c.placeholder} style={{ flex: 1 }}>
          {value ? formatDate(value, "weekday") : "Show one day (whole month)"}
        </T>
        <Icon name="chevron-down" size={16} color={c.textFaint} />
      </Pressable>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Show one day"
        subtitle={monthLabel(month)}
        footer={
          value || todayInMonth ? (
            <Row>
              {value ? <Button title="Whole month" variant="secondary" style={{ flex: 1 }} block onPress={() => pick("")} /> : null}
              {todayInMonth ? <Button title="Today" variant="outline" style={{ flex: 1 }} block onPress={() => pick(today)} /> : null}
            </Row>
          ) : undefined
        }
      >
        {/* Held on the month on screen: min and max keep the arrows from leaving it */}
        <Calendar value={value || null} month={month} min={min} max={max} onSelect={pick} />
      </Sheet>
    </>
  );
}
