import { afterEach, describe, expect, it, vi } from "vitest";

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  getRegistryClient: () => ({ functions: { invoke } }),
}));

import { sharedProjectKeysService } from "../sharedProjectKeysService";

afterEach(() => {
  sharedProjectKeysService.clear();
  invoke.mockReset();
});

describe("sharedProjectKeysService", () => {
  it("loads keys from the edge function once and then serves the cache", async () => {
    invoke.mockResolvedValue({
      data: { keys: { "project-1": "secret-1" } },
      error: null,
    });

    const first = await sharedProjectKeysService.ensureLoaded();
    const second = await sharedProjectKeysService.ensureLoaded();

    expect(first).toEqual({ "project-1": "secret-1" });
    expect(second).toEqual(first);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("shared-project-keys", { method: "POST" });
    expect(sharedProjectKeysService.read("project-1")).toBe("secret-1");
    expect(sharedProjectKeysService.read("project-2")).toBeUndefined();
  });

  it("reload replaces the cached keys", async () => {
    invoke
      .mockResolvedValueOnce({ data: { keys: { "project-1": "old" } }, error: null })
      .mockResolvedValueOnce({ data: { keys: { "project-1": "new" } }, error: null });

    await sharedProjectKeysService.ensureLoaded();
    const next = await sharedProjectKeysService.reload();

    expect(next["project-1"]).toBe("new");
    expect(sharedProjectKeysService.read("project-1")).toBe("new");
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("surfaces the function error message", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: new Error("Active admin access is required"),
    });

    await expect(sharedProjectKeysService.ensureLoaded()).rejects.toThrow(/active admin/i);
    expect(sharedProjectKeysService.read("project-1")).toBeUndefined();
  });
});
