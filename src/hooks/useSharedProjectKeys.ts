import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/hooks/useAuth";
import { STALE_TIME } from "@/lib/queryCacheConfig";
import { queryKeys } from "@/lib/queryKeys";
import { sharedProjectKeysService } from "@/services/sharedProjectKeys/sharedProjectKeysService";

/**
 * Loads shared-project service role keys once the signed-in user is an active
 * admin. The query is disabled on the login screen.
 */
export function useSharedProjectKeys() {
  const { isActiveAdmin } = useAuth();

  const { isPending, fetchStatus, error } = useQuery({
    queryKey: queryKeys.sharedProjectKeys(),
    queryFn: () => sharedProjectKeysService.reload(),
    enabled: isActiveAdmin,
    staleTime: STALE_TIME.sharedProjectKeys,
  });

  return {
    isLoading: isActiveAdmin && isPending && fetchStatus !== "idle",
    error,
  };
}
