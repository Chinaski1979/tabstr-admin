import { sharedProjectKeysService } from "@/services/sharedProjectKeys/sharedProjectKeysService";

/**
 * Shared Supabase projects used when provisioning orgs into an existing DB.
 * supabaseUrl and supabaseAnonKey are public project settings. Service role
 * keys are loaded after login from the shared-project-keys Edge Function.
 */
export interface SharedSupabaseProject {
  id: string;
  label: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** Edge Function secret name on the registry project. */
  serviceKeySecret: string;
}

export const SHARED_SUPABASE_PROJECTS: readonly SharedSupabaseProject[] = [
  {
    id: 'project-1',
    label: 'Alfa project',
    supabaseUrl: 'https://jriafwvfwwlduldgdqjf.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpyaWFmd3Zmd3dsZHVsZGdkcWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk0MTM1MjQsImV4cCI6MjA2NDk4OTUyNH0.LD991MO8ieMToDmwYAxcB621WzPM-GXHekK-T8cYyII',
    serviceKeySecret: 'SHARED_PROJECT_1_SERVICE_KEY',
  },
  {
    id: 'project-2',
    label: 'Ballena vibes project',
    supabaseUrl: 'https://ltnivqbihulzbbxmvefz.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx0bml2cWJpaHVsemJieG12ZWZ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxMDc3MDUsImV4cCI6MjA3OTY4MzcwNX0.nYOYn_Sh7V1xfEg--Rxq3ktX2U9_8GlR7s3_OWXo-Qc',
    serviceKeySecret: 'SHARED_PROJECT_2_SERVICE_KEY',
  },
  {
    id: 'project-3',
    label: 'Aura project',
    supabaseUrl: 'https://ssyueapoolgtwkpsoqwm.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNzeXVlYXBvb2xndHdrcHNvcXdtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI2MDE3NDAsImV4cCI6MjA3ODE3Nzc0MH0.iexjr001Wlo3pGQF3Ejs0vc5eTFZBpQUD4txFE9eNBs',
    serviceKeySecret: 'SHARED_PROJECT_3_SERVICE_KEY',
  },
];

export function getSharedProject(id: string): SharedSupabaseProject | undefined {
  return SHARED_SUPABASE_PROJECTS.find((p) => p.id === id);
}

export function findSharedProjectByUrl(supabaseUrl: string): SharedSupabaseProject | undefined {
  const normalized = supabaseUrl.trim().replace(/\/+$/, '');
  return SHARED_SUPABASE_PROJECTS.find(
    (p) => p.supabaseUrl.trim().replace(/\/+$/, '') === normalized,
  );
}

/** Resolves the service role key for an org DB URL (must match a shared project). */
export function resolveOrgServiceKey(supabaseUrl: string): string {
  const project = findSharedProjectByUrl(supabaseUrl);
  if (!project) {
    throw new Error('This organization is not on a configured shared project');
  }
  return resolveSharedProjectCredentials(project.id).supabaseServiceKey;
}

/** Loads the post-login key cache, then resolves the service role key for an org URL. */
export async function resolveOrgServiceKeyWhenReady(supabaseUrl: string): Promise<string> {
  await sharedProjectKeysService.ensureLoaded();
  return resolveOrgServiceKey(supabaseUrl);
}

export function resolveSharedProjectCredentials(projectId: string): {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceKey: string;
} {
  const project = getSharedProject(projectId);
  if (!project) {
    throw new Error('Selected Supabase project not found');
  }

  const serviceKey = sharedProjectKeysService.read(project.id);
  if (!serviceKey) {
    throw new Error(`Missing ${project.serviceKeySecret} for this project`);
  }

  return {
    supabaseUrl: project.supabaseUrl,
    supabaseAnonKey: project.supabaseAnonKey,
    supabaseServiceKey: serviceKey,
  };
}
