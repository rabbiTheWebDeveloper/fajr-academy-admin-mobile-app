import React, { useState } from "react";

import { useTheme } from "@/theme/ThemeContext";
import { Banner, Button, Icon, Row, Sheet, T } from "@/ui";

/** The photo rules of the website's "ID Card Photo Guide" pop-up (src/components/IDCardPhoto.tsx) */
const GUIDE_ITEMS = [
  { label: "Card photo area", text: "320 × 250 px (wide, 32:25), head and shoulders" },
  { label: "Upload size", text: "At least 640 × 640 px, square or portrait (3:4)" },
  { label: "File", text: "JPG, PNG or WebP, under 10 MB" },
  { label: "Framing", text: "Face straight to camera, head and shoulders in view, a little space above the head" },
  { label: "Background", text: "Plain and light, good even light, no filters or sunglasses" },
];

/** The "ID Card Photo Guide" button and the sheet it opens */
export function IdCardPhotoGuide() {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button title="ID Card Photo Guide" icon="info" size="sm" variant="ghost" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title="ID Card Photo Guide">
        {GUIDE_ITEMS.map((item) => (
          <Row key={item.label} align="flex-start" gap={10}>
            <Icon name="check-circle" size={16} color={c.primary} style={{ marginTop: 2 }} />
            <T style={{ flex: 1 }}>
              <T variant="bodyStrong">{item.label}: </T>
              {item.text}
            </T>
          </Row>
        ))}
        <Banner tone="success" message="The card centres the photo on your face automatically." />
      </Sheet>
    </>
  );
}
