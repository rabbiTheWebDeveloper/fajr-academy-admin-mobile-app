import React from "react";
import { View } from "react-native";

import { copyText, openWhatsApp } from "@/lib/device";
import { formatDurationBn, toBanglaDigits, type AttemptItem, type QuestionItem } from "@/screens/academics/tot/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Banner, Button, ButtonRow, Icon, Row, Sheet, T } from "@/ui";

function ScoreBox({ label, value, tone, small }: { label: string; value: string; tone: Tone; small?: boolean }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.md, backgroundColor: t.bg }}>
      <T variant="caption" color={t.fg} center numberOfLines={1}>
        {label}
      </T>
      <T variant={small ? "smallStrong" : "title"} color={t.fg} center numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
    </View>
  );
}

interface AttemptDetailSheetProps {
  attempt: AttemptItem | null;
  questions: QuestionItem[];
  onClose: () => void;
}

/**
 * A candidate's answer sheet: the score breakdown, the security record and every question with the answer given.
 * Read-only, like the website's modal (its only action is closing it).
 */
export function AttemptDetailSheet({ attempt, questions, onClose }: AttemptDetailSheetProps) {
  const { c } = useTheme();
  return (
    <Sheet
      visible={!!attempt}
      onClose={onClose}
      full
      title={attempt?.name}
      subtitle={attempt ? `WhatsApp: ${attempt.whatsapp}${attempt.ip ? ` • IP: ${attempt.ip}` : ""}` : undefined}
      footer={<Button title="বন্ধ করুন" variant="secondary" block onPress={onClose} />}
    >
      {attempt ? (
        <>
          <T variant="label" color="warning">
            পরীক্ষার্থীর বিস্তারিত উত্তরপত্র
          </T>
          <ButtonRow>
            <Button title="WhatsApp" icon="message-circle" variant="success" size="sm" onPress={() => void openWhatsApp(attempt.whatsapp)} />
            <Button title="নম্বর কপি" icon="copy" variant="secondary" size="sm" onPress={() => void copyText(attempt.whatsapp, "Copied")} />
          </ButtonRow>

          <Row gap={8} align="stretch">
            <ScoreBox label="অর্জিত স্কোর" value={`${toBanglaDigits(attempt.correct)} / ${toBanglaDigits(attempt.total)}`} tone="warning" />
            <ScoreBox label="সঠিক উত্তর" value={toBanglaDigits(attempt.correct)} tone="success" />
          </Row>
          <Row gap={8} align="stretch">
            <ScoreBox label="ভুল উত্তর" value={toBanglaDigits(attempt.wrong)} tone="danger" />
            <ScoreBox label="সময় ব্যয়" value={formatDurationBn(attempt.timeTakenSec)} tone="neutral" small />
          </Row>

          {attempt.totalViolations > 0 ? (
            <Banner
              tone="danger"
              icon="shield-off"
              title="নিরাপত্তা সতর্কতা রেকর্ড:"
              message={`পরীক্ষা চলাকালীন মোট ${toBanglaDigits(attempt.violations?.tabSwitch || 0)} বার ব্রাউজার উইন্ডো/ট্যাব পরিবর্তন করার ঘটনা সনাক্ত ও লগ করা হয়েছে।`}
            />
          ) : null}

          <Row justify="space-between" gap={8}>
            <T variant="bodyStrong" style={{ flex: 1 }}>
              প্রশ্নভিত্তিক উত্তর বিশ্লেষণ ({toBanglaDigits(questions.length)}টি)
            </T>
            <T variant="caption" color="faint">
              সবুজ = সঠিক, লাল = ভুল
            </T>
          </Row>

          {questions.map((q, idx) => {
            const choice = attempt.answers?.[String(q.id)];
            const isAnswered = choice !== undefined && choice !== null;
            const isCorrect = isAnswered && choice === q.answer;
            const tone: Tone = !isAnswered ? "neutral" : isCorrect ? "success" : "danger";
            const t = toneColors(c, tone);
            return (
              <View key={q.id} style={{ padding: 12, gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: isAnswered ? `${t.solid}55` : c.border, backgroundColor: isAnswered ? t.bg : c.surfaceAlt }}>
                <Row align="flex-start" gap={8}>
                  <T variant="smallStrong" style={{ flex: 1 }}>
                    {idx + 1}. {q.q}
                  </T>
                  {isCorrect ? (
                    <Row gap={4}>
                      <Icon name="check-circle" size={14} color={c.success} />
                      <T variant="smallStrong" color="success">
                        সঠিক
                      </T>
                    </Row>
                  ) : isAnswered ? (
                    <Row gap={4}>
                      <Icon name="x-circle" size={14} color={c.danger} />
                      <T variant="smallStrong" color="danger">
                        ভুল
                      </T>
                    </Row>
                  ) : (
                    <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
                      অনূত্তর
                    </T>
                  )}
                </Row>
                <View style={{ gap: 2, paddingTop: 6, borderTopWidth: 1, borderTopColor: c.border }}>
                  {isAnswered ? (
                    <T variant="small" color="muted">
                      পরীক্ষার্থীর উত্তর:{" "}
                      <T variant="smallStrong" color={isCorrect ? "success" : "danger"}>
                        {q.options[choice]}
                      </T>
                    </T>
                  ) : null}
                  {!isCorrect ? (
                    <T variant="small" color="muted">
                      সঠিক উত্তর:{" "}
                      <T variant="smallStrong" color="success">
                        {q.options[q.answer]}
                      </T>
                    </T>
                  ) : null}
                </View>
              </View>
            );
          })}
        </>
      ) : null}
    </Sheet>
  );
}
