/**
 * The design system's public surface. Import from `@/components`, e.g.
 *
 *   import { Section, Heading, Eyebrow, Lede, Link } from '@/components'
 *
 * Every primitive here is a server component, with TWO deliberate exceptions:
 * <Backdrop>, the scroll-driven canvas behind the page, and
 * <Reveal>, the scroll-reveal wrapper, which is a client component because
 * IntersectionObserver cannot be anything else — and it takes its children as
 * already-rendered server nodes so nothing else crosses the boundary. The
 * mobile nav is a native <details>, and it stays that way — if a block needs
 * interactivity, wrap a primitive in your own client component rather than
 * making a primitive client-side.
 *
 * Design tokens are NOT re-exported here: they live in
 * `src/app/(frontend)/globals.css` as Tailwind theme variables and are consumed
 * as utility classes. Never hardcode a hex value in a component.
 */

export { Backdrop } from './Backdrop'

export { Button, buttonClassName, Link } from './Button'
export type { ButtonProps, ButtonSize, ButtonVariant, LinkProps } from './Button'

export { cn } from './cn'
export type { ClassValue } from './cn'

export { Container, Measure } from './Container'
export type { ContainerProps, ContainerWidth, MeasureProps } from './Container'

export { Footer } from './Footer'
export type { FooterColumn, FooterLink, FooterProps } from './Footer'

export { Header } from './Header'
export type { HeaderNavItem, HeaderProps } from './Header'

export { Icon, ICON_NAMES } from './Icon'
export type { IconName, IconProps } from './Icon'

export { Reveal } from './Reveal'
export type { RevealElement, RevealProps } from './Reveal'

export { Section } from './Section'
export type { SectionProps, SectionSpacing } from './Section'

export { Accent, Body, Eyebrow, Heading, Lede } from './Text'
export type {
  AccentProps,
  BodyProps,
  EyebrowProps,
  HeadingLevel,
  HeadingProps,
  HeadingSize,
  LedeProps,
} from './Text'
