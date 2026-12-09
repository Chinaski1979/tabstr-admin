import { FunctionsHttpError } from "@supabase/supabase-js";

import { getRegistryClient } from "@/integrations/supabase/client";

const FUNCTION_NAME = "shared-project-keys";

/**
 * In-memory copy of the keys returned by the Edge Function.
 * Null means this session has not loaded them yet. An empty object means the
 * function responded and no secrets were set.
 * TanStack Query is the trigger; this cache lets existing sync callers read
 * the same payload without a second round trip.
 */
let cached: Record<string, string> | null = null;
let inflight: Promise<Record<string, string>> | null = null;

function asKeyMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") {
    throw new Error("Shared project keys response was empty");
  }

  const keys: Record<string, string> = {};
  for (const [projectId, secret] of Object.entries(value as Record<string, unknown>)) {
    if (typeof secret === "string" && secret.length > 0) {
      keys[projectId] = secret;
    }
  }
  return keys;
}

async function readInvokeError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body && typeof body.error === "string" && body.error.length > 0) {
        return body.error;
      }
    } catch {
      // The failure body was not JSON. Fall through to the client message.
    }
  }
  return error instanceof Error ? error.message : "Could not load shared project keys";
}

async function requestKeys(): Promise<Record<string, string>> {
  const supabase = getRegistryClient();
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { method: "POST" });
  if (error) {
    throw new Error(await readInvokeError(error));
  }

  const keys = asKeyMap((data as { keys?: unknown } | null)?.keys);
  cached = keys;
  return keys;
}

export const sharedProjectKeysService = {
  /** Test helper. Pass null to mark the keys as not loaded. */
  seed(keys: Record<string, string> | null) {
    cached = keys;
    inflight = null;
  },

  clear() {
    cached = null;
    inflight = null;
  },

  read(projectId: string): string | undefined {
    const value = cached?.[projectId];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  },

  /**
   * Asks the Edge Function for the keys again. Query refetch uses this so a
   * rotated secret replaces the memory cache.
   */
  reload(): Promise<Record<string, string>> {
    if (inflight) return inflight;
    inflight = requestKeys().finally(() => {
      inflight = null;
    });
    return inflight;
  },

  /**
   * Returns the keys already loaded for this session, or loads them once.
   * Repeated calls share one request.
   */
  ensureLoaded(): Promise<Record<string, string>> {
    if (cached) return Promise.resolve(cached);
    return this.reload();
  },
};
