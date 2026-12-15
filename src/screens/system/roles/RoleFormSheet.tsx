import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { tapFeedback } from "@/lib/device";
import { PERMISSION_MODULES, getModulePermissionSummary, type CrudAction, type PermissionModule } from "@/lib/permissions";
import { CrudChip } from "@/screens/system/roles/CrudChip";
import { allFullAccess, allReadOnly, clearGroup, filterGroups, grantedActionCount, setGroupFull, setGroupReadOnly, setModuleReadOnly, toggleAction, toggleModuleFull } from "@/screens/system/roles/matrix";
import { ACTION_CHIPS, type Role } from "@/screens/system/roles/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, ButtonRow, Icon, Input, ProgressBar, Row, SearchBar, Sheet, T, toast } from "@/ui";

const TOTAL_ACTIONS = PERMISSION_MODULES.length * 4;

interface ModuleRowProps {
  module: PermissionModule;
  /** Read, Create, Update, Delete: separate flags so the memoised row only redraws when its own state changes */
  r: boolean;
  cr: boolean;
  u: boolean;
  d: boolean;
  isFull: boolean;
  isReadOnly: boolean;
  onAction: (moduleId: string, action: CrudAction) => void;
  onReadOnly: (moduleId: string) => void;
  onFull: (moduleId: string) => void;
}

/** One module: its name, the four action toggles and the row's "Read" / "Full" shortcuts */
const ModuleRow = React.memo(function ModuleRow({ module, r, cr, u, d, isFull, isReadOnly, onAction, onReadOnly, onFull }: ModuleRowProps) {
  const { c } = useTheme();
  const states = [r, cr, u, d];
  return (
    <View style={{ paddingHorizontal: 12, paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: c.border }}>
      <Row gap={6} wrap>
        <T variant="bodyStrong">{module.label}</T>
        {isReadOnly ? <Badge label="Read-Only" tone="primary" /> : null}
        {isFull ? <Badge label="Full Access" tone="success" /> : null}
      </Row>
      {module.description ? (
        <T variant="small" color="muted" numberOfLines={3}>
          {module.description}
        </T>
      ) : null}
      <Row gap={6}>
        {ACTION_CHIPS.map((a, i) => (
          <CrudChip key={a.id} short={a.short} label={`${a.label} ${module.label}`} tone={a.tone} on={states[i]} onPress={() => onAction(module.id, a.id)} />
        ))}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => onReadOnly(module.id)} accessibilityRole="button" accessibilityLabel={`Read only ${module.label}`} hitSlop={4} style={{ paddingHorizontal: 10, height: 40, justifyContent: "center", borderRadius: radius.sm }}>
          <T variant="smallStrong" color="primary">
            Read
          </T>
        </Pressable>
        <Pressable onPress={() => onFull(module.id)} accessibilityRole="button" accessibilityLabel={`Full access ${module.label}`} hitSlop={4} style={{ paddingHorizontal: 10, height: 40, justifyContent: "center", borderRadius: radius.sm }}>
          <T variant="smallStrong" color="success">
            Full
          </T>
        </Pressable>
      </Row>
    </View>
  );
});

/** A small tinted text button for the group and page presets */
function PresetButton({ label, tone, icon, onPress }: { label: string; tone: "primary" | "success" | "neutral"; icon?: "eye" | "check-square"; onPress: () => void }) {
  const { c } = useTheme();
  const look = tone === "primary" ? { bg: c.primarySoft, fg: c.primaryText } : tone === "success" ? { bg: c.successSoft, fg: c.successText } : { bg: c.surfaceAlt, fg: c.textMuted };
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 36, borderRadius: radius.sm + 2, backgroundColor: look.bg, opacity: pressed ? 0.75 : 1 })}>
      {icon ? <Icon name={icon} size={14} color={look.fg} /> : null}
      <T variant="smallStrong" color={look.fg}>
        {label}
      </T>
    </Pressable>
  );
}

interface RoleFormSheetProps {
  visible: boolean;
  /** The role being edited; null to create one */
  role: Role | null;
  onClose: () => void;
  onSaved: () => void;
}

