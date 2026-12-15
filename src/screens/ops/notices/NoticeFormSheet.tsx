import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { academyClock, academyDateKey, academyInstant } from "@/lib/format";
import { Button, DateField, Input, Row, Select, Sheet, T, TimeField, Toggle, toast } from "@/ui";

/** A notice as GET /api/admin/notices returns it (website src/model/notice-model.js) */
export interface Notice {
  _id: string;
  title: string;
  content: string[];
  bottomQuote?: string;
  signOff?: string;
  targetRole: string;
  isActive: boolean;
  archiveDate?: string | null;
  modalDuration?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const TARGET_LABELS: Record<string, string> = {
  all: "All Users",
  teacher: "Teachers Only",
  student: "Students Only",
  admin: "Admins Only",
  staff: "Staff Only",
};

const DEFAULT_SIGN_OFF = "Best regards, FAJR Academy Team";
const pad2 = (n: number) => String(n).padStart(2, "0");

interface NoticeFormSheetProps {
  visible: boolean;
  /** The notice being edited; null to create one */
  notice: Notice | null;
  onClose: () => void;
  onSaved: () => void;
}

/** The website's Create / Edit Notice modal */
export function NoticeFormSheet({ visible, notice, onClose, onSaved }: NoticeFormSheetProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [bottomQuote, setBottomQuote] = useState("");
  const [signOff, setSignOff] = useState(DEFAULT_SIGN_OFF);
  const [targetRole, setTargetRole] = useState("all");
  const [modalDuration, setModalDuration] = useState("10s");
  const [archiveDay, setArchiveDay] = useState("");
  const [archiveTime, setArchiveTime] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);

  // Fill the form from the notice (or blank it) each time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setTried(false);
    if (notice) {
      setTitle(notice.title || "");
      setContent((notice.content || []).join("\n\n"));
      setBottomQuote(notice.bottomQuote || "");
      setSignOff(notice.signOff || "");
      setTargetRole(notice.targetRole || "all");
      setModalDuration(notice.modalDuration || "10s");
      setIsActive(!!notice.isActive);
      if (notice.archiveDate) {
        // Shown and edited on the academy's clock (Bangladesh time)
        const clock = academyClock(new Date(notice.archiveDate));
        setArchiveDay(academyDateKey(new Date(notice.archiveDate)));
        setArchiveTime(`${pad2(clock.getUTCHours())}:${pad2(clock.getUTCMinutes())}`);
      } else {
        setArchiveDay("");
        setArchiveTime("");
      }
    } else {
      setTitle("");
      setContent("");
      setBottomQuote("");
      setSignOff(DEFAULT_SIGN_OFF);
      setTargetRole("all");
      setModalDuration("10s");
      setIsActive(true);
      setArchiveDay("");
      setArchiveTime("");
    }
  }, [visible, notice]);

  // Staff is a valid audience in the database, but the website's form only offers these four
  const targetOptions = ["all", "teacher", "student", "admin", ...(notice?.targetRole === "staff" ? ["staff"] : [])].map((value) => ({ value, label: TARGET_LABELS[value] }));

  const paragraphs = content.split("\n\n").filter((p) => p.trim() !== "");

  const submit = async () => {
    setTried(true);
    if (!title.trim()) {
      toast.error("Please enter the notice title");
      return;
    }
    if (paragraphs.length === 0) {
      toast.error("Please write the notice content");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        content: paragraphs,
        bottomQuote,
        signOff,
        targetRole,
        isActive,
        archiveDate: archiveDay ? academyInstant(archiveDay, archiveTime || "00:00").toISOString() : null,
        modalDuration,
      };
      if (notice) await api.put(`/api/admin/notices/${notice._id}`, payload);
      else await api.post("/api/admin/notices", payload);
      toast.success(notice ? "Notice updated" : "Notice created");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title={notice ? "Edit Notice" : "Create Notice"}
      subtitle="A pop-up announcement shown to the chosen audience"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
          <Button title={notice ? "Update notice" : "Create notice"} block style={{ flex: 1.3 }} loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      <Input label="Notice title" required value={title} onChangeText={setTitle} placeholder="e.g. Holiday Announcement" error={tried && !title.trim() ? "Title is required" : undefined} />
      <Input
        label="Content"
        required
        value={content}
        onChangeText={setContent}
        multiline
        placeholder={"First paragraph…\n\nSecond paragraph…"}
        hint={`Separate paragraphs with a blank line · ${paragraphs.length} paragraph${paragraphs.length === 1 ? "" : "s"}`}
        error={tried && paragraphs.length === 0 ? "Content is required" : undefined}
      />
      <Input label="Bottom quote (optional)" value={bottomQuote} onChangeText={setBottomQuote} placeholder="e.g. Get ready to code, compete, and conquer!" />
      <Input label="Sign off" value={signOff} onChangeText={setSignOff} placeholder="e.g. Best regards, Team" />
      <Select label="Target role" value={targetRole} options={targetOptions} onChange={setTargetRole} icon="users" />
      <Input label="Modal duration" value={modalDuration} onChangeText={setModalDuration} placeholder="10s or 10d" autoCapitalize="none" hint="10s: the close button appears after 10 seconds. 10d: the notice does not show again for 10 days." />
      <View style={{ gap: 6 }}>
        <T variant="smallStrong" color="muted">
          Archive / expiry date (optional)
        </T>
        <Row gap={10} align="flex-start">
          <DateField value={archiveDay} onChange={setArchiveDay} clearable placeholder="Never" containerStyle={{ flex: 1.3 }} />
          <TimeField value={archiveTime} onChange={setArchiveTime} placeholder="00:00" disabled={!archiveDay} containerStyle={{ flex: 1 }} />
        </Row>
        <T variant="caption" color="faint">
          Bangladesh time. The notice stops showing after this moment.
        </T>
      </View>
      <Toggle value={isActive} onChange={setIsActive} label="Is active" description="Show this notice to users" />
    </Sheet>
  );
}
