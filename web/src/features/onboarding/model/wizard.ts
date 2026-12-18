export const wizardSteps = ['basics', 'capture', 'world', 'start'] as const

export type WizardStep = (typeof wizardSteps)[number]

/** The first step stays out of the URL, like every other default route value. */
export type WizardSearch = {
  step?: Exclude<WizardStep, 'basics'> | undefined
}

export function wizardSearch(raw: Record<string, unknown>): WizardSearch {
  const step = raw.step

  return step === 'capture' || step === 'world' || step === 'start' ? { step } : {}
}

export function wizardStepOf(search: WizardSearch): WizardStep {
  return search.step ?? 'basics'
}

export function wizardStepIndex(step: WizardStep): number {
  return wizardSteps.findIndex((candidate) => candidate === step)
}

export function wizardSearchFor(step: WizardStep): WizardSearch {
  return step === 'basics' ? {} : { step }
}
