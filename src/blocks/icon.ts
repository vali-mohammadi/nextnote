import type { IconName } from '@/components'
import type { Service } from '@/payload-types'

/**
 * The type-level handshake between the two icon lists.
 *
 * `Icon.tsx` declares `ICON_NAMES`/`IconName` locally so the primitive does not depend
 * on generated types, and `services.icon` is a `select` with its own option list in
 * `collections/Services.ts`. Two hand-maintained lists drift. These two aliases make
 * either list gaining or losing a value a **compile error** rather than a runtime
 * `GLYPHS[name]` of `undefined`.
 *
 * The assertion lives here, not in `src/components/Icon.tsx`, because a design-system
 * primitive importing `payload-types.ts` would couple it to the CMS — and because
 * `src/components/**` is not this ticket's to edit.
 */
type GeneratedIconName = NonNullable<Service['icon']>

/** Fails to instantiate unless `Actual` is assignable to `Expected`. */
type Assert<Actual extends Expected, Expected> = Actual

/** `services.icon` gained a value that `Icon.tsx` cannot draw. */
type _iconMapCoversSchema = Assert<GeneratedIconName, IconName>

/** `Icon.tsx` gained a glyph that no editor can ever select. */
type _schemaCoversIconMap = Assert<IconName, GeneratedIconName>

/**
 * `services.icon` is optional, so a service may have no icon at all. The return type is
 * `IconName`, not the generated union — which only typechecks while the two agree, so
 * this function is itself a drift detector.
 */
export function iconName(icon: Service['icon']): IconName | null {
  return icon ?? null
}
