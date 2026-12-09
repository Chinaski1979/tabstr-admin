import { resolveSharedProjectCredentials } from '@/config/sharedSupabaseProjects';
import { sharedProjectKeysService } from '@/services/sharedProjectKeys/sharedProjectKeysService';

export interface ProvisioningCredentials {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceKey: string;
}

export interface ProvisioningCredentialsInput {
  runMigrations: boolean;
  sharedProjectId?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceKey?: string;
}

/** Resolves credentials or throws (for submit). Loads shared-project keys when needed. */
export async function resolveProvisioningCredentials(
  input: ProvisioningCredentialsInput,
): Promise<ProvisioningCredentials> {
  if (input.runMigrations) {
    const supabaseUrl = input.supabaseUrl?.trim();
    const supabaseAnonKey = input.supabaseAnonKey?.trim();
    const supabaseServiceKey = input.supabaseServiceKey?.trim();
    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      throw new Error('Supabase URL, anon key, and service role key are required');
    }
    return { supabaseUrl, supabaseAnonKey, supabaseServiceKey };
  }

  if (!input.sharedProjectId) {
    throw new Error('Select a Supabase project');
  }

  await sharedProjectKeysService.ensureLoaded();
  return resolveSharedProjectCredentials(input.sharedProjectId);
}

/** Returns null when credentials are not yet complete (e.g. email check while typing). */
export async function tryResolveProvisioningCredentials(
  input: ProvisioningCredentialsInput,
): Promise<ProvisioningCredentials | null> {
  try {
    return await resolveProvisioningCredentials(input);
  } catch {
    return null;
  }
}
