import { describe, expect, it } from "vite-plus/test";

import {
  resolveLegacyPlanModeEnabled,
  resolvePendingTaskInteractionMode,
  resolveProviderInteractionMode,
} from "./legacy-plan-mode";

describe("legacy-plan-mode", () => {
  it("defaults plan mode enabled unless explicitly turned off", () => {
    expect(resolveLegacyPlanModeEnabled({ loaded: false, preference: undefined })).toBe(true);
    expect(resolveLegacyPlanModeEnabled({ loaded: true, preference: undefined })).toBe(true);
    expect(resolveLegacyPlanModeEnabled({ loaded: true, preference: true })).toBe(true);
    expect(resolveLegacyPlanModeEnabled({ loaded: true, preference: false })).toBe(false);
  });

  it("clamps interactionMode to default when provider does not support the toggle", () => {
    expect(resolveProviderInteractionMode({ showInteractionModeToggle: true }, "plan")).toBe(
      "plan",
    );
    expect(resolveProviderInteractionMode({ showInteractionModeToggle: false }, "plan")).toBe(
      "default",
    );
    expect(resolveProviderInteractionMode(undefined, "plan")).toBe("default");
  });

  it("resolves pending task interaction mode from preference and provider support", () => {
    expect(
      resolvePendingTaskInteractionMode({
        planModeEnabled: true,
        draftInteractionMode: "plan",
        provider: { showInteractionModeToggle: true },
      }),
    ).toBe("plan");
    expect(
      resolvePendingTaskInteractionMode({
        planModeEnabled: false,
        draftInteractionMode: "plan",
        provider: { showInteractionModeToggle: true },
      }),
    ).toBe("default");
    expect(
      resolvePendingTaskInteractionMode({
        planModeEnabled: true,
        draftInteractionMode: "plan",
        provider: { showInteractionModeToggle: false },
      }),
    ).toBe("default");
  });
});
