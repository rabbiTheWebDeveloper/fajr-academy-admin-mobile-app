import React, { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";

import { errorMessage } from "@/api/client";
import { tapFeedback } from "@/lib/device";
import { printHtml, shareHtmlAsPdf } from "@/lib/files";
import { printablePhotoUrl } from "@/lib/id-card-photo";
import { useTheme } from "@/theme/ThemeContext";
import { Button, Sheet, T, toast } from "@/ui";
import { IdCardBack, IdCardFront } from "@/screens/students/parts/IdCard";
import { CARD_WIDTH, idCardFileName, idCardHtml, type CardSide, type IdCardModel } from "@/screens/students/parts/id-card";

type Job = "front" | "back" | "print";

/** The student's official ID card with flip, download (a PDF to save or share) and print, as in the student app */
export function IdCardSheet({ model, onClose }: { model: IdCardModel; onClose: () => void }) {
  const { c } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [side, setSide] = useState<CardSide>("front");
  const [busy, setBusy] = useState<Job | null>(null);
  // The design is 320 wide; on a narrower phone the card scales down (sheet padding 18 on each side)
  const cardWidth = Math.min(CARD_WIDTH, windowWidth - 2 * 18 - 24);

  const flip = () => {
    tapFeedback();
    setSide((current) => (current === "front" ? "back" : "front"));
  };

  const run = async (job: Job) => {
    if (busy) return;
    setBusy(job);
    try {
      const card = { ...model, photoUrl: await printablePhotoUrl(model.photoUrl) };
      if (job === "print") await printHtml(idCardHtml(card, ["front", "back"]));
      else await shareHtmlAsPdf(idCardHtml(card, [job]), idCardFileName(model, job));
    } catch (e) {
      toast.error(errorMessage(e, job === "print" ? "Failed to print ID card. Please try again." : "Failed to download ID card. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet visible full onClose={onClose} title="Official Student ID Card" subtitle={`ID: ${model.studentId}`}>
      {/* The stage is dark in both themes so the card reads as an object */}
      <View style={{ alignItems: "center", paddingVertical: 20, borderRadius: 20, backgroundColor: c.navyDeep, gap: 14 }}>
        <Pressable onPress={flip} accessibilityRole="button" accessibilityHint="Flips the card over">
          {side === "front" ? <IdCardFront model={model} width={cardWidth} /> : <IdCardBack width={cardWidth} />}
        </Pressable>
        <T variant="small" color="onDarkMuted" center style={{ paddingHorizontal: 12 }}>
          Showing:{" "}
          <T variant="smallStrong" color="onDark">
            {side.toUpperCase()} SIDE
          </T>
          {" · Tap the card to flip it"}
        </T>
      </View>
      <Button title={`Flip to ${side === "front" ? "Back" : "Front"}`} icon="refresh-cw" variant="secondary" block onPress={flip} />
      <Button title="Download Front (PDF)" icon="download" block loading={busy === "front"} disabled={busy !== null} onPress={() => void run("front")} />
      <Button title="Download Back (PDF)" icon="download" variant="navy" block loading={busy === "back"} disabled={busy !== null} onPress={() => void run("back")} />
      <Button title="Print ID Card" icon="printer" variant="success" block loading={busy === "print"} disabled={busy !== null} onPress={() => void run("print")} />
      <T variant="caption" color="faint" center>
        Download opens the share sheet with a PDF of that side, to save on the phone or send.
      </T>
    </Sheet>
  );
}
