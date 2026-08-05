/**
 * Shared field shapes. Ticket 08 settled two of them (`metric`, `link`) plus a
 * `sectionHeading` trio and the SEO tab; declare them once here and import them from
 * collections, globals and (from ticket 11 onwards) block configs.
 */
export { linkArray, linkFields, linkGroup, linkReferenceCollections } from './link'
export { metricArray, metricFields } from './metric'
export { orderField } from './order'
export { sectionHeadingFields } from './sectionHeading'
export { seoTab } from './seo'
export { slugField } from './slug'
