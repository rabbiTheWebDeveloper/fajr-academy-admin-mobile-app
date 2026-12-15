import { toast } from "@/ui";

/**
 * A success message for a sheet that is closing. Each open sheet carries its own toast host, and a message raised
 * in the same tick as the close goes to that host, which unmounts before the message is painted. Waiting until
 * the sheet is gone sends it to the page's host instead (the kit's ActionMenu waits the same way).
 */
export function successAfterClose(message: string): void {
  setTimeout(() => toast.success(message), 250);
}
