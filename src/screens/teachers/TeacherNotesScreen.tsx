import React, { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { academyDateKey, academyInstant, academyMinutesNow, formatClock, formatDate, minutesToTime24 } from "@/lib/format";
import { successFeedback } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Card, Chip, DateField, EmptyState, ErrorState, FilterRow, Icon, IconButton, Input, Row, Screen, SearchBar, SkeletonList, T, TimeField, confirmAsync, toast } from "@/ui";

import { roleLabel } from "@/screens/teachers/parts/helpers";
import type { NotesReply, TeacherNote } from "@/screens/teachers/parts/types";
import { SectionTitle } from "@/screens/teachers/parts/ui";

const PRESET_TAGS = [
  "Performance appraisal completed",
  "Contract renewal discussion",
  "Class observation feedback",
  "Schedule adjusted per request",
  "Parent meeting feedback received",
  "Workshop / Training attended",
];

const noteId = (note: TeacherNote) => note.noteCreateId || note._id || "";

/** One picker in a wrapping row: never narrower than a full date, growing to fill its line */
const PICKER_CELL = { flexGrow: 1, flexBasis: 220 } as const;

const NoteRow = React.memo(function NoteRow({ note, last, deleting, onDelete }: { note: TeacherNote; last: boolean; deleting: boolean; onDelete: (note: TeacherNote) => void }) {
  const { c } = useTheme();
  return (
    <Row align="stretch" gap={12}>
      <View style={{ alignItems: "center", width: 28 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.violetSoft, alignItems: "center", justifyContent: "center" }}>
          <Icon name="check-circle" size={15} color={c.violet} />
        </View>
        {!last ? <View style={{ flex: 1, width: 2, backgroundColor: c.border, marginTop: 4 }} /> : null}
      </View>
      <Card style={{ flex: 1, gap: 6, marginBottom: 12 }} padding={12}>
        <Row justify="space-between" align="flex-start" gap={8}>
          <View style={{ flex: 1 }}>
            <T variant="smallStrong">{formatDate(note.createdAt)}</T>
            <T variant="caption" color="faint">
              {formatClock(note.createdAt)}
            </T>
          </View>
          <IconButton icon={deleting ? "loader" : "trash-2"} disabled={deleting} accessibilityLabel="Delete note" color={c.danger} onPress={() => onDelete(note)} />
        </Row>
        <T selectable>{note.name}</T>
        {note.userId?.fullName || note.userId?.role ? (
          <Row wrap gap={6}>
            {note.userId?.fullName ? (
              <Row gap={4}>
                <Icon name="user" size={12} color={c.textFaint} />
                <T variant="caption" weight="700">
                  {note.userId.fullName}
                </T>
              </Row>
            ) : null}
            {note.userId?.role ? <Badge label={roleLabel(note.userId.role).toUpperCase()} tone="neutral" /> : null}
          </Row>
        ) : null}
      </Card>
    </Row>
  );
});

