import React from "react";
import { Pressable, View } from "react-native";

import { openWhatsApp } from "@/lib/device";
import { OPTION_LABELS, bnClock, formatDurationBn, percentTone, toBanglaDigits, type AttemptItem, type QuestionItem } from "@/screens/academics/tot/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Card, Icon, Row, T } from "@/ui";

/** The merit position square: gold, silver and bronze for the first three */
function RankBox({ rank }: { rank: number | null }) {
  const { c } = useTheme();
  if (!rank) {
    return (
      <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceAlt }}>
        <T variant="bodyStrong" color="faint">
          —
        </T>
      </View>
    );
  }
  const look =
    rank === 1 ? { bg: c.warningSoft, fg: c.warningText } : rank === 2 ? { bg: c.neutralSoft, fg: c.text } : rank === 3 ? { bg: c.dangerSoft, fg: c.dangerText } : { bg: c.surfaceAlt, fg: c.textMuted };
  return (
    <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: look.bg }}>
      <T variant="bodyStrong" color={look.fg} style={{ fontWeight: "800" }}>
        {toBanglaDigits(rank)}
      </T>
    </View>
  );
}

/** One candidate in the merit list */
export const AttemptCard = React.memo(function AttemptCard({ attempt, onOpen }: { attempt: AttemptItem; onOpen: (attempt: AttemptItem) => void }) {
  const { c } = useTheme();
  const isSub = attempt.status === "submitted";
  const hasViolations = attempt.totalViolations > 0;
  return (
    <Card onPress={() => onOpen(attempt)} padding={14} style={{ gap: 10 }}>
      <Row align="flex-start" gap={12}>
        <RankBox rank={isSub ? attempt.rank : null} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="bodyStrong" numberOfLines={2}>
            {attempt.name}
          </T>
          <T variant="caption" color="faint">
            শুরু: {bnClock(attempt.startedAt)}
          </T>
          <Pressable onPress={() => void openWhatsApp(attempt.whatsapp)} hitSlop={8} accessibilityRole="link" accessibilityLabel={`WhatsApp ${attempt.whatsapp}`} style={{ flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingVertical: 4 }}>
            <Icon name="phone" size={13} color={c.success} />
            <T variant="mono" color="success">
              {attempt.whatsapp}
            </T>
          </Pressable>
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          {isSub ? (
            <T variant="h2" color="warning">
              {toBanglaDigits(attempt.correct)}
              <T variant="small" color="faint">
                {" "}
                / {toBanglaDigits(attempt.total)}
              </T>
            </T>
          ) : (
            <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
              অপেক্ষমাণ
            </T>
          )}
          <T variant="caption" color="faint">
            স্কোর
          </T>
        </View>
      </Row>
      <Row gap={6} wrap>
        {isSub ? <Badge label={`${toBanglaDigits(attempt.percentage)}%`} tone={percentTone(attempt.percentage)} /> : null}
        <Badge label={isSub ? formatDurationBn(attempt.timeTakenSec) : "চলমান..."} icon="clock" tone="neutral" />
        <Badge label={`ট্যাব সুইচ: ${hasViolations ? toBanglaDigits(attempt.violations?.tabSwitch || 0) : "০"}`} icon={hasViolations ? "shield-off" : "shield"} tone={hasViolations ? "danger" : "neutral"} />
        <Badge label={isSub ? "জমা দেওয়া" : "চলমান"} icon={isSub ? "check-circle" : "clock"} tone={isSub ? "success" : "warning"} />
      </Row>
    </Card>
  );
});

/** One question of the bank with its four options and the correct one marked */
export const QuestionCard = React.memo(function QuestionCard({ question, index }: { question: QuestionItem; index: number }) {
  const { c } = useTheme();
  return (
    <Card padding={14} style={{ gap: 10 }}>
      <View style={{ gap: 6, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Row gap={6} wrap>
          <Badge label={`প্রশ্ন নং ${toBanglaDigits(index + 1)}`} tone="warning" />
          <T variant="caption" color="faint">
            • মূল আইডি: #{toBanglaDigits(question.id)}
          </T>
        </Row>
        <T variant="caption" color="faint">
          {question.partTitle}
        </T>
      </View>
      <T variant="bodyStrong" style={{ lineHeight: 22 }}>
        {question.q}
      </T>
      <View style={{ gap: 6 }}>
        {question.options.map((option, optIdx) => {
          const isCorrect = optIdx === question.answer;
          return (
            <View
              key={optIdx}
              style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: isCorrect ? c.success : c.border, backgroundColor: isCorrect ? c.successSoft : c.surfaceAlt }}
            >
              <View style={{ width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: isCorrect ? c.success : c.borderStrong }}>
                <T variant="caption" color={isCorrect ? "onDark" : "text"} style={{ fontWeight: "800" }}>
                  {OPTION_LABELS[optIdx]}
                </T>
              </View>
              <T variant="small" color={isCorrect ? "success" : "muted"} style={{ flex: 1, fontWeight: isCorrect ? "600" : "400" }}>
                {option}
              </T>
              {isCorrect ? <Icon name="check-circle" size={16} color={c.success} /> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
});
