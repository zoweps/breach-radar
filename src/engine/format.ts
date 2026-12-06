import Decimal from 'break_eternity.js'

const SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
  'Ud',
  'Dd',
] as const

const ZERO = new Decimal(0)

function trimZeros(text: string): string {
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text
}

/**
 * Formate un Decimal en notation incrémentale courte (1.24K, 3.5M…) puis en
 * notation exponentielle / tour de puissance pour les très grands nombres.
 */
export function formatDecimal(value: Decimal, decimals = 2, depth = 0): string {
  if (!value.isFinite()) return value.sign < 0 ? '-∞' : '∞'
  if (value.sign < 0) return `-${formatDecimal(value.abs(), decimals, depth)}`
  if (value.eq(ZERO)) return '0'

  if (value.lt(1)) {
    const small = value.toNumber()
    return small >= 0.01 ? trimZeros(small.toFixed(decimals)) : small.toExponential(1)
  }

  if (value.lt(1000)) {
    const plain = value.toNumber()
    const places = plain < 10 ? decimals : plain < 100 ? 1 : 0
    return plain.toFixed(places)
  }

  const log10 = value.log10().toNumber()
  const tier = Math.floor(log10 / 3)
  if (tier < SUFFIXES.length) {
    const scaled = value.div(Decimal.pow(1000, tier)).toNumber()
    const places = scaled < 10 ? 2 : scaled < 100 ? 1 : 0
    return `${scaled.toFixed(places)}${SUFFIXES[tier]}`
  }

  if (log10 < 1e6 || depth >= 4) {
    return value.toExponential(2).replace('e+', 'e')
  }

  return `10^${formatDecimal(value.log10(), 2, depth + 1)}`
}

/** Débit lisible, sans unité. */
export function formatRate(value: Decimal): string {
  return `${formatDecimal(value)}/s`
}
