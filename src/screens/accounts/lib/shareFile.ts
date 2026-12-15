import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { safeFileName } from "@/lib/files";

interface BrowserGlobals {
  Blob: new (parts: unknown[], options: { type: string }) => unknown;
  URL: { createObjectURL: (blob: unknown) => string };
  document: { createElement: (tag: string) => { href: string; download: string; click: () => void } };
}

/**
 * Writes a file into the app's cache and opens the share sheet. src/lib/export.ts does the same for the formats it
 * builds itself; Accounts needs it for the server's CSV and for an Excel file that keeps number formats.
 */
export async function shareFileBytes(bytes: Uint8Array | string, fileName: string, mimeType: string): Promise<void> {
  const dot = fileName.lastIndexOf(".");
  const name = dot > 0 ? `${safeFileName(fileName.slice(0, dot))}${fileName.slice(dot)}` : safeFileName(fileName);

  if (Platform.OS === "web") {
    // The browser test build has no share sheet: start a normal download instead
    const g = globalThis as unknown as BrowserGlobals;
    const link = g.document.createElement("a");
    link.href = g.URL.createObjectURL(new g.Blob([bytes], { type: mimeType }));
    link.download = name;
    link.click();
    return;
  }

  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error("This phone cannot share or save files from the app.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
