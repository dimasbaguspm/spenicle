import { useMutation, useQuery } from '@tanstack/react-query'

import { queryClient } from '@/shared/api/query'
import {
  createDatabase,
  fetchDatabases,
  switchDatabase,
  type CreateDatabaseBody,
  type SwitchDatabaseBody,
} from './api'

export function useDatabases() {
  return useQuery({ queryKey: ['databases'], queryFn: fetchDatabases })
}

export function useCreateDatabase() {
  return useMutation({
    mutationFn: (body: CreateDatabaseBody) => createDatabase(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['databases'] })
    },
  })
}

export function useSwitchDatabase() {
  return useMutation({
    mutationFn: (body: SwitchDatabaseBody) => switchDatabase(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['databases'] })
    },
  })
}
