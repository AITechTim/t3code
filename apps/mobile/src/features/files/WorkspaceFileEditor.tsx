import { usePreventRemove } from "@react-navigation/native";
import {
  AuthFilesystemWriteScope,
  type EnvironmentId,
  type ProjectReadFileResult,
} from "@t3tools/contracts";
import { AsyncResult } from "effect/reactivity";
import { useGT } from "gt-react-native";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "../../components/ui/AppText";
import { Button } from "../../components/ui/Button";
import * as Dialog from "../../components/ui/Dialog";
import { projectEnvironment } from "../../state/projects";
import { readEnvironmentScope, useEnvironmentScope } from "../../state/session";
import { useAtomCommand } from "../../state/use-atom-command";
import { useAtomQueryRunner } from "../../state/use-atom-query-runner";
import { basename, matchesEditBase, originalLineEndings } from "./filePath";

export interface FileEditTarget {
  readonly environmentId: EnvironmentId;
  readonly cwd: string;
  readonly relativePath: string;
  readonly original: ProjectReadFileResult;
}

export function WorkspaceFileEditor({
  target,
  onClose,
}: {
  readonly target: FileEditTarget;
  readonly onClose: (saved: boolean) => void;
}) {
  const { environmentId, cwd, relativePath, original } = target;
  const gt = useGT();
  const insets = useSafeAreaInsets();
  const writable = useEnvironmentScope(environmentId, AuthFilesystemWriteScope);
  const read = useAtomQueryRunner(projectEnvironment.readFile, {
    refresh: true,
    reportFailure: false,
  });
  const write = useAtomCommand(projectEnvironment.writeFile, { reportFailure: false });
  const [initial] = useState(() => original.contents.replaceAll("\r\n", "\n"));
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const dirty = text !== initial;

  const cancel = () => {
    if (pending.current) return;
    if (!dirty) return onClose(false);
    Dialog.confirm({
      title: gt`Discard changes?`,
      confirmText: gt`Discard`,
      destructive: true,
      onConfirm: () => onClose(false),
    });
  };
  usePreventRemove(true, cancel);

  const persist = async () => {
    // The write RPC has no version parameter. Check a fresh read, never the cached preview.
    const current = await read({ environmentId, input: { cwd, relativePath } });
    if (
      !AsyncResult.isSuccess(current) ||
      !readEnvironmentScope(environmentId, AuthFilesystemWriteScope)
    ) {
      Dialog.alert(
        gt`Could not save file`,
        gt`Check your connection and file permissions, then try again.`,
      );
      return;
    }
    if (!matchesEditBase(original, current.value)) {
      Dialog.alert(
        gt`File changed on the host`,
        gt`Your edits are still here. Copy them before reopening the file.`,
      );
      return;
    }
    const result = await write({
      environmentId,
      input: {
        cwd,
        relativePath,
        contents: originalLineEndings(original.contents, text),
      },
    });
    if (!AsyncResult.isSuccess(result)) {
      Dialog.alert(
        gt`Could not save file`,
        gt`Check your connection and file permissions, then try again.`,
      );
      return;
    }
    onClose(true);
  };

  const save = () => {
    if (!dirty || pending.current || !writable) return;
    pending.current = true;
    setSaving(true);
    void persist().finally(() => {
      pending.current = false;
      setSaving(false);
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-sheet"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="flex-row items-center gap-2 border-b border-border px-3 py-2">
        <Button label={gt`Cancel`} tone="text" size="compact" disabled={saving} onPress={cancel} />
        <View className="flex-1">
          <AppText numberOfLines={1} className="text-center font-semibold">
            {dirty ? "● " : ""}
            {basename(relativePath)}
          </AppText>
          <AppText
            numberOfLines={1}
            ellipsizeMode="middle"
            className="text-center text-xs text-muted-foreground"
          >
            {relativePath}
          </AppText>
        </View>
        <Button
          label={gt`Save`}
          tone="primary"
          size="compact"
          loading={saving}
          disabled={!writable || !dirty || saving}
          onPress={save}
        />
      </View>
      {!writable ? (
        <AppText className="px-4 py-2 text-danger">{gt`Reconnect with write access to save your edits.`}</AppText>
      ) : null}
      <TextInput
        className="flex-1 px-4 py-3 font-mono text-foreground"
        style={{ textAlignVertical: "top" }}
        accessibilityLabel={gt`Edit file`}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        smartInsertDelete={false}
        multiline
        editable={!saving}
        value={text}
        onChangeText={setText}
      />
    </KeyboardAvoidingView>
  );
}
