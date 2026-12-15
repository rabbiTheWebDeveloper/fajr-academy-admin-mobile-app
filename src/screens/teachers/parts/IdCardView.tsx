import React, { useState } from "react";
import { Image, Text, View } from "react-native";

import { Icon } from "@/ui";

import { CARD_BACKGROUND, CARD_BACK_URL, CARD_HEIGHT, CARD_PHOTO_BG, CARD_PLACEHOLDER, CARD_TEMPLATE_URL, CARD_WIDTH, PORTRAIT_HEIGHT, idCardFields, type CardSide } from "@/screens/teachers/parts/id-card";
import type { Teacher } from "@/screens/teachers/parts/types";

/** The card itself, drawn natively over the website's template artwork. `width` scales every measure. */
export function IdCardView({ teacher, side, width }: { teacher: Teacher; side: CardSide; width: number }) {
  const k = width / CARD_WIDTH;
  const fields = idCardFields(teacher);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoAspect, setPhotoAspect] = useState<number | null>(null);
  const frame = { width, height: CARD_HEIGHT * k, borderRadius: 24 * k, overflow: "hidden", backgroundColor: CARD_BACKGROUND } as const;
  // White lettering is part of the card's printed artwork, so it stays white in both themes
  const line = { color: "#ffffff", fontWeight: "700", textAlign: "center", textShadowColor: "rgba(0,0,0,0.45)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 } as const;

  if (side === "back") {
    return (
      <View style={frame}>
        <Image source={{ uri: CARD_BACK_URL }} resizeMode="cover" accessibilityLabel="ID Card Back Part" style={{ width: "100%", height: "100%" }} />
      </View>
    );
  }

  return (
    <View style={frame}>
      <Image source={{ uri: CARD_TEMPLATE_URL }} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />

      {/* Portrait: fills the top of the card, cropped from the top like the website's */}
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: PORTRAIT_HEIGHT * k, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: CARD_PHOTO_BG }}>
        {fields.photoUrl && !photoFailed ? (
          <Image
            source={{ uri: fields.photoUrl }}
            onError={() => setPhotoFailed(true)}
            onLoad={(event) => {
              const { width: w, height: h } = event.nativeEvent.source;
              if (w > 0 && h > 0) setPhotoAspect(w / h);
            }}
            resizeMode="cover"
            accessibilityLabel={fields.fullName}
            // A photo taller than the frame is pinned to its top edge so the face is not cropped away
            style={photoAspect !== null && photoAspect < CARD_WIDTH / PORTRAIT_HEIGHT ? { position: "absolute", top: 0, left: 0, width: "100%", aspectRatio: photoAspect } : { width: "100%", height: "100%" }}
          />
        ) : (
          <Icon name="user" size={112 * k} color={CARD_PLACEHOLDER} />
        )}
      </View>

      <View style={{ position: "absolute", top: 258 * k, left: 0, right: 0, bottom: 0, paddingHorizontal: 16 * k, alignItems: "center" }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={[line, { fontWeight: "900", fontSize: fields.nameSize * k, letterSpacing: 0.4 * k, alignSelf: "stretch" }]}>
          {fields.fullName}
        </Text>
        <Text numberOfLines={1} style={[line, { fontSize: 13 * k, letterSpacing: 1.3 * k, marginTop: 12 * k, alignSelf: "stretch" }]}>
          {fields.designation}
        </Text>
        <Text style={[line, { fontSize: 14.5 * k, letterSpacing: 0.7 * k, marginTop: 16 * k }]}>ID: {fields.idNumber}</Text>
        <Text style={[line, { fontSize: 14.5 * k, letterSpacing: 0.7 * k, marginTop: 4 * k }]}>Blood Group: {fields.bloodGroup}</Text>
      </View>
    </View>
  );
}
