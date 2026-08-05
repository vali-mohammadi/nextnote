import type { ArrayField, Field } from 'payload'

/**
 * `metric` — one of the two shared shapes from ticket 08.
 *
 * `value` is **free text, not a number**, so `3.4×`, `+40%` and `£2.1m` all work. A
 * number-plus-unit pair would be fussier and less expressive.
 *
 * One shape, three homes: `caseStudies.results` (here), plus `hero.facts` and
 * `statsBand.stats` in the block configs (ticket 11) — import `metricArray` there
 * rather than redeclaring these two fields.
 */
export const metricFields: Field[] = [
  {
    name: 'label',
    type: 'text',
    required: true,
    admin: {
      description: 'What was measured. Plainspoken — "Time to first draft", not "Efficiency KPI".',
    },
  },
  {
    name: 'value',
    type: 'text',
    required: true,
    admin: {
      description: 'Free text, so "3.4×", "+40%" and "£2.1m" are all valid.',
    },
  },
]

type MetricArrayArgs = {
  /** Field name. Keep it short — it becomes part of the generated table name. */
  name: string
  label?: string
  labels?: { plural: string; singular: string }
  description?: string
  maxRows?: number
  minRows?: number
  required?: boolean
}

export const metricArray = ({
  name,
  label,
  labels = { plural: 'Metrics', singular: 'Metric' },
  description,
  maxRows,
  minRows,
  required,
}: MetricArrayArgs): ArrayField => ({
  name,
  type: 'array',
  fields: metricFields,
  ...(label ? { label } : {}),
  labels,
  ...(typeof maxRows === 'number' ? { maxRows } : {}),
  ...(typeof minRows === 'number' ? { minRows } : {}),
  ...(required ? { required } : {}),
  admin: {
    initCollapsed: false,
    ...(description ? { description } : {}),
  },
})
