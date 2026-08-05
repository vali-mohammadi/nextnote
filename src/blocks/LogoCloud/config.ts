import type { Block } from 'payload'

/**
 * `logoCloud` — a quiet row of client marks. Single-form: no variant, no alignment,
 * no background toggle.
 *
 * `name` is not decoration: it is the image's alt text, so a mark with no readable
 * wordmark still announces itself.
 */
export const LogoCloud: Block = {
  slug: 'logoCloud',
  interfaceName: 'LogoCloudBlock',
  labels: {
    plural: 'Logo clouds',
    singular: 'Logo cloud',
  },
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
      admin: {
        description: 'Small line above the row, e.g. "Trusted by". Optional.',
      },
    },
    {
      name: 'logos',
      type: 'array',
      minRows: 3,
      maxRows: 12,
      labels: { plural: 'Logos', singular: 'Logo' },
      admin: {
        initCollapsed: false,
        description: 'Three at minimum — fewer than three does not read as a row.',
      },
      fields: [
        {
          name: 'media',
          type: 'upload',
          relationTo: 'media',
          required: true,
        },
        {
          name: 'name',
          type: 'text',
          required: true,
          admin: {
            description: 'The client name. Used as the image alt text.',
          },
        },
      ],
    },
  ],
}
