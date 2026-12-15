import React, { useState } from "react";
import { View } from "react-native";

import { tapFeedback } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Segmented } from "@/ui";
import { FreeTeacherFinder } from "@/screens/teacher-ops/schedule/FreeTeacherFinder";
import { ScheduleBrowser } from "@/screens/teacher-ops/schedule/ScheduleBrowser";

type Tab = "finder" | "browser";

/**
 * Teacher Schedule (website /teachers/schedule): "Find free teacher" and "All schedules".
 * Both tabs stay mounted once opened, so switching back keeps their filters, as on the website.
 * "Full schedule" on a finder card opens the schedules tab searched for that teacher.
 */
export default function TeacherScheduleScreen() {
  const { c } = useTheme();
  const [tab, setTab] = useState<Tab>("finder");
  const [browserMounted, setBrowserMounted] = useState(false);
  const [browserSearch, setBrowserSearch] = useState({ value: "", nonce: 0 });

  const openBrowser = (search = "") => {
    // A new search remounts the schedules tab with that search filled in
    setBrowserSearch((prev) => ({ value: search, nonce: search ? prev.nonce + 1 : prev.nonce }));
    setBrowserMounted(true);
    setTab("browser");
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Segmented
          value={tab}
          onChange={(next) => {
            tapFeedback();
            if (next === "browser") openBrowser();
            else setTab("finder");
          }}
          options={[
            { value: "finder", label: "Find free teacher", icon: "search" },
            { value: "browser", label: "All schedules", icon: "users" },
          ]}
        />
      </View>
      <View style={{ flex: 1, display: tab === "finder" ? "flex" : "none" }}>
        <FreeTeacherFinder onViewSchedule={(name) => openBrowser(name)} />
      </View>
      {browserMounted ? (
        <View style={{ flex: 1, display: tab === "browser" ? "flex" : "none" }}>
          <ScheduleBrowser key={browserSearch.nonce} initialSearch={browserSearch.value} />
        </View>
      ) : null}
    </View>
  );
}
