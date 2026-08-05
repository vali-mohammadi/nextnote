/**
 * Locally-generated SVG gradient placeholders.
 *
 * The brief forbids hotlinking an external image service, so every seeded image
 * is generated here and uploaded through the `media` collection like any other
 * upload.
 *
 * Two properties matter:
 *
 * 1. **Deterministic.** Output is a pure function of `seed`, so reseeding
 *    produces byte-identical files. Combined with `autoIncrement: false` (which
 *    resets integer PKs on a full wipe), a reseeded database is reproducible.
 *    Never introduce Math.random() or Date.now() here.
 * 2. **Palette-bound.** Colours come only from the settled Halyard tokens, so
 *    placeholders look deliberate rather than like grey boxes. If the palette
 *    changes, change it in `(frontend)/globals.css` first and mirror it here.
 *
 * SVG uploads are safe on this stack: research confirmed Payload parses the
 * `width`/`height` attributes and attempts no sharp rasterisation, so the
 * explicit dimensions below are load-bearing — do not remove them.
 */

/** Settled surface + accent tokens. Mirrors the `@theme` block in globals.css. */
const TOKEN = {
  ink950: '#0A0A0B',
  ink900: '#101014',
  ink850: '#16161B',
  ink800: '#1F1F26',
  ink700: '#2E2E37',
  signal: '#FF3B2F',
  signalLo: '#E22A1E',
} as const

/**
 * Gradient pairs, ordered quietest to loudest. Case-study and post heroes want
 * the louder end; headshots and logos want the quiet end, so callers pick a
 * range rather than getting a random spread.
 */
const RAMPS = [
  { from: TOKEN.ink900, to: TOKEN.ink700 },
  { from: TOKEN.ink950, to: TOKEN.ink800 },
  { from: TOKEN.ink850, to: TOKEN.ink700 },
  { from: TOKEN.ink900, to: TOKEN.signalLo },
  { from: TOKEN.ink950, to: TOKEN.signal },
] as const

export type PlaceholderKind = 'hero' | 'square' | 'logo'

const DIMENSIONS: Record<PlaceholderKind, { width: number; height: number }> = {
  hero: { width: 1600, height: 900 },
  square: { width: 800, height: 800 },
  logo: { width: 320, height: 120 },
}

/**
 * Which ramps each kind may use.
 *
 * Heroes deliberately exclude ramps 0–1: rendered at size, an ink-950→ink-800
 * gradient is visually indistinguishable from a flat near-black rectangle, so
 * a hero drawn from those looked broken rather than subtle. Heroes need real
 * luminance separation to read as images at all. Logos and headshots sit behind
 * or beside text and should stay quiet.
 */
const RAMP_RANGE: Record<PlaceholderKind, { min: number; max: number }> = {
  hero: { min: 1, max: RAMPS.length - 1 },
  square: { min: 0, max: 2 },
  logo: { min: 0, max: 1 },
}

/** The accent form has to be visible on a hero and near-invisible on a logo. */
const ACCENT_OPACITY: Record<PlaceholderKind, number> = {
  hero: 0.22,
  square: 0.16,
  logo: 0.1,
}

/** FNV-1a, 32-bit. Small, dependency-free, and stable across Node versions. */
function hash(input: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Deterministic integer in [min, max], derived from a salted seed. */
function pick(seed: string, salt: string, min: number, max: number): number {
  const span = max - min + 1
  return min + (hash(`${seed}:${salt}`) % span)
}

/**
 * A flat two-stop gradient plus one large off-canvas circle at low opacity.
 * The circle is what stops these reading as stock gradients — it gives each
 * image an asymmetric weight, the way a cropped photograph would.
 */
export function generatePlaceholderSvg(seed: string, kind: PlaceholderKind = 'hero'): string {
  const { width, height } = DIMENSIONS[kind]
  const { min, max } = RAMP_RANGE[kind]
  const ramp = RAMPS[pick(seed, 'ramp', min, max)]

  const angle = pick(seed, 'angle', 0, 3)
  // Four fixed diagonals rather than arbitrary degrees — keeps the set coherent.
  const [x1, y1, x2, y2] = [
    ['0%', '0%', '100%', '100%'],
    ['100%', '0%', '0%', '100%'],
    ['0%', '50%', '100%', '50%'],
    ['0%', '100%', '100%', '0%'],
  ][angle] as [string, string, string, string]

  const cx = pick(seed, 'cx', 15, 85)
  const cy = pick(seed, 'cy', 10, 90)
  const r = pick(seed, 'r', 28, 46)
  // On a red ramp, a red circle disappears into the background and the whole
  // image goes mushy. Invert it: dark form on red, accent form on slate. That
  // one rule is what stops the loud placeholders looking like each other.
  const rampIsRed: boolean = ramp.to === TOKEN.signal || ramp.to === TOKEN.signalLo
  const accent = rampIsRed
    ? TOKEN.ink950
    : pick(seed, 'accent', 0, 2) === 0
      ? TOKEN.signal
      : ramp.to

  // Unique per seed so several placeholders can be inlined without id clashes.
  const gid = `g${hash(seed).toString(36)}`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Abstract gradient placeholder">`,
    `<defs><linearGradient id="${gid}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`,
    `<stop offset="0" stop-color="${ramp.from}"/>`,
    `<stop offset="1" stop-color="${ramp.to}"/>`,
    `</linearGradient></defs>`,
    `<rect width="${width}" height="${height}" fill="${ramp.from}"/>`,
    `<rect width="${width}" height="${height}" fill="url(#${gid})"/>`,
    `<circle cx="${(cx / 100) * width}" cy="${(cy / 100) * height}" r="${(r / 100) * width}" fill="${accent}" opacity="${ACCENT_OPACITY[kind]}"/>`,
    `</svg>`,
  ].join('')
}

/**
 * Ready to hand to `payload.create({ collection: 'media', file })`.
 *
 * `filename` is derived from the seed rather than a counter, because research
 * found Payload auto-suffixes duplicate filenames (`hero.svg` → `hero-1.svg`),
 * which would drift seeded media URLs on every rerun. Stable names plus a
 * cleared upload directory is what keeps the seed genuinely idempotent.
 */
export function placeholderFile(
  seed: string,
  kind: PlaceholderKind = 'hero',
): { name: string; data: Buffer; mimetype: string; size: number } {
  const svg = generatePlaceholderSvg(seed, kind)
  const data = Buffer.from(svg, 'utf8')
  return {
    name: `${seed.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${kind}.svg`,
    data,
    mimetype: 'image/svg+xml',
    size: data.byteLength,
  }
}
