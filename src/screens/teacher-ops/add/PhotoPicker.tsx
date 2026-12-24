import React from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";

import { openInApp } from "@/lib/device";
import { IdCardPhotoGuide } from "@/screens/shared/IdCardPhotoGuide";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Button, Field, Icon, Row, T } from "@/ui";

/** Profile photo: the round preview and a "choose photo" button (website: avatar file input) */
export function AvatarPicker({ uri, name, uploading, onPick }: { uri: string; name: string; uploading: boolean; onPick: () => void }) {
  const { c } = useTheme();
  return (
    <Field label="Avatar Image">
      <Row gap={12}>
        <Avatar uri={uri || null} name={name || "Teacher"} size={56} />
        <View style={{ flex: 1, gap: 4 }}>
          <Button title={uri ? "Change photo" : "Choose photo"} icon="image" variant="outline" size="sm" onPress={onPick} disabled={uploading} />
          {uploading ? (
            <Row gap={6}>
              <ActivityIndicator size="small" color={c.primary} />
              <T variant="caption" color="primary">
                Uploading...
              </T>
            </Row>
          ) : null}
          <IdCardPhotoGuide />
        </View>
      </Row>
    </Field>
  );
}

/**
 * The NID / birth certificate picture with its preview (website: "Verification Document").
 * `showPreview` false hides the picture itself but keeps the replace button: the website's edit dialog shows a
 * female teacher's document only to a super admin, and the server sends it to everyone.
 */
export function DocumentPicker({ uri, uploading, error, showPreview, onPick }: { uri: string; uploading: boolean; error?: string; showPreview: boolean; onPick: () => void }) {
  const { c } = useTheme();
  return (
    <Field label="Picture of NID or Birth Certificate" required error={error} hint="Please upload a clear picture of the teacher's National ID Card (NID) or Birth Certificate.">
      {uri && !showPreview ? (
        <Row gap={6}>
          <Icon name="lock" size={13} color={c.textFaint} />
          <T variant="caption" color="faint" style={{ flex: 1 }}>
            A document is on file. Only a super admin can view a female teacher's document; upload only to replace it.
          </T>
        </Row>
      ) : null}
      {uri && showPreview ? (
        <Pressable onPress={() => void openInApp(uri)} accessibilityRole="imagebutton" accessibilityLabel="View the document full size" style={{ borderRadius: radius.md, overflow: "hidden", borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}>
          <Image source={{ uri }} resizeMode="cover" style={{ width: "100%", height: 180 }} />
          <Row gap={6} justify="center" style={{ paddingVertical: 8, backgroundColor: c.surface }}>
            <Icon name="maximize-2" size={13} color={c.primaryText} />
            <T variant="smallStrong" color="primary">
              View Full Size
            </T>
          </Row>
        </Pressable>
      ) : null}
      <Button title={uri ? "Replace picture" : "Choose picture"} icon="upload" variant={error ? "dangerSoft" : "outline"} onPress={onPick} disabled={uploading} loading={uploading} block />
      {uploading ? (
        <T variant="caption" color="warning">
          Uploading document to Cloudinary...
        </T>
      ) : null}
    </Field>
  );
}
