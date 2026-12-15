import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Banner, Button, Card, Col, Icon, MIcon, Row, Select, T, type Option } from "@/ui";

import { buildHierarchy, isCeoRoleName, teamOf, type HierarchyUser, type RoleNode } from "@/screens/system/roles/role-hierarchy";
import type { Role, UserAccount } from "@/screens/system/roles/types";

const CEO_VALUE = "__ceo__";

interface Props {
  roles: Role[];
  users: UserAccount[];
  canEdit: boolean;
  /** Saves who a role reports to (null = the CEO) */
  onMove: (roleId: string, reportsTo: string | null) => Promise<void>;
}

function Members({ users }: { users: HierarchyUser[] }) {
  if (!users.length) {
    return (
      <T variant="caption" color="faint" style={{ fontStyle: "italic" }}>
        No active user has this role.
      </T>
    );
  }
  return (
    <Col gap={6}>
      {users.map((u) => (
        <Row key={u._id} gap={8}>
          <Avatar uri={u.avatar ? absoluteUrl(u.avatar) : null} name={u.fullName} size={24} />
          <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
            {u.fullName || "Unnamed"}
            {u.designation ? <T variant="caption" color="faint">{`  ${u.designation}`}</T> : null}
          </T>
          {u.employeeId ? (
            <T variant="caption" color="faint">
              {u.employeeId}
            </T>
          ) : null}
        </Row>
      ))}
    </Col>
  );
}

/**
 * The Workflow tab of Role & Permission: who reports to whom. The CEO on top, each role indented under the role it
 * reports to, with its people. In edit mode each role gets a "Reports to" picker (never someone in its own team).
 */
export function WorkflowTab({ roles, users, canEdit, onMove }: Props) {
  const { c } = useTheme();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<string | null>(null);

  const tree = useMemo(() => buildHierarchy(roles, users), [roles, users]);
  const chartRoles = useMemo(() => roles.filter((r) => !isCeoRoleName(r.name)), [roles]);

  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const optionsFor = (roleId: string): Option[] => {
    const team = teamOf(roleId, chartRoles);
    return [{ value: CEO_VALUE, label: "CEO (top)" }, ...chartRoles.filter((r) => r._id !== roleId && !team.has(r._id)).map((r) => ({ value: r._id, label: r.name }))];
  };

  const move = async (roleId: string, value: string) => {
    setSaving(roleId);
    try {
      await onMove(roleId, value === CEO_VALUE ? null : value);
    } finally {
      setSaving(null);
    }
  };

  const renderNode = (node: RoleNode, depth: number): React.ReactNode => {
    const id = node.role._id;
    const expanded = open.has(id);
    return (
      <View key={id} style={{ marginLeft: depth ? 14 : 0, paddingLeft: depth ? 10 : 0, borderLeftWidth: depth ? 2 : 0, borderLeftColor: c.border, gap: 8 }}>
        <Card padding={12} onPress={() => toggle(id)}>
          <Row gap={8}>
            <Icon name="git-branch" size={16} color={c.primary} />
            <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {node.role.name}
            </T>
            <Badge label={`${node.members.length}`} tone="primary" icon="user" />
            {node.children.length ? <Badge label={`Team ${node.teamSize}`} tone="neutral" icon="users" /> : null}
            <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} color={c.textFaint} />
          </Row>
          {node.role.description ? (
            <T variant="caption" color="faint" numberOfLines={1}>
              {node.role.description}
            </T>
          ) : null}
          {expanded ? (
            <View style={{ marginTop: 8 }}>
              <Members users={node.members} />
            </View>
          ) : null}
          {editing ? (
            <Select<string>
              compact
              title={`${node.role.name} reports to`}
              value={roles.find((r) => r._id === id)?.reportsTo || CEO_VALUE}
              options={optionsFor(id)}
              onChange={(v) => void move(id, v)}
              disabled={saving === id}
              icon="corner-left-up"
              containerStyle={{ marginTop: 8 }}
            />
          ) : null}
        </Card>
        {node.children.map((child) => renderNode(child, depth + 1))}
      </View>
    );
  };

  return (
    <Col gap={12}>
      <Row gap={8} justify="space-between">
        <T variant="small" color="muted" style={{ flex: 1 }}>
          {tree.roleCount} roles · tap a role to see its people
        </T>
        {canEdit ? <Button title={editing ? "Done" : "Edit lines"} icon={editing ? "check" : "edit-2"} size="sm" variant={editing ? "primary" : "outline"} onPress={() => setEditing((v) => !v)} /> : null}
      </Row>
      {editing ? <Banner tone="info" message='Pick who each role reports to. A role cannot report to someone in its own team; "CEO" puts it at the top.' /> : null}

      <Card padding={14} style={{ borderRadius: radius.lg }}>
        <Row gap={8}>
          <MIcon name="crown" size={20} color={c.gold} />
          <T variant="bodyStrong" style={{ flex: 1 }}>
            CEO
          </T>
          <Badge label={`${tree.ceo.length}`} tone="warning" icon="user" />
        </Row>
        <View style={{ marginTop: 8 }}>
          <Members users={tree.ceo} />
        </View>
      </Card>

      <Col gap={8}>{tree.top.map((node) => renderNode(node, 1))}</Col>

      {tree.unplaced.length ? (
        <Card tone="warning">
          <T variant="bodyStrong">Not on the chart</T>
          <T variant="caption" color="muted" style={{ marginBottom: 8 }}>
            Active users whose role has no Role entry
          </T>
          <Members users={tree.unplaced} />
        </Card>
      ) : null}
    </Col>
  );
}
