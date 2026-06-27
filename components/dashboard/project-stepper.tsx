'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Upload, Search, ListChecks, FileText, Image as ImageIcon, Download, Check } from 'lucide-react'
import type { ProjectStep, StepIconKey } from '@/lib/project-steps'
import { cn } from '@/lib/utils'

const ICONS: Record<StepIconKey, React.ElementType> = {
  upload: Upload,
  analyze: Search,
  features: ListChecks,
  plan: FileText,
  generate: ImageIcon,
  download: Download,
}

interface ProjectStepperProps {
  steps: ProjectStep[]
}

export function ProjectStepper({ steps }: ProjectStepperProps) {
  const pathname = usePathname()

  return (
    <nav aria-label="Project steps" className="w-full overflow-x-auto">
      <ol className="flex items-stretch gap-2 min-w-max sm:min-w-0">
        {steps.map((step, index) => {
          const Icon = ICONS[step.iconKey]
          // The active step is the route currently being viewed.
          const isActive = pathname === step.href || pathname.startsWith(`${step.href}/`)
          const isCompleted = step.status === 'completed'

          return (
            <li key={step.id} className="flex items-center flex-1">
              <Link
                href={step.href}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'group flex flex-1 items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors cursor-pointer',
                  isActive
                    ? 'border-primary bg-primary/10 ring-1 ring-primary'
                    : 'border-border hover:border-primary/40 hover:bg-muted/50',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : isCompleted
                        ? 'bg-primary/15 text-primary'
                        : 'bg-muted text-muted-foreground',
                  )}
                >
                  {isCompleted && !isActive ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <span className="flex flex-col">
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Step {index + 1}
                  </span>
                  <span
                    className={cn(
                      'text-sm font-medium leading-tight',
                      isActive ? 'text-foreground' : isCompleted ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {step.label}
                  </span>
                </span>
              </Link>

              {index < steps.length - 1 && (
                <span className="mx-1 h-px w-3 shrink-0 bg-border" aria-hidden />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