/** Notes & timeline of one teacher: add a dated note (with quick tags), filter and delete them */
export default function TeacherNotesScreen() {
  const { id } = useRouteParams<{ id: string }>();
  const setTitle = useSetTitle();
  const { c } = useTheme();
  const { data, loading, error, refreshing, refresh, retry, setData } = useFetch<NotesReply>(id ? `/api/teachers/${id}/notes` : null);

  const [text, setText] = useState("");
  const [date, setDate] = useState(() => academyDateKey());
  const [time, setTime] = useState(() => minutesToTime24(academyMinutesNow()));
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const notes = useMemo(() => data?.notes ?? [], [data]);
  const teacher = data?.teacher;

  useEffect(() => {
    if (teacher) setTitle(`Notes · ${teacher.fullName}`);
  }, [teacher, setTitle]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return notes.filter((n) => (n.name || "").toLowerCase().includes(q) || (n.userId?.fullName || "").toLowerCase().includes(q));
  }, [notes, search]);

  const replaceNotes = (all: TeacherNote[]) => setData((prev) => (prev ? { ...prev, notes: all } : prev));

  const add = async () => {
    if (!text.trim() || !id) return;
    setSaving(true);
    try {
      const createdAt = date ? academyInstant(date, time || "00:00").toISOString() : new Date().toISOString();
      const reply = await api.post<{ allNotes?: TeacherNote[] }>(`/api/teachers/${id}/notes`, { name: text.trim(), createdAt });
      replaceNotes(reply.allNotes ?? []);
      setText("");
      setDate(academyDateKey());
      setTime(minutesToTime24(academyMinutesNow()));
      successFeedback();
      toast.success("Note saved to timeline!");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to add note"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (note: TeacherNote) => {
    const key = noteId(note);
    if (!key || !id) return;
    const ok = await confirmAsync({ title: "Delete note", message: "Are you sure you want to delete this note from the timeline?", confirmText: "Delete", destructive: true });
    if (!ok) return;
    setDeletingId(key);
    try {
      const reply = await api.delete<{ allNotes?: TeacherNote[] }>(`/api/teachers/${id}/notes`, { noteId: key });
      replaceNotes(reply.allNotes ?? []);
      toast.success("Note deleted successfully");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete note"));
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonList count={4} lines={3} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  const header = (
    <View style={{ gap: 16, paddingBottom: 12 }}>
      <SectionTitle
        icon="file-text"
        tone="warning"
        title="Teacher Notes & Timeline"
        subtitle={teacher ? `${teacher.fullName} (${teacher.teacherId || "ID: Pending"}) · ${teacher.designation || "Instructor"}` : undefined}
        count={`${notes.length} ${notes.length === 1 ? "Note" : "Notes"}`}
      />
      <Card style={{ gap: 12, borderColor: c.warning, backgroundColor: c.warningSoft }}>
        <T variant="bodyStrong">Add New Note / Timeline Entry</T>
        {/* A full date ("Fri, 13 Nov 2026") needs about 200 px, so on a phone the two fields stack and only sit
            side by side where both fit, instead of cutting the month and year off */}
        <Row wrap gap={10} align="flex-start">
          <DateField label="Date" value={date} onChange={setDate} containerStyle={PICKER_CELL} />
          <TimeField label="Time" value={time} onChange={setTime} minuteStep={1} containerStyle={PICKER_CELL} />
        </Row>
        <Input multiline value={text} onChangeText={setText} placeholder="Write a timeline note, feedback, or administrative update for this teacher..." />
        <T variant="caption" color="muted">
          Quick tags
        </T>
        <FilterRow>
          {PRESET_TAGS.map((tag) => (
            <Chip key={tag} label={`+${tag}`} onPress={() => setText((prev) => (prev ? `${prev} · ${tag}` : tag))} />
          ))}
        </FilterRow>
        <Button title={saving ? "Adding..." : "Add to Timeline"} icon="plus" variant="gold" block loading={saving} disabled={!text.trim()} onPress={() => void add()} />
      </Card>
      <Row justify="space-between">
        <T variant="label" color="muted">
          Activity & note timeline ({filtered.length})
        </T>
      </Row>
      {notes.length > 3 ? <SearchBar value={search} onChangeText={setSearch} placeholder="Filter timeline..." /> : null}
    </View>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={filtered}
        keyExtractor={(n, i) => noteId(n) || String(i)}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={{ borderRadius: radius.lg, borderWidth: 1, borderStyle: "dashed", borderColor: c.border }}>
            <EmptyState icon="file-text" title="No timeline notes yet" message={search ? "No notes match your search term." : "Use the form above to record notes, performance appraisals, or updates for this teacher."} />
          </View>
        }
        ListFooterComponent={
          notes.length ? (
            <T variant="mono" color="faint" center>
              {notes.length} total entries recorded
            </T>
          ) : undefined
        }
        renderItem={({ item, index }) => <NoteRow note={item} last={index === filtered.length - 1} deleting={deletingId === noteId(item)} onDelete={(n) => void remove(n)} />}
      />
    </Screen>
  );
}
