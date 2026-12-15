import React, { useCallback, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { formatDate, formatDateTime } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Badge, Card, EmptyState, ErrorState, Fab, IconButton, Row, Screen, SkeletonList, T, confirmAsync, toast, type ActionItem } from "@/ui";

import { NoticeFormSheet, TARGET_LABELS, type Notice } from "@/screens/ops/notices/NoticeFormSheet";

/**
 * Global Notices (website /notices): the pop-up announcements shown to teachers, students and admins.
 * Only creating is gated (POST checks notice-board: create); editing and deleting are offered on every notice, as
 * on the website, because PUT / DELETE /api/admin/notices/[id] check nothing beyond being signed in.
 */
export default function NoticesScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  const canCreate = can("notice-board", "create");

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<{ success: boolean; notices: Notice[] }>("/api/admin/notices");
  const notices = data?.notices ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | null>(null);
  const [menuFor, setMenuFor] = useState<Notice | null>(null);

  const openForm = useCallback((notice: Notice | null) => {
    setEditing(notice);
    setFormOpen(true);
  }, []);

  const remove = async (notice: Notice) => {
    const ok = await confirmAsync({ title: "Delete this notice?", message: notice.title, confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/admin/notices/${notice._id}`);
      setData((prev) => (prev ? { ...prev, notices: prev.notices.filter((n) => n._id !== notice._id) } : prev));
      toast.success("Notice deleted");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const onMenu = useCallback((notice: Notice) => setMenuFor(notice), []);

  const actions: ActionItem[] = menuFor
    ? [
        { key: "edit", label: "Edit notice", icon: "edit-2", onPress: () => openForm(menuFor) },
        { key: "delete", label: "Delete notice", icon: "trash-2", destructive: true, onPress: () => void remove(menuFor) },
      ]
    : [];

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

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={notices}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => <NoticeCard notice={item} onMenu={onMenu} onEdit={openForm} />}
          ListHeaderComponent={
            <View style={{ paddingBottom: 4 }}>
              <T variant="small" color="muted">
                Manage global pop-up announcements. {notices.length} notice{notices.length === 1 ? "" : "s"}, {notices.filter((n) => n.isActive).length} active.
              </T>
            </View>
          }
          ListEmptyComponent={
            <EmptyState icon="bell" title="No notices found" message={canCreate ? "Create one to get started!" : "No announcements have been posted yet."} actionLabel={canCreate ? "Create notice" : undefined} onAction={canCreate ? () => openForm(null) : undefined} />
          }
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: canCreate ? 96 : 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>
      {canCreate ? <Fab label="Create notice" onPress={() => openForm(null)} /> : null}
      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.title} actions={actions} />
      <NoticeFormSheet visible={formOpen} notice={editing} onClose={() => setFormOpen(false)} onSaved={() => void reload()} />
    </>
  );
}

const NoticeCard = React.memo(function NoticeCard({ notice, onMenu, onEdit }: { notice: Notice; onMenu: (n: Notice) => void; onEdit: (n: Notice) => void }) {
  const expired = !!notice.archiveDate && new Date(notice.archiveDate).getTime() < Date.now();
  return (
    <Card padding={14} style={{ gap: 8 }} onPress={() => onEdit(notice)}>
      <Row justify="space-between" align="flex-start">
        <Row gap={6} wrap style={{ flex: 1 }}>
          {notice.isActive ? <Badge label="Active" tone="success" /> : <Badge label="Inactive" tone="neutral" />}
          <Badge label={TARGET_LABELS[notice.targetRole] ?? notice.targetRole} tone="violet" icon="users" />
          {notice.modalDuration ? <Badge label={notice.modalDuration} tone="neutral" icon="clock" /> : null}
        </Row>
        <IconButton icon="more-vertical" size={34} accessibilityLabel={`Actions for ${notice.title}`} onPress={() => onMenu(notice)} />
      </Row>
      <T variant="bodyStrong" numberOfLines={2}>
        {notice.title}
      </T>
      {notice.content?.[0] ? (
        <T variant="small" color="muted" numberOfLines={2}>
          {notice.content[0]}
        </T>
      ) : null}
      <Row justify="space-between">
        <T variant="caption" color={expired ? "danger" : "faint"}>
          Archive: {notice.archiveDate ? formatDateTime(notice.archiveDate) : "Never"}
          {expired ? " (passed)" : ""}
        </T>
        {notice.createdAt ? (
          <T variant="caption" color="faint">
            {formatDate(notice.createdAt)}
          </T>
        ) : null}
      </Row>
    </Card>
  );
});
