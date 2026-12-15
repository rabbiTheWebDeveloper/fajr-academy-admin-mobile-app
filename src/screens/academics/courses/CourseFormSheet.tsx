import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { pickImage, uploadFile } from "@/lib/files";
import { EMPTY_FORM, LEVEL_OPTIONS, STATUS_OPTIONS, type Course, type CourseForm } from "@/screens/academics/courses/types";
import { successAfterClose } from "@/screens/academics/lib/toastAfterClose";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, Field, Icon, IconButton, Input, Row, Select, Sheet, T, Toggle, toast } from "@/ui";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** The thumbnail box: pick a photo, upload it through /api/upload, show it, or remove it */
function ThumbnailField({ value, onChange, onBusy }: { value: string; onChange: (url: string) => void; onBusy: (busy: boolean) => void }) {
  const { c } = useTheme();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  // The picked photo shows straight away while it uploads
  const [localPreview, setLocalPreview] = useState("");

  const preview = localPreview || value;

  const choose = async () => {
    if (uploading) return;
    try {
      const file = await pickImage();
      if (!file) return;
      if (!file.mimeType.startsWith("image/")) {
        setError("Please select an image file.");
        return;
      }
      if (file.size && file.size > MAX_IMAGE_BYTES) {
        setError("Image must be under 5 MB.");
        return;
      }
      setError("");
      setLocalPreview(file.uri);
      setUploading(true);
      onBusy(true);
      try {
        onChange(await uploadFile(file));
      } catch (e) {
        setError(errorMessage(e, "Upload failed."));
      } finally {
        setLocalPreview("");
        setUploading(false);
        onBusy(false);
      }
    } catch (e) {
      setError(errorMessage(e, "Could not open your photos."));
    }
  };

  return (
    <Field label="Course Thumbnail" error={error || undefined} hint="PNG, JPG, WEBP — max 5 MB">
      <Pressable
        onPress={choose}
        accessibilityRole="button"
        accessibilityLabel={preview ? "Change the course thumbnail" : "Choose a course thumbnail"}
        style={{ minHeight: 130, borderRadius: radius.md, borderWidth: 1.5, borderStyle: "dashed", borderColor: uploading ? c.primary : c.borderStrong, backgroundColor: uploading ? c.primarySoft : c.inputBg, overflow: "hidden", alignItems: "center", justifyContent: "center" }}
      >
        {preview ? (
          <View style={{ width: "100%", height: 160 }}>
            <Image source={{ uri: preview }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
            {uploading ? (
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.overlay, alignItems: "center", justifyContent: "center", gap: 6 }}>
                <ActivityIndicator color={c.onDark} />
                <T variant="smallStrong" color="onDark">
                  Uploading...
                </T>
              </View>
            ) : (
              <>
                <View style={{ position: "absolute", left: 8, bottom: 8, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: c.overlay }}>
                  <T variant="caption" color="onDark">
                    Tap to change
                  </T>
                </View>
                <IconButton icon="x" size={32} color={c.onDark} background={c.danger} accessibilityLabel="Remove the thumbnail" onPress={() => onChange("")} style={{ position: "absolute", top: 8, right: 8 }} />
              </>
            )}
          </View>
        ) : (
          <View style={{ alignItems: "center", gap: 6, padding: 20 }}>
            <Icon name="image" size={30} color={c.textFaint} />
            <T variant="smallStrong" color="muted" center>
              Tap to choose an image
            </T>
          </View>
        )}
      </Pressable>
    </Field>
  );
}

interface CourseFormSheetProps {
  visible: boolean;
  /** The course being edited; null creates a new one */
  course: Course | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Create or edit a course (the website's CourseFormModal) */
export function CourseFormSheet({ visible, course, onClose, onSaved }: CourseFormSheetProps) {
  const isEdit = !!course;
  const [form, setForm] = useState<CourseForm>({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Start from the course's values (or a blank form) every time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setError("");
    setSaving(false);
    setUploading(false);
    setForm(
      course
        ? {
            title: course.title || "",
            description: course.description || "",
            level: course.level || "beginner",
            status: course.status || "draft",
            thumbnail: course.thumbnail || "",
            language: course.language || "English",
            isActive: course.isActive !== undefined ? course.isActive : true,
          }
        : { ...EMPTY_FORM }
    );
  }, [visible, course]);

  const set = <K extends keyof CourseForm>(key: K, value: CourseForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!form.title.trim()) {
      setError("Course title is required.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      if (course) await api.put(`/api/courses/${course._id}`, form);
      else await api.post("/api/courses", form);
      onSaved();
      onClose();
      successAfterClose(isEdit ? "Course updated" : "Course created");
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title={isEdit ? "Edit Course" : "Create New Course"}
      subtitle={isEdit ? "Update course details" : "Fill in the details below"}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} disabled={saving} />
          <Button title={isEdit ? "Save Changes" : "Create Course"} icon={isEdit ? "check-circle" : "plus"} block style={{ flex: 1 }} loading={saving} disabled={uploading} onPress={submit} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}

      <ThumbnailField value={form.thumbnail} onChange={(url) => set("thumbnail", url)} onBusy={setUploading} />

      <Input label="Course Title" required value={form.title} onChangeText={(text) => set("title", text)} placeholder="e.g. Quran for Beginners" />
      <Input label="Description" value={form.description} onChangeText={(text) => set("description", text)} placeholder="Brief description of the course..." multiline />

      <Row align="flex-start" gap={12}>
        <Select label="Level" value={form.level} options={LEVEL_OPTIONS} onChange={(value) => set("level", value)} containerStyle={{ flex: 1 }} />
        <Select label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(value) => set("status", value)} containerStyle={{ flex: 1 }} />
      </Row>

      <Input label="Language" value={form.language} onChangeText={(text) => set("language", text)} placeholder="e.g. English, Arabic" />

      <Toggle label={form.isActive ? "Active" : "Inactive"} description="Inactive courses are greyed out in the course list." value={form.isActive} onChange={(next) => set("isActive", next)} />
    </Sheet>
  );
}
