import { describe, it, expect, afterEach } from "vitest";

import { sharedProjectKeysService } from "@/services/sharedProjectKeys/sharedProjectKeysService";
import { checkDeleteCapability } from "../orgDeleteService";
import type { OrganizationRegistry } from "@/types";

const PROJECT_1_URL = "https://jriafwvfwwlduldgdqjf.supabase.co";

function fakeJwt(role: string): string {
  return `header.${btoa(JSON.stringify({ role }))}.signature`;
}

const SERVICE_JWT = fakeJwt("service_role");
const ANON_JWT = fakeJwt("anon");

function orgWithUrl(supabaseUrl: string): Pick<OrganizationRegistry, "supabaseUrl"> {
  return { supabaseUrl };
}

afterEach(() => {
  sharedProjectKeysService.clear();
});

describe("checkDeleteCapability", () => {
  it("is disabled for unknown project URLs with a reason", () => {
    const capability = checkDeleteCapability(orgWithUrl("https://unknown-project.supabase.co"));
    expect(capability.enabled).toBe(false);
    expect(capability.reason).toMatch(/not on a configured shared project/i);
    expect(capability.projectId).toBeUndefined();
  });

  it("is disabled when the service key is missing, naming the secret", () => {
    const capability = checkDeleteCapability(orgWithUrl(PROJECT_1_URL));
    expect(capability.enabled).toBe(false);
    expect(capability.reason).toBe("Missing SHARED_PROJECT_1_SERVICE_KEY for this project");
    expect(capability.projectId).toBe("project-1");
    expect(capability.envVar).toBe("SHARED_PROJECT_1_SERVICE_KEY");
  });

  it("is enabled when the loaded key is a service_role JWT", () => {
    sharedProjectKeysService.seed({ "project-1": SERVICE_JWT });
    const capability = checkDeleteCapability(orgWithUrl(PROJECT_1_URL));
    expect(capability).toEqual({
      enabled: true,
      projectId: "project-1",
      envVar: "SHARED_PROJECT_1_SERVICE_KEY",
    });
  });

  it("is disabled when the loaded key is the anon key instead of the service key", () => {
    sharedProjectKeysService.seed({ "project-1": ANON_JWT });
    const capability = checkDeleteCapability(orgWithUrl(PROJECT_1_URL));
    expect(capability.enabled).toBe(false);
    expect(capability.reason).toMatch(/service role key/i);
    expect(capability.projectId).toBe("project-1");
  });

  it("resolves the project key per shared project", () => {
    sharedProjectKeysService.seed({ "project-2": SERVICE_JWT });
    const capability = checkDeleteCapability(
      orgWithUrl("https://ltnivqbihulzbbxmvefz.supabase.co"),
    );
    expect(capability.enabled).toBe(true);
    expect(capability.envVar).toBe("SHARED_PROJECT_2_SERVICE_KEY");

    expect(checkDeleteCapability(orgWithUrl(PROJECT_1_URL)).enabled).toBe(false);
  });

  it("normalizes trailing slashes when matching the project URL", () => {
    sharedProjectKeysService.seed({ "project-1": SERVICE_JWT });
    const capability = checkDeleteCapability(orgWithUrl(`${PROJECT_1_URL}/`));
    expect(capability.enabled).toBe(true);
  });
});
