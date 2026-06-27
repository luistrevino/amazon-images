// Shared definition of the project flow steps and their completion state.
// Used by the project layout (to render the persistent stepper) and the hub
// overview (progress + "Continue" CTA), so the logic lives in one place.

export type StepIconKey = 'upload' | 'analyze' | 'features' | 'plan' | 'generate' | 'download'

export type StepStatus = 'completed' | 'current' | 'upcoming'

export interface ProjectStep {
  id: string
  label: string
  description: string
  iconKey: StepIconKey
  href: string
  status: StepStatus
}

export interface ProjectStepFlags {
  photosCount: number
  hasInsights: boolean
  /** Briefs (image_slots) have been generated. */
  slotsExist: boolean
  /** All included briefs are approved. */
  briefsApproved: boolean
  /** All included images have been generated. */
  imagesGenerated: boolean
}

/**
 * Builds the ordered list of flow steps with a computed status. `current` is the
 * first step that is not yet completed (or the last step when everything is done).
 */
export function getProjectSteps(projectId: string, flags: ProjectStepFlags): ProjectStep[] {
  const base = `/dashboard/projects/${projectId}`

  const defs: Array<Omit<ProjectStep, 'status'> & { completed: boolean }> = [
    {
      id: 'upload',
      label: 'Upload Photos',
      description: 'Add your product photos',
      iconKey: 'upload',
      href: `${base}/upload`,
      completed: flags.photosCount > 0,
    },
    {
      id: 'analyze',
      label: 'Analyze',
      description: 'Scrape & analyze the competition',
      iconKey: 'analyze',
      href: `${base}/analysis`,
      completed: flags.hasInsights,
    },
    {
      id: 'features',
      label: 'Features',
      description: 'Confirm what to highlight',
      iconKey: 'features',
      href: `${base}/features`,
      completed: flags.slotsExist,
    },
    {
      id: 'plan',
      label: 'Plan',
      description: 'Review the recommended images',
      iconKey: 'plan',
      href: `${base}/briefs`,
      completed: flags.briefsApproved,
    },
    {
      id: 'generate',
      label: 'Generate',
      description: 'Create your images',
      iconKey: 'generate',
      href: `${base}/generate`,
      completed: flags.imagesGenerated,
    },
    {
      id: 'download',
      label: 'Download',
      description: 'Download final images',
      iconKey: 'download',
      href: `${base}/download`,
      completed: flags.imagesGenerated,
    },
  ]

  const firstIncomplete = defs.findIndex(d => !d.completed)
  const currentIndex = firstIncomplete === -1 ? defs.length - 1 : firstIncomplete

  return defs.map((d, i) => {
    const { completed, ...rest } = d
    const status: StepStatus = i === currentIndex ? 'current' : completed ? 'completed' : 'upcoming'
    return { ...rest, status }
  })
}

/** Percentage of completed steps (0–100). */
export function getProgressPercent(steps: ProjectStep[]): number {
  if (steps.length === 0) return 0
  const completed = steps.filter(s => s.status === 'completed').length
  return Math.round((completed / steps.length) * 100)
}
