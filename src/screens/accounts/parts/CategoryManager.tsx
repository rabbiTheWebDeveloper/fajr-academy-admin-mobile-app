import React, { useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { useAccountsCall } from "@/screens/accounts/AccountsLock";
import type { ApiResult } from "@/screens/accounts/api";
import type { CategoryView, Direction } from "@/screens/accounts/lib/shared";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Divider, ErrorState, IconButton, Input, Row, Segmented, Select, Sheet, Skeleton, T } from "@/ui";

/** Mirrors the website's CategoryManager.tsx: add, rename and delete payment categories. */

interface Permissions {
  create: boolean;
  update: boolean;
  delete: boolean;
}

interface Props {
  categories: CategoryView[] | null;
  error: string;
  onRetry: () => void;
  can: Permissions;
  onChanged: (message: string) => void;
  onClose: () => void;
}

export function CategoryManagerSheet({ categories, error, onRetry, can, onChanged, onClose }: Props) {
  const [direction, setDirection] = useState<Direction>("in");
  const countOf = (d: Direction) => categories?.filter((c) => c.direction === d).length;

  return (
    <Sheet visible onClose={onClose} title="Payment categories" full>
      <T variant="small" color="muted">
        Every transaction is filed under a category. Categories marked Finance receive sales from the Finance page automatically; you can rename them but not delete them.
      </T>
      {error && !categories ? (
        <ErrorState compact title="Could not load categories" message={error} onRetry={onRetry} />
      ) : (
        <>
          <Segmented
            value={direction}
            onChange={setDirection}
            options={[
              { value: "in", label: "Cash in", icon: "arrow-down-left", count: countOf("in") },
              { value: "out", label: "Cash out", icon: "arrow-up-right", count: countOf("out") },
            ]}
          />
          <CategoryColumn key={direction} direction={direction} categories={categories} can={can} onChanged={onChanged} />
        </>
      )}
    </Sheet>
  );
}

function CategoryColumn({ direction, categories, can, onChanged }: { direction: Direction; categories: CategoryView[] | null; can: Permissions; onChanged: (message: string) => void }) {
  const { c } = useTheme();
  const call = useAccountsCall();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = categories?.filter((cat) => cat.direction === direction) ?? null;

  const add = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await call("/categories", { method: "POST", body: { name, direction } });
      setName("");
      onChanged(res.message || "Category added.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, overflow: "hidden" }}>
        {list === null ? (
          <View style={{ padding: 14, gap: 14 }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="66%" height={14} />
            ))}
          </View>
        ) : list.length === 0 ? (
          <T variant="small" color="muted" center style={{ padding: 22 }}>
            No {direction === "in" ? "cash in" : "cash out"} categories yet.
          </T>
        ) : (
          list.map((cat, index) => (
            <View key={cat._id}>
              {index > 0 ? <Divider /> : null}
              <CategoryRow category={cat} siblings={list.filter((s) => s._id !== cat._id)} can={can} onChanged={onChanged} />
            </View>
          ))
        )}
      </View>

      {can.create ? (
        <Row align="flex-start" gap={8}>
          <Input
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder={direction === "in" ? "New cash in category" : "New cash out category"}
            accessibilityLabel={direction === "in" ? "New cash in category" : "New cash out category"}
            returnKeyType="done"
            onSubmitEditing={() => void add()}
            containerStyle={{ flex: 1 }}
          />
          <Button title="Add" icon="plus" loading={busy} disabled={!name.trim()} onPress={() => void add()} style={{ height: 46 }} />
        </Row>
      ) : null}
      {error ? (
        <T variant="small" color="danger">
          {error}
        </T>
      ) : null}
    </View>
  );
}

function CategoryRow({ category, siblings, can, onChanged }: { category: CategoryView; siblings: CategoryView[]; can: Permissions; onChanged: (message: string) => void }) {
  const { c } = useTheme();
  const call = useAccountsCall();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [name, setName] = useState(category.name);
  const [moveTo, setMoveTo] = useState(siblings[0]?._id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<ApiResult<unknown>>) => {
    setBusy(true);
    setError("");
    try {
      const res = await action();
      setMode("view");
      onChanged(res.message || "Saved.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const rename = () => {
    if (name.trim() && name.trim() !== category.name) void run(() => call(`/categories/${category._id}`, { method: "PATCH", body: { name } }));
    else setMode("view");
  };

  const remove = () => void run(() => call(`/categories/${category._id}`, { method: "DELETE", params: category.entryCount > 0 ? { moveTo } : undefined }));

  return (
    <View style={{ paddingHorizontal: 12, paddingVertical: 10, gap: 8 }}>
      {mode === "edit" ? (
        <Row gap={6}>
          <Input value={name} onChangeText={setName} maxLength={60} autoFocus accessibilityLabel="Category name" returnKeyType="done" onSubmitEditing={rename} containerStyle={{ flex: 1 }} />
          <IconButton icon="check" color={c.primary} accessibilityLabel="Save name" disabled={busy} onPress={rename} size={40} />
          <IconButton
            icon="x"
            accessibilityLabel="Cancel"
            disabled={busy}
            size={40}
            onPress={() => {
              setName(category.name);
              setMode("view");
            }}
          />
        </Row>
      ) : (
        <Row gap={8}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {category.name}
            </T>
            <T variant="caption" color="faint">
              {category.entryCount} cash book entr{category.entryCount === 1 ? "y" : "ies"}
            </T>
          </View>
          {category.linkedToSales ? <Badge label="Finance" tone="violet" icon="link-2" /> : null}
          {can.update && mode === "view" ? <IconButton icon="edit-2" accessibilityLabel={`Rename ${category.name}`} size={40} onPress={() => setMode("edit")} /> : null}
          {can.delete && !category.linkedToSales && mode === "view" ? <IconButton icon="trash-2" accessibilityLabel={`Delete ${category.name}`} size={40} onPress={() => setMode("delete")} /> : null}
        </Row>
      )}

      {mode === "delete" ? (
        <View style={{ gap: 10, padding: 10, borderRadius: radius.sm, backgroundColor: c.dangerSoft }}>
          {category.entryCount > 0 ? (
            siblings.length > 0 ? (
              <Select
                label={`Move its ${category.entryCount} transaction${category.entryCount === 1 ? "" : "s"} to`}
                value={moveTo}
                options={siblings.map((s) => ({ value: s._id, label: s.name }))}
                onChange={setMoveTo}
              />
            ) : (
              <T variant="small" color="danger">
                Add another category first, so its transactions have somewhere to go.
              </T>
            )
          ) : (
            <T variant="small" color="danger">
              Delete “{category.name}”?
            </T>
          )}
          <Row gap={8}>
            <Button title="Delete" icon="trash-2" variant="danger" size="sm" loading={busy} disabled={category.entryCount > 0 && !moveTo} onPress={remove} />
            <Button title="Cancel" variant="ghost" size="sm" disabled={busy} onPress={() => setMode("view")} />
          </Row>
        </View>
      ) : null}
      {error ? (
        <T variant="small" color="danger">
          {error}
        </T>
      ) : null}
    </View>
  );
}
