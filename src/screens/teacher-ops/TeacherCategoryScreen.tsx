import React, { memo, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { copyText } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import {
  ActionMenu,
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Fab,
  IconChip,
  InfoGrid,
  Input,
  Row,
  Screen,
  SearchBar,
  Select,
  Sheet,
  SkeletonList,
  T,
  confirmAsync,
  toast,
  type Option,
} from "@/ui";

interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  status: "active" | "inactive";
  createdAt?: string;
  updatedAt?: string;
}

interface Reply {
  success: boolean;
  categories?: Category[];
}

type FormState = { name: string; description: string; status: "active" | "inactive" };

const STATUS_OPTIONS: Option<"active" | "inactive">[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const blankForm = (): FormState => ({ name: "", description: "", status: "active" });

const CategoryCard = memo(function CategoryCard({ category, onPress }: { category: Category; onPress: (category: Category) => void }) {
  const active = category.status === "active";
  return (
    <Card onPress={() => onPress(category)} style={{ gap: 8 }}>
      <Row gap={12} align="flex-start">
        <IconChip icon="tag" tone="primary" />
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="title" numberOfLines={1}>
            {category.name}
          </T>
          <Row gap={6} wrap>
            {category.slug ? <Badge label={category.slug} tone="primary" /> : null}
            <Badge label={active ? "Active" : "Inactive"} tone={active ? "success" : "neutral"} icon={active ? "check-circle" : "pause-circle"} />
          </Row>
        </View>
      </Row>
      <T variant="small" color={category.description ? "muted" : "faint"} numberOfLines={2}>
        {category.description || "—"}
      </T>
    </Card>
  );
});

/** The whole record, for a description too long for the card */
function CategoryDetails({ category, onClose }: { category: Category | null; onClose: () => void }) {
  return (
    <Sheet visible={!!category} onClose={onClose} title={category?.name ?? "Category"}>
      {category ? (
        <InfoGrid
          showEmpty
          items={[
            { label: "Slug", value: category.slug, mono: true },
            { label: "Status", value: <Badge label={category.status === "active" ? "Active" : "Inactive"} tone={category.status === "active" ? "success" : "neutral"} /> },
            { label: "Description", value: category.description || "—", full: true },
          ]}
        />
      ) : null}
    </Sheet>
  );
}

/** Teacher Category (website /teachers/category): list, search, add, edit and delete designation categories */
export default function TeacherCategoryScreen() {
  const { c } = useTheme();
  // Add, Edit and Delete are not gated: the website page shows them to everyone who can open it,
  // and the /api/teachers/category routes check no permission

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<Reply>("/api/teachers/category");
  const [search, setSearch] = useState("");
  const [menuFor, setMenuFor] = useState<Category | null>(null);
  const [detailsFor, setDetailsFor] = useState<Category | null>(null);
  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blankForm);
  const [modalError, setModalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const categories = useMemo(() => data?.categories ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return categories.filter((cat) => cat.name.toLowerCase().includes(q) || cat.slug?.toLowerCase().includes(q) || (cat.description && cat.description.toLowerCase().includes(q)));
  }, [categories, search]);

  const openAdd = () => {
    setEditing(null);
    setForm(blankForm());
    setModalError("");
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description || "", status: cat.status });
    setModalError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (submitting) return;
    setFormOpen(false);
    setModalError("");
  };

  const submit = async () => {
    if (!form.name.trim()) {
      setModalError("Category name is required.");
      return;
    }
    setSubmitting(true);
    setModalError("");
    const body = { name: form.name.trim(), description: form.description.trim(), status: form.status };
    try {
      if (editing) {
        await api.put(`/api/teachers/category/${editing._id}`, body);
        toast.success("Teacher category updated successfully!");
      } else {
        await api.post("/api/teachers/category", body);
        toast.success("Teacher category created successfully!");
      }
      setFormOpen(false);
      setEditing(null);
      void reload();
    } catch (e) {
      setModalError(errorMessage(e, editing ? "Failed to update category." : "Failed to add category."));
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (cat: Category) => {
    const ok = await confirmAsync({
      title: "Delete Category?",
      message: `Are you sure you want to delete the category "${cat.name}"? This action cannot be undone.`,
      confirmText: "Yes, Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/teachers/category/${cat._id}`);
      toast.success("Teacher category deleted successfully!");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete category."));
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonList count={6} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState title="Could not load teacher categories" message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => <CategoryCard category={item} onPress={setMenuFor} />}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              <T variant="small" color="muted">
                Manage and organize designation categories for teachers · {categories.length} {categories.length === 1 ? "category" : "categories"}
              </T>
              <SearchBar value={search} onChangeText={setSearch} placeholder="Search category by name or description..." />
            </View>
          }
          ListEmptyComponent={
            <Card padding={0}>
              <EmptyState
                icon="award"
                title="No teacher categories found."
                message="Try refining your search or add a new category."
                actionLabel={search ? "Clear search" : "Add Category"}
                onAction={search ? () => setSearch("") : openAdd}
              />
            </Card>
          }
        />
      </Screen>

      <Fab label="Add Category" onPress={openAdd} />

      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.name}
        subtitle={menuFor ? `${menuFor.slug} · ${menuFor.status === "active" ? "Active" : "Inactive"}` : undefined}
        actions={[
          { key: "details", label: "Details", icon: "info", onPress: () => menuFor && setDetailsFor(menuFor) },
          { key: "copy", label: "Copy slug", icon: "copy", hidden: !menuFor?.slug, onPress: () => void copyText(menuFor?.slug ?? "", "Slug copied") },
          { key: "edit", label: "Edit Category", icon: "edit-2", onPress: () => menuFor && openEdit(menuFor) },
          { key: "delete", label: "Delete Category", icon: "trash-2", destructive: true, onPress: () => menuFor && void remove(menuFor) },
        ]}
      />

      <CategoryDetails category={detailsFor} onClose={() => setDetailsFor(null)} />

      <Sheet
        visible={formOpen}
        onClose={closeForm}
        title={editing ? "Edit Teacher Category" : "Add Teacher Category"}
        footer={
          <Row gap={10}>
            <Button title="Cancel" variant="secondary" onPress={closeForm} disabled={submitting} style={{ flex: 1 }} block />
            <Button title={submitting ? (editing ? "Updating..." : "Saving...") : editing ? "Save Changes" : "Save Category"} icon="save" onPress={() => void submit()} loading={submitting} style={{ flex: 1 }} block />
          </Row>
        }
      >
        {modalError ? <Banner tone="danger" message={modalError} /> : null}
        <Input
          label="Category Name"
          required
          value={form.name}
          onChangeText={(v) => {
            setModalError("");
            setForm((prev) => ({ ...prev, name: v }));
          }}
          placeholder="e.g. Senior Teacher"
          autoCapitalize="words"
        />
        <Input label="Description" multiline value={form.description} onChangeText={(v) => setForm((prev) => ({ ...prev, description: v }))} placeholder="Optional details about this category..." />
        <Select label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(v) => setForm((prev) => ({ ...prev, status: v }))} />
      </Sheet>
    </>
  );
}
