import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { queryClient } from '@/shared/api/query'
import type { BudgetCreate, BudgetPatch } from '@/shared/api/types'
import { reportStatus } from '@/shared/lib/status'
import { createBudget, getBudget, listBudgets, patchBudget } from './api'

export function useBudgets(month?: string) {
  return useQuery({
    queryKey: ['budgets', month ?? 'current'],
    queryFn: () => listBudgets(month === undefined ? {} : { month }),
  })
}

/** The one budget for a category, archived included, so the category page can show or replace it. */
export function useCategoryBudget(accountRef: string) {
  return useQuery({
    queryKey: ['budgets', 'category', accountRef],
    queryFn: async () => {
      const list = await listBudgets({ include_archived: 'true' })

      return list.budgets.find((row) => row.account_ref === accountRef)
    },
  })
}

export function useBudget(ref: string, months = 12) {
  return useQuery({
    queryKey: ['budgets', 'detail', ref, months],
    queryFn: () => getBudget(ref, months),
  })
}

export function useCreateBudget() {
  return useMutation({
    mutationFn: (body: BudgetCreate) => createBudget(body),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
    },
  })
}

type PatchVars = {
  ref: string
  body: BudgetPatch
}

export function usePatchBudget() {
  const { t } = useTranslation()

  return useMutation({
    mutationFn: ({ ref, body }: PatchVars) => patchBudget(ref, body),
    onSuccess: async (_budget, { body }) => {
      if (body.archived !== undefined) {
        reportStatus({
          tone: 'done',
          message: t(body.archived ? 'status.archived' : 'status.active'),
        })
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['budgets'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
    },
  })
}
