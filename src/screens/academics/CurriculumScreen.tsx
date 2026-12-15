import React, { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { usePreventRemove, useNavigation } from "@react-navigation/native";

import { api, errorMessage } from "@/api/client";
import { copyText } from "@/lib/device";
import { shareHtmlAsPdf } from "@/lib/files";
import { useFetch } from "@/lib/hooks";
import { useRouteParams } from "@/navigation/nav";
import type { CurriculumModule, CurriculumReply, Lesson } from "@/screens/academics/courses/types";
import { DocumentView } from "@/screens/academics/curriculum/DocumentView";
import { LessonEditSheet, PhaseEditSheet } from "@/screens/academics/curriculum/EditSheets";
import {
  applyBulk,
  curriculumStats,
  documentHtml,
  documentText,
  duplicatePhase,
  lessonMatches,
  moveItem,
  newLesson,
  newPhase,
  templateModules,
  type BulkMode,
} from "@/screens/academics/curriculum/logic";
import { ModuleCard, type ModuleCardHandlers } from "@/screens/academics/curriculum/ModuleCard";
import { CURRICULUM_TEMPLATES } from "@/screens/academics/curriculum/templates";
import { BulkPasteSheet, TemplatesSheet } from "@/screens/academics/curriculum/ToolSheets";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import {
  ActionMenu,
  Badge,
  Banner,
  Button,
  ButtonRow,
  Card,
  EmptyState,
  ErrorState,
  Row,
  Screen,
  SearchBar,
  Segmented,
  SkeletonCard,
  SkeletonList,
  T,
  confirmAsync,
  toast,
} from "@/ui";

type ViewMode = "builder" | "document";

function Gap() {
  return <View style={{ height: 12 }} />;
}

function StatPill({ value, label, tone }: { value: number; label: string; tone: "neutral" | "success" | "violet" }) {
  const { c } = useTheme();
  const color = tone === "success" ? c.successText : tone === "violet" ? c.violetText : c.text;
  const bg = tone === "success" ? c.successSoft : tone === "violet" ? c.violetSoft : c.surfaceAlt;
  return (
    <View style={{ flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: radius.md, backgroundColor: bg }}>
      <T variant="h2" color={color}>
        {value}
      </T>
      <T variant="caption" color="muted" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/**
 * One course's curriculum builder (the website's CourseCurriculumModal, opened from /courses):
 * phases with their classes, templates, smart paste, the printable syllabus view and Save.
 */
export default function CurriculumScreen() {
  const { c } = useTheme();
  const navigation = useNavigation();
  const { id, title: paramTitle } = useRouteParams<{ id: string; title: string }>();

  const [modules, setModules] = useState<CurriculumModule[]>([]);
  const [dirty, setDirty] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<ViewMode>("builder");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<BulkMode>("smart");
  const [bulkTarget, setBulkTarget] = useState("new");
  const [bulkText, setBulkText] = useState("");

  const [phaseMenuFor, setPhaseMenuFor] = useState<string | null>(null);
  const [editPhaseId, setEditPhaseId] = useState<string | null>(null);
  const [editLesson, setEditLesson] = useState<{ modId: string; lesId: string } | null>(null);

  const onData = useCallback((reply: CurriculumReply) => {
    const list = Array.isArray(reply.curriculum) ? reply.curriculum : [];
    setModules(list);
    // Every phase starts open, as on the website
    setExpanded(Object.fromEntries(list.map((m, idx) => [m.id || `mod-${idx}`, true])));
    setDirty(false);
  }, []);

  const { data, loading, error, refreshing, refresh, retry } = useFetch<CurriculumReply>(id ? `/api/courses/${id}/curriculum` : null, undefined, { refetchOnFocus: false, onData });

  const courseTitle = data?.courseTitle || paramTitle || "Course";
  const courseCode = data?.courseId || "";
  const stats = useMemo(() => curriculumStats(modules), [modules]);

  // Leaving with unsaved changes asks first, like the website's close button
  usePreventRemove(dirty, ({ data: event }) => {
    void confirmAsync({ title: "Discard unsaved changes?", message: "You have unsaved changes. Discard and exit?", confirmText: "Discard", destructive: true }).then((ok) => {
      if (ok) navigation.dispatch(event.action);
    });
  });

  /* ─── State changes (every one marks the curriculum unsaved) ─── */
  const mutate = useCallback((fn: (mods: CurriculumModule[]) => CurriculumModule[]) => {
    setModules(fn);
    setDirty(true);
  }, []);

  const updateModule = useCallback(
    <K extends keyof CurriculumModule>(modId: string, field: K, value: CurriculumModule[K]) => mutate((mods) => mods.map((m) => (m.id === modId ? { ...m, [field]: value } : m))),
    [mutate]
  );

  const updateLesson = useCallback(
    <K extends keyof Lesson>(modId: string, lesId: string, field: K, value: Lesson[K]) =>
      mutate((mods) => mods.map((m) => (m.id !== modId ? m : { ...m, lessons: (m.lessons || []).map((l) => (l.id === lesId ? { ...l, [field]: value } : l)) }))),
    [mutate]
  );

  const handlers = useMemo<ModuleCardHandlers>(
    () => ({
      onToggle: (modId) => setExpanded((prev) => ({ ...prev, [modId]: !prev[modId] })),
      onPhaseMenu: setPhaseMenuFor,
      onEditPhase: setEditPhaseId,
      onAddLesson: (modId) => {
        mutate((mods) => mods.map((m) => (m.id !== modId ? m : { ...m, lessons: [...(m.lessons || []), newLesson(m)] })));
        setExpanded((prev) => ({ ...prev, [modId]: true }));
      },
      onEditLesson: (modId, lesId) => setEditLesson({ modId, lesId }),
      onMoveLesson: (modId, lesId, direction) =>
        mutate((mods) =>
          mods.map((m) => {
            if (m.id !== modId) return m;
            const lessons = m.lessons || [];
            return { ...m, lessons: moveItem(lessons, lessons.findIndex((l) => l.id === lesId), direction) };
          })
        ),
      onToggleFree: (modId, lesId) =>
        mutate((mods) => mods.map((m) => (m.id !== modId ? m : { ...m, lessons: (m.lessons || []).map((l) => (l.id === lesId ? { ...l, isFreePreview: !l.isFreePreview } : l)) }))),
      onToggleAssessments: (modId, next) => mutate((mods) => mods.map((m) => (m.id === modId ? { ...m, hasTwoAssessments: next } : m))),
    }),
    [mutate]
  );

  const addPhase = () => {
    const phase = newPhase(modules, true);
    mutate((mods) => [...mods, phase]);
    setExpanded((prev) => ({ ...prev, [phase.id]: true }));
  };

  const toggleExpandAll = () => {
    const allExpanded = modules.every((m) => expanded[m.id]);
    setExpanded(Object.fromEntries(modules.map((m) => [m.id, !allExpanded])));
  };

  const loadTemplate = async (key: string) => {
    const template = CURRICULUM_TEMPLATES[key];
    if (!template) return;
    setTemplatesOpen(false);
    const proceed =
      modules.length === 0 ||
      (await confirmAsync({
        title: "Load template?",
        message: `Load "${template.name}" (${template.tag})? This will replace current unsaved curriculum with ${template.modules.length} structured module(s).`,
        confirmText: "Load",
      }));
    if (!proceed) return;
    const fresh = templateModules(key);
    mutate(() => fresh);
    setExpanded(Object.fromEntries(fresh.map((m) => [m.id, true])));
  };

  const openBulk = (target: string) => {
    setBulkTarget(target);
    setBulkOpen(true);
  };

  const applyPaste = () => {
    if (!bulkText.trim()) {
      setBulkOpen(false);
      return;
    }
    const result = applyBulk(modules, bulkMode, bulkTarget, bulkText);
    mutate(() => result.modules);
    if (result.expand.length) setExpanded((prev) => ({ ...prev, ...Object.fromEntries(result.expand.map((modId) => [modId, true])) }));
    setBulkText("");
    setBulkOpen(false);
  };

  const save = async () => {
    if (!id) return;
    setSaving(true);
    setSaveError("");
    try {
      await api.put(`/api/courses/${id}/curriculum`, { curriculum: modules });
      setDirty(false);
      toast.success("Curriculum saved successfully!");
    } catch (e) {
      const message = errorMessage(e, "Failed to save curriculum.");
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const pullToRefresh = async () => {
    if (dirty && !(await confirmAsync({ title: "Reload the curriculum?", message: "Your unsaved changes will be lost.", confirmText: "Reload", destructive: true }))) return;
    await refresh();
  };

  const printDocument = async () => {
    try {
      await shareHtmlAsPdf(documentHtml(courseTitle, courseCode, modules), `${courseTitle} syllabus`);
    } catch (e) {
      toast.error(errorMessage(e, "Could not make the PDF."));
    }
  };

  /* ─── What the builder shows: phases whose title or classes match the search ─── */
  const visible = useMemo(() => {
    const q = search.trim();
    return modules
      .map((mod, index) => ({ mod, index }))
      .filter(({ mod }) => !q || mod.title.toLowerCase().includes(q.toLowerCase()) || (mod.lessons || []).some((l) => lessonMatches(l, q)));
  }, [modules, search]);

  const phaseMenuIndex = phaseMenuFor ? modules.findIndex((m) => m.id === phaseMenuFor) : -1;
  const editPhaseIndex = editPhaseId ? modules.findIndex((m) => m.id === editPhaseId) : -1;
  const editingModIndex = editLesson ? modules.findIndex((m) => m.id === editLesson.modId) : -1;
  const editingLessonIndex = editLesson && editingModIndex >= 0 ? (modules[editingModIndex].lessons || []).findIndex((l) => l.id === editLesson.lesId) : -1;
  const editingLesson = editingLessonIndex >= 0 ? modules[editingModIndex].lessons[editingLessonIndex] : null;

  if (!id) {
    return (
      <Screen>
        <ErrorState title="No course chosen" message="Open a course's curriculum from the course list." />
      </Screen>
    );
  }
  if (loading && !data) {
    return (
      <Screen>
        <SkeletonCard lines={3} />
        <SkeletonList count={3} lines={4} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState title="Could not load the curriculum" message={error} onRetry={retry} />
      </Screen>
    );
  }

  const allExpanded = modules.length > 0 && modules.every((m) => expanded[m.id]);

  const header = (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <Card style={{ gap: 10 }}>
        <Row gap={6} wrap>
          <Badge label="Image-Wise Curriculum Builder" tone="success" icon="layers" />
          {courseCode ? <Badge label={courseCode} tone="neutral" /> : null}
          {dirty ? <Badge label="● Unsaved Changes" tone="warning" /> : null}
        </Row>
        <T variant="h2" numberOfLines={3}>
          {courseTitle}
        </T>
        <Row gap={8}>
          <StatPill value={stats.moduleCount} label="Phases" tone="neutral" />
          <StatPill value={stats.lessonCount} label="Classes" tone="neutral" />
          <StatPill value={stats.drillsCount} label="Live Drills" tone="success" />
          <StatPill value={stats.tasksCount} label="Portal Tasks" tone="violet" />
        </Row>
      </Card>

      <Segmented<ViewMode>
        value={viewMode}
        onChange={setViewMode}
        options={[
          { value: "builder", label: "Builder View", icon: "layout" },
          { value: "document", label: "Syllabus View", icon: "file-text" },
        ]}
      />

      <ButtonRow>
        <Button title="Templates" icon="star" variant="outline" size="sm" onPress={() => setTemplatesOpen(true)} />
        <Button title="Smart Paste" icon="zap" variant="secondary" size="sm" onPress={() => openBulk(modules[0]?.id || "new")} />
        {viewMode === "builder" && modules.length > 0 ? <Button title={allExpanded ? "Collapse All" : "Expand All"} icon={allExpanded ? "minimize-2" : "maximize-2"} variant="secondary" size="sm" onPress={toggleExpandAll} /> : null}
        {viewMode === "document" && modules.length > 0 ? (
          <>
            <Button title="Copy Formatted Text" icon="clipboard" variant="secondary" size="sm" onPress={() => void copyText(documentText(modules), "Copied!")} />
            <Button title="Print Document" icon="printer" variant="success" size="sm" onPress={() => void printDocument()} />
          </>
        ) : null}
      </ButtonRow>

      {viewMode === "builder" && modules.length > 0 ? <SearchBar value={search} onChangeText={setSearch} placeholder="Search classes or topics..." /> : null}

      {saveError ? <Banner tone="danger" message={saveError} onClose={() => setSaveError("")} /> : null}
      {dirty ? <Banner tone="warning" icon="alert-circle" message='Tap "Save Curriculum" to keep your changes in the database.' /> : null}
    </View>
  );

  const emptyCurriculum = (
    <Card>
      <EmptyState
        icon="book-open"
        tone="success"
        title="No Curriculum Defined Yet"
        message="Build your syllabus image-wise with structured Phases, Classes, Topics, Live Drills, Portal Tasks, and Teacher Checkmarks."
      />
      <View style={{ gap: 10 }}>
        <Button title="Load Sample Phase 5 Format" icon="star" variant="success" block onPress={() => void loadTemplate("phase5_madd")} />
        <Button title="Create First Phase" icon="plus" variant="outline" block onPress={addPhase} />
        <Button title="Smart Paste Text" icon="zap" variant="secondary" block onPress={() => openBulk("new")} />
      </View>
    </Card>
  );

  return (
    <>
      <Screen
        scroll={false}
        padded={false}
        footer={
          // Each button starts at its own label's width and grows into the spare room, so on a narrow
          // phone or with large system text the pair drops onto two full-width lines instead of cutting a label short
          <Row wrap>
            <Button title="Add New Phase" icon="plus" variant="outline" style={{ flexGrow: 1, flexShrink: 1 }} onPress={addPhase} />
            <Button title="Save Curriculum" icon="check" variant="success" style={{ flexGrow: 1, flexShrink: 1 }} loading={saving} onPress={save} />
          </Row>
        }
      >
        <FlatList
          data={viewMode === "builder" ? visible : []}
          keyExtractor={(item) => item.mod.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ItemSeparatorComponent={Gap}
          ListHeaderComponent={header}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void pullToRefresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          renderItem={({ item }) => <ModuleCard mod={item.mod} index={item.index} expanded={!!expanded[item.mod.id]} search={search.trim()} handlers={handlers} />}
          ListEmptyComponent={
            viewMode !== "builder" ? undefined : modules.length === 0 ? (
              emptyCurriculum
            ) : (
              <EmptyState icon="search" title="Nothing matches" message="No phase or class matches your search." actionLabel="Clear search" onAction={() => setSearch("")} />
            )
          }
          ListFooterComponent={viewMode === "document" ? modules.length === 0 ? emptyCurriculum : <DocumentView title={courseTitle} code={courseCode} modules={modules} /> : undefined}
        />
      </Screen>

      <ActionMenu
        visible={phaseMenuIndex >= 0}
        onClose={() => setPhaseMenuFor(null)}
        title={phaseMenuIndex >= 0 ? `Phase ${phaseMenuIndex + 1}` : "Phase"}
        subtitle={phaseMenuIndex >= 0 ? modules[phaseMenuIndex].title : undefined}
        actions={[
          { key: "edit", label: "Edit Phase", description: "Title, duration and assessments", icon: "edit-2", onPress: () => setEditPhaseId(modules[phaseMenuIndex]?.id ?? null) },
          { key: "add", label: "Add Class to this Phase", icon: "plus", onPress: () => handlers.onAddLesson(modules[phaseMenuIndex]?.id ?? "") },
          { key: "up", label: "Move Phase Up", icon: "arrow-up", disabled: phaseMenuIndex <= 0, onPress: () => mutate((mods) => moveItem(mods, phaseMenuIndex, "up")) },
          { key: "down", label: "Move Phase Down", icon: "arrow-down", disabled: phaseMenuIndex >= modules.length - 1, onPress: () => mutate((mods) => moveItem(mods, phaseMenuIndex, "down")) },
          {
            key: "duplicate",
            label: "Duplicate Phase",
            icon: "copy",
            onPress: () => {
              const src = modules[phaseMenuIndex];
              if (!src) return;
              const copy = duplicatePhase(src);
              mutate((mods) => {
                const at = mods.findIndex((m) => m.id === src.id);
                const next = [...mods];
                next.splice(at + 1, 0, copy);
                return next;
              });
              setExpanded((prev) => ({ ...prev, [copy.id]: true }));
            },
          },
          {
            key: "delete",
            label: "Delete Phase",
            icon: "trash-2",
            destructive: true,
            onPress: () => {
              const target = modules[phaseMenuIndex];
              if (!target) return;
              void confirmAsync({ title: "Delete phase?", message: "Are you sure you want to delete this module and all its classes?", confirmText: "Delete", destructive: true }).then((ok) => {
                if (ok) mutate((mods) => mods.filter((m) => m.id !== target.id));
              });
            },
          },
        ]}
      />

      <PhaseEditSheet
        mod={editPhaseIndex >= 0 ? modules[editPhaseIndex] : null}
        index={Math.max(0, editPhaseIndex)}
        onChange={(field, value) => {
          if (editPhaseId) updateModule(editPhaseId, field, value);
        }}
        onClose={() => setEditPhaseId(null)}
      />

      <LessonEditSheet
        lesson={editingLesson}
        subtitle={editingLesson ? `Class ${editingLessonIndex + 1} · Phase ${editingModIndex + 1}` : undefined}
        onChange={(field, value) => {
          if (editLesson) updateLesson(editLesson.modId, editLesson.lesId, field, value);
        }}
        onDelete={() => {
          const target = editLesson;
          if (!target) return;
          void confirmAsync({ title: "Delete class?", message: "This class will be removed from the phase.", confirmText: "Delete", destructive: true }).then((ok) => {
            if (!ok) return;
            setEditLesson(null);
            mutate((mods) => mods.map((m) => (m.id !== target.modId ? m : { ...m, lessons: (m.lessons || []).filter((l) => l.id !== target.lesId) })));
          });
        }}
        onClose={() => setEditLesson(null)}
      />

      <TemplatesSheet visible={templatesOpen} onPick={(key) => void loadTemplate(key)} onClose={() => setTemplatesOpen(false)} />

      <BulkPasteSheet
        visible={bulkOpen}
        modules={modules}
        mode={bulkMode}
        onModeChange={setBulkMode}
        target={bulkTarget}
        onTargetChange={setBulkTarget}
        text={bulkText}
        onTextChange={setBulkText}
        onApply={applyPaste}
        onClose={() => setBulkOpen(false)}
      />
    </>
  );
}
