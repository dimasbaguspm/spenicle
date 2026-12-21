import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Budget, BudgetCreate, BudgetDetail, BudgetPatch } from '../../shared/api/types'

export type BudgetList = {
  month: string
  budgets: Budget[]
}

export type BudgetFilters = {
  month?: string
  include_archived?: 'true' | 'false'
}

export async function listBudgets(filters: BudgetFilters = {}): Promise<BudgetList> {
  const page = await unwrap<{ month?: string; budgets?: Budget[] }>(
    api.GET('/api/budgets', { params: { query: filters } }),
  )

  return { month: page.month ?? '', budgets: page.budgets ?? [] }
}

export async function getBudget(ref: string, months = 12): Promise<BudgetDetail> {
  const detail = await unwrap<{ budget?: Budget; history?: BudgetDetail['history'] }>(
    api.GET('/api/budgets/{ref}', {
      params: { path: { ref }, query: { months } },
    }),
  )

  if (detail.budget === undefined) {
    throw new Error('budget response carried no budget')
  }

  return { budget: detail.budget, history: detail.history ?? [] }
}

export async function createBudget(body: BudgetCreate): Promise<Budget> {
  return unwrap<Budget>(api.POST('/api/budgets', { body }))
}

export async function patchBudget(ref: string, body: BudgetPatch): Promise<Budget> {
  return unwrap<Budget>(
    api.PATCH('/api/budgets/{ref}', {
      params: { path: { ref } },
      body,
    }),
  )
}
