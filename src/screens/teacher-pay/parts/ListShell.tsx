import React from "react";
import { FlatList, RefreshControl, View, type ListRenderItem } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/theme/ThemeContext";
import { Screen } from "@/ui";

interface ListShellProps<T> {
  data: readonly T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  /** Everything above the list (KPIs, filters…), laid out with the page's 16 px gaps */
  header?: React.ReactElement | null;
  /** Shown instead of the rows when `data` is empty */
  empty?: React.ReactElement | null;
  /** Content under the rows */
  footer?: React.ReactElement | null;
  refreshing: boolean;
  onRefresh: () => void | Promise<void>;
  /** Room at the bottom for a floating button */
  fabSpace?: boolean;
  extraData?: unknown;
}

const Gap = () => <View style={{ height: 12 }} />;

/**
 * A page whose body is one long list: the rows render lazily in a FlatList (salary sheets can run to hundreds
 * of teachers), with the page's header content scrolling above them and pull-to-refresh on the whole page.
 */
export function ListShell<T>({ data, renderItem, keyExtractor, header, empty, footer, refreshing, onRefresh, fabSpace, extraData }: ListShellProps<T>) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={data}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={extraData}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={10}
        windowSize={9}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 + insets.bottom + (fabSpace ? 72 : 0) }}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={header ? <View style={{ gap: 16, marginBottom: 16 }}>{header}</View> : undefined}
        ListEmptyComponent={empty ?? undefined}
        ListFooterComponent={footer ? <View style={{ gap: 16, marginTop: 16 }}>{footer}</View> : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
      />
    </Screen>
  );
}
