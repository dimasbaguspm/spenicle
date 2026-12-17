import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Paths, Paged, Rule, RuleCreate, RulePatch, Suggestion } from '../../shared/api/types'

type RulesPage =
  Paths['/api/categorization/rules']['get']['responses'][200]['content']['application/json']

export type RuleFilters = NonNullable<
  Paths['/api/categorization/rules']['get']['parameters']['query']
>
export type SuggestFilters = NonNullable<
  Paths['/api/categorization/suggest']['get']['parameters']['query']
>

export type RuleList = Paged<RulesPage, 'rules', Rule>

export async function listRules(filters: RuleFilters = {}): Promise<RuleList> {
  return unwrap<RuleList>(
    api.GET('/api/categorization/rules', {
      params: { query: filters },
    }),
  )
}

export async function createRule(body: RuleCreate): Promise<Rule> {
  return unwrap<Rule>(api.POST('/api/categorization/rules', { body }))
}

export async function patchRule(ref: string, body: RulePatch): Promise<Rule> {
  return unwrap<Rule>(
    api.PATCH('/api/categorization/rules/{ref}', {
      params: { path: { ref } },
      body,
    }),
  )
}

/** What the instance would pre-fill for a line, and the reason it gives. Writes nothing. */
export async function suggestCategory(filters: SuggestFilters): Promise<Suggestion> {
  return unwrap<Suggestion>(
    api.GET('/api/categorization/suggest', {
      params: { query: filters },
    }),
  )
}
