import React from "react";

import { EmptyState, Screen } from "@/ui";

/** Stands in for a screen that has not been built yet */
export function placeholder(title: string): React.ComponentType {
  function Placeholder() {
    return (
      <Screen>
        <EmptyState icon="tool" title={title} message="This page is being prepared for the app. Use the website for it in the meantime." />
      </Screen>
    );
  }
  Placeholder.displayName = `Placeholder(${title})`;
  return Placeholder;
}
