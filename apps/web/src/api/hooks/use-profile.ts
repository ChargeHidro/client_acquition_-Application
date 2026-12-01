import type { Profile } from "@caa/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../query-keys.ts";
import { useApiClient } from "../use-api-client.ts";

export function useProfile() {
  const client = useApiClient();
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => client.getProfile(),
  });
}

export function useUpdateProfile() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profile: Profile) => client.updateProfile(profile),
    onSuccess: (profile) => {
      queryClient.setQueryData(queryKeys.profile, profile);
    },
  });
}
