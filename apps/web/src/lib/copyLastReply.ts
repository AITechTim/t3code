import type { ScopedThreadRef } from "@t3tools/contracts";
import { msg } from "gt-react";

import { lastAssistantReplyForCopy } from "../components/chat/MessagesTimeline.logic";
import { stackedThreadToast, toastManager } from "../components/ui/toast";
import { writeTextToClipboard } from "../hooks/useCopyToClipboard";
import { m } from "../i18n/messages";
import { readThreadProjection } from "../state/entities";

export async function copyLastReply(ref: ScopedThreadRef): Promise<void> {
  const projection = readThreadProjection(ref);
  const text = projection && lastAssistantReplyForCopy(projection);
  if (!text) {
    toastManager.add(
      stackedThreadToast({ type: "info", title: m(msg("No completed assistant reply to copy.")) }),
    );
    return;
  }
  try {
    await writeTextToClipboard(text);
    toastManager.add(
      stackedThreadToast({ type: "success", title: m(msg("Copied!")), timeout: 2500 }),
    );
  } catch {
    toastManager.add(
      stackedThreadToast({ type: "error", title: m(msg("Failed to copy text to the clipboard.")) }),
    );
  }
}
