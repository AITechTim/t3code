import {
  AuthFilesystemReadScope,
  type AssetResource,
  type EnvironmentId,
} from "@t3tools/contracts";
import { useGT } from "gt-react-native";
import { useEffect, useRef, useState } from "react";
import { Platform, ToastAndroid } from "react-native";

import * as Dialog from "../../components/ui/Dialog";
import { downloadAttachmentForPreview } from "../../lib/attachmentDownload";
import { beginForegroundHandoff } from "../../lib/foreground-handoff";
import { useRefreshAssetUrl } from "../../state/assets";
import { readEnvironmentScope } from "../../state/session";

export function useWorkspaceFileDownload(
  environmentId: EnvironmentId | null,
  resource: AssetResource | null,
) {
  const gt = useGT();
  const refresh = useRefreshAssetUrl(environmentId, resource);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- stop transfers when the file screen closes
  useEffect(() => () => request.current?.abort(), []);

  const download = async (name: string) => {
    if (!environmentId || !resource || request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    setBusy(true);
    await downloadOriginal(environmentId, name, signal, refresh)
      .then((saved) => {
        if (saved && !signal.aborted) ToastAndroid.show(gt`File downloaded`, ToastAndroid.SHORT);
      })
      .catch((error: unknown) => {
        if (
          signal.aborted ||
          (error instanceof Error && "code" in error && error.code === "ERR_PICKER_CANCELLED")
        )
          return;
        Dialog.alert(
          gt`Could not download file`,
          gt`Check your connection and choose a folder without a file of the same name.`,
        );
      })
      .finally(() => {
        request.current = null;
        if (!signal.aborted) setBusy(false);
      });
  };
  return { busy, download };
}

async function downloadOriginal(
  environmentId: EnvironmentId,
  name: string,
  signal: AbortSignal,
  refresh: () => Promise<string | null>,
) {
  const { Directory, File } = await import("expo-file-system");
  if (signal.aborted) return;
  const pickFolder = async () => {
    const finish = beginForegroundHandoff();
    try {
      return await Directory.pickDirectoryAsync();
    } finally {
      finish();
    }
  };
  const folder = Platform.OS === "android" ? await pickFolder() : null;
  if (signal.aborted || !readEnvironmentScope(environmentId, AuthFilesystemReadScope)) return;
  // Mint the short-lived URL after the picker. Never save the text preview as the file.
  const url = await refresh();
  if (signal.aborted) return;
  if (!url) throw new Error("File URL unavailable");
  const file = await downloadAttachmentForPreview({
    url,
    attachment: { name, mimeType: "application/octet-stream" },
    signal,
  });
  if (!file) return;
  try {
    if (signal.aborted || !readEnvironmentScope(environmentId, AuthFilesystemReadScope)) return;
    if (folder) {
      await new File(file.uri).copy(folder, { overwrite: false });
      return true;
    } else {
      await file.share(signal);
    }
  } finally {
    file.dispose();
  }
}