/** The website's "Create / Edit Role with CRUD Permissions" dialog, with the per-module permission matrix */
export function RoleFormSheet({ visible, role, onClose, onSaved }: RoleFormSheetProps) {
  const { c } = useTheme();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Start from the role (or blank) every time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setName(role?.name ?? "");
    setDescription(role?.description ?? "");
    setPermissions(role?.permissions ? [...role.permissions] : []);
    setSearch("");
    setExpanded([]);
    setError("");
  }, [visible, role]);

  const groups = useMemo(() => filterGroups(search), [search]);
  const granted = useMemo(() => grantedActionCount(permissions), [permissions]);
  const isWildcard = permissions.includes("*");
  // While searching every matching group is open, so the matches are visible straight away
  const isOpen = (group: string) => !!search.trim() || expanded.includes(group);

  const onAction = useCallback((moduleId: string, action: CrudAction) => {
    tapFeedback();
    setPermissions((prev) => toggleAction(prev, moduleId, action));
  }, []);
  const onReadOnly = useCallback((moduleId: string) => setPermissions((prev) => setModuleReadOnly(prev, moduleId)), []);
  const onFull = useCallback((moduleId: string) => setPermissions((prev) => toggleModuleFull(prev, moduleId)), []);

  const toggleGroup = (group: string) => setExpanded((prev) => (prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]));

  const save = async () => {
    // The banner sits above the matrix, which may be scrolled out of view: also raise a pop-up
    const fail = (text: string) => {
      setError(text);
      toast.error(text);
    };
    setError("");
    if (!name.trim()) return fail("Role name is required.");
    setSaving(true);
    try {
      const body = { name, description, permissions };
      if (role) await api.put("/api/roles", { ...body, _id: role._id });
      else await api.post("/api/roles", body);
      toast.success(role ? "Role updated!" : "Role created!");
      onSaved();
      onClose();
    } catch (e) {
      fail(errorMessage(e, "Failed to save role."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title={role ? "Edit Role & CRUD Permissions" : "Create Role with CRUD Permissions"}
      subtitle="Define precise Read-Only, Create, Update, and Delete access per module"
      footer={
        <>
          <Row gap={6} align="flex-start">
            <Icon name="info" size={14} color={c.violet} style={{ marginTop: 2 }} />
            <T variant="caption" color="muted" style={{ flex: 1 }}>
              Users assigned to this role receive these granular permissions immediately on their next request.
            </T>
          </Row>
          <Row>
            <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
            <Button title={saving ? "Saving..." : role ? "Update Role" : "Create Role"} variant="navy" block style={{ flex: 1 }} loading={saving} onPress={save} />
          </Row>
        </>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}

      <Input label="Role Name" required value={name} onChangeText={setName} placeholder="e.g. Finance Officer, Support Executive" />
      <Input label="Description" value={description} onChangeText={setDescription} placeholder="Brief role summary or purpose" />

      {/* Live count of what the role grants */}
      <View style={{ gap: 6 }}>
        <Row justify="space-between">
          <T variant="smallStrong">Permissions</T>
          <T variant="smallStrong" color="muted">
            {isWildcard ? "Wildcard (*): everything" : `${granted} of ${TOTAL_ACTIONS} actions granted`}
          </T>
        </Row>
        <ProgressBar value={isWildcard ? TOTAL_ACTIONS : granted} max={TOTAL_ACTIONS} tone="success" height={6} />
        <T variant="caption" color="faint">
          {permissions.length} permission entries will be saved
        </T>
      </View>

      <ButtonRow>
        <PresetButton label="Read-Only All" tone="primary" icon="eye" onPress={() => setPermissions(allReadOnly())} />
        <PresetButton label="Full Access All" tone="success" icon="check-square" onPress={() => setPermissions(allFullAccess())} />
        <PresetButton label="Clear All" tone="neutral" onPress={() => setPermissions([])} />
      </ButtonRow>

      {isWildcard ? (
        <Banner
          tone="violet"
          icon="star"
          title="Full wildcard access (*)"
          message="This role has every permission through the * wildcard, so the switches below cannot turn single actions off. Tap Clear All (or a preset) to set permissions one by one."
        />
      ) : null}

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search modules..." />

      {groups.length === 0 ? (
        <T color="muted" center style={{ paddingVertical: 20 }}>
          No module matches your search.
        </T>
      ) : null}

      {groups.map(([group, modules]) => {
        const open = isOpen(group);
        const selected = grantedActionCount(permissions, modules);
        return (
          <View key={group} style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.lg, overflow: "hidden" }}>
            <Pressable
              onPress={() => toggleGroup(group)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 12, backgroundColor: c.surfaceAlt }}
            >
              <T variant="label" style={{ flex: 1 }}>
                {group}
              </T>
              <Badge label={`${selected}/${modules.length * 4}`} tone={selected > 0 ? "success" : "neutral"} />
              <Icon name={open ? "chevron-up" : "chevron-down"} size={18} color={c.textFaint} />
            </Pressable>
            <ButtonRow style={{ paddingHorizontal: 12, paddingVertical: 10 }}>
              <PresetButton label="Read-Only Group" tone="primary" onPress={() => setPermissions((prev) => setGroupReadOnly(prev, group))} />
              <PresetButton label="Full Group" tone="success" onPress={() => setPermissions((prev) => setGroupFull(prev, group))} />
              <PresetButton label="Clear" tone="neutral" onPress={() => setPermissions((prev) => clearGroup(prev, group))} />
            </ButtonRow>
            {open
              ? modules.map((m) => {
                  const s = getModulePermissionSummary(permissions, m.id);
                  return (
                    <ModuleRow
                      key={m.id}
                      module={m}
                      r={s.hasRead}
                      cr={s.hasCreate}
                      u={s.hasUpdate}
                      d={s.hasDelete}
                      isFull={s.isFull}
                      isReadOnly={s.isReadOnly}
                      onAction={onAction}
                      onReadOnly={onReadOnly}
                      onFull={onFull}
                    />
                  );
                })
              : null}
          </View>
        );
      })}
    </Sheet>
  );
}
