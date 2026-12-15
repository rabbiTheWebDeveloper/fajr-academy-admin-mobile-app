import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { openExternal } from "@/lib/device";
import { academyClock, formatTime12 } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { gradients, radius } from "@/theme/palette";
import { Button, Icon, Row, T } from "@/ui";

import { GLASS, parseTimeToMinutes, sessionTeacher, type ClassSession } from "@/screens/classes/overview/types";

const pad2 = (n: number) => String(n).padStart(2, "0");

interface TimedSession {
  cls: ClassSession;
  startMins: number;
  endMins: number;
}

/**
 * The website's LiveClassCountdown for the whole academy: the class whose time slot is running now (with the
 * time left), or else the next one to start (with a ticking countdown). Slots are read against the academy's
 * clock. Shows nothing when no slot is running and none is still to come today.
 */
export function CountdownBanner({ schedules, onGoToClasses }: { schedules: ClassSession[]; onGoToClasses: (live: boolean) => void }) {
  const { c } = useTheme();
  const now = useNow(1000);

  const processed = useMemo<TimedSession[]>(
    () =>
      schedules
        .filter((cls) => Boolean(cls?.startTime))
        .map((cls) => {
          const startMins = parseTimeToMinutes(cls.startTime);
          const duration = Number(cls.duration) || 45;
          const endMins = cls.endTime ? parseTimeToMinutes(cls.endTime) : startMins + duration;
          return { cls, startMins, endMins: endMins <= startMins ? startMins + duration : endMins };
        })
        .sort((a, b) => a.startMins - b.startMins),
    [schedules]
  );

  const clock = academyClock(now);
  const currentMinutes = clock.getUTCHours() * 60 + clock.getUTCMinutes();
  const currentSeconds = clock.getUTCSeconds();

  const active = processed.find((item) => currentMinutes >= item.startMins && currentMinutes < item.endMins);
  const upcoming = processed.find((item) => item.startMins > currentMinutes);
  const current = active || upcoming;
  if (!current) return null;

  const isLive = !!active;
  let countdownText = "";
  if (active) {
    const remainingMins = Math.max(0, active.endMins - currentMinutes - 1);
    countdownText = `${remainingMins}m ${pad2(59 - currentSeconds)}s left`;
  } else if (upcoming) {
    const total = Math.max(0, (upcoming.startMins - currentMinutes) * 60 - currentSeconds);
    const hours = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    countdownText = hours > 0 ? `${hours}h ${mins}m ${pad2(secs)}s` : `${mins}m ${pad2(secs)}s`;
  }

  const cls = current.cls;
  const teacher = sessionTeacher(cls);
  const link = cls.meetLink;
  const colors = isLive ? gradients.rose : gradients.navyDeep;

  return (
    <LinearGradient colors={[colors[0], colors[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radius.lg, padding: 14, gap: 12 }}>
      <Row gap={12} align="flex-start">
        <View style={{ width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: GLASS }}>
          <Icon name="video" size={22} color={isLive ? c.onDark : c.gold} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: GLASS }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: isLive ? c.onDark : c.success }} />
            <Text style={{ color: isLive ? c.onDark : c.gold, fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8 }}>{isLive ? "LIVE NOW" : "NEXT UPCOMING CLASS"}</Text>
          </View>
          <T variant="title" color="onDark" numberOfLines={1}>
            {cls.course?.title || "Scheduled Class Session"}
          </T>
          <Row gap={5}>
            <Icon name="clock" size={12} color={c.gold} />
            <T variant="small" color="onDark">
              {formatTime12(cls.startTime)}
              {cls.endTime ? ` – ${formatTime12(cls.endTime)}` : ""}
            </T>
          </Row>
          {teacher?.fullName ? (
            <T variant="small" color="onDarkMuted" numberOfLines={1}>
              Teacher: <T variant="smallStrong" color="gold">{teacher.fullName}</T>
            </T>
          ) : null}
          {cls.student?.fullName ? (
            <T variant="small" color="onDarkMuted" numberOfLines={1}>
              Student: <T variant="smallStrong" color="onDark">{cls.student.fullName}</T>
            </T>
          ) : null}
        </View>
      </Row>

      <Row justify="space-between" gap={12} style={{ borderTopWidth: 1, borderTopColor: GLASS, paddingTop: 12 }}>
        <View style={{ flex: 1 }}>
          <T variant="label" color="onDarkMuted">
            {isLive ? "Session ending in" : "Starts in"}
          </T>
          <Text style={{ color: c.onDark, fontSize: 21, fontWeight: "800", fontFamily: "monospace" }}>{countdownText}</Text>
        </View>
        {link ? (
          <Button title={isLive ? "Join Live Now" : "Open Meet"} iconRight="arrow-right" variant="gold" onPress={() => void openExternal(link)} />
        ) : (
          <Button title={isLive ? "Enter Classroom" : "Go to Class"} iconRight="arrow-right" variant="gold" onPress={() => onGoToClasses(isLive)} />
        )}
      </Row>
    </LinearGradient>
  );
}
