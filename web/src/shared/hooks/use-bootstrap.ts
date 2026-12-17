import { useQuery } from '@tanstack/react-query'

import { fetchBootstrap, bootstrapKey } from '@/shared/api/bootstrap'

export function useBootstrap() {
  return useQuery({
    queryKey: bootstrapKey,
    queryFn: fetchBootstrap,
    staleTime: 0,
    retry: false,
  })
}
