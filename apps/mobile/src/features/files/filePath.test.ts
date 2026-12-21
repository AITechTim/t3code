import { describe, expect, it } from "vite-plus/test";

import {
  editableWorkspaceFile,
  matchesEditBase,
  originalLineEndings,
  fileRoutePathSegments,
  resolveFileLinkPath,
  resolveMarkdownFileLinkPath,
  resolveWorkspaceRelativeFilePath,
} from "./filePath";

describe("resolveFileLinkPath", () => {
  it.each([
    ["/home/maria/project", "~/.agents/AGENTS.md", "/home/maria/.agents/AGENTS.md"],
    ["C:\\Users\\maria\\project", "~\\.agents\\AGENTS.md", "C:\\Users\\maria\\.agents\\AGENTS.md"],
  ])("expands a home link from %s", (cwd, path, expected) => {
    expect(resolveFileLinkPath(cwd, path)).toBe(expected);
    expect(fileRoutePathSegments(expected).join("/")).toBe(expected);
  });
});

describe("resolveMarkdownFileLinkPath", () => {
  it("collapses ../ in a link relative to the markdown file's folder", () => {
    expect(resolveMarkdownFileLinkPath("/repo", "/repo/docs/internals", "../operations/a.md")).toBe(
      "/repo/docs/operations/a.md",
    );
  });

  it("keeps an absolute link's ../ for the filesystem to resolve", () => {
    expect(
      resolveMarkdownFileLinkPath("/repo", "/repo/docs", "/tmp/artifacts/link/../only.txt"),
    ).toBe("/tmp/artifacts/link/../only.txt");
  });
});

describe("resolveWorkspaceRelativeFilePath", () => {
  it("converts absolute paths inside the workspace", () => {
    expect(
      resolveWorkspaceRelativeFilePath("/Users/julius/repo", "/Users/julius/repo/src/main.ts"),
    ).toBe("src/main.ts");
    expect(resolveWorkspaceRelativeFilePath("C:\\repo", "c:\\repo\\src\\main.ts")).toBe(
      "src/main.ts",
    );
  });

  it("rejects paths outside the workspace", () => {
    expect(resolveWorkspaceRelativeFilePath("/repo", "/other/main.ts")).toBeNull();
    expect(resolveWorkspaceRelativeFilePath("/repo", "../other/main.ts")).toBeNull();
    expect(resolveWorkspaceRelativeFilePath("/repo", "/repo/../outside.txt")).toBeNull();
    expect(resolveWorkspaceRelativeFilePath(null, "/repo/main.ts")).toBeNull();
  });
});

it("only edits complete writable text with consistent line endings", () => {
  const file = { relativePath: "file.py", contents: "", byteLength: 0, truncated: false };
  expect(editableWorkspaceFile(file)).toBe(true);
  for (const fields of [
    { truncated: true },
    { readOnly: true },
    { exists: false },
    { contents: "x\r\ny\n" },
    { contents: "x\ry" },
  ]) {
    expect(editableWorkspaceFile({ ...file, ...fields })).toBe(false);
  }
  expect(originalLineEndings("x\r\n", "y\n\nz\r\n")).toBe("y\r\n\r\nz\r\n");
  expect(originalLineEndings("x\n", "y\r\nz")).toBe("y\nz");
});

it("rejects a stale edit even when the new content has the same size or only the BOM changed", () => {
  const base = { relativePath: "a.py", contents: "abc", byteLength: 3, truncated: false };
  expect(matchesEditBase(base, { ...base })).toBe(true);
  for (const change of [
    { contents: "xyz" },
    { byteLength: 6 },
    { relativePath: "b.py" },
    { readOnly: true },
    { truncated: true },
    { exists: false },
  ]) {
    expect(matchesEditBase(base, { ...base, ...change })).toBe(false);
  }
});
