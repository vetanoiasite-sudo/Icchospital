const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/**
 * Lays saved values over built-in ones. A missing, null or empty-string value keeps the built-in value; lists are
 * replaced whole (an empty saved list stays empty); objects are merged key by key.
 */
export function merge(base, over) {
  if (!isObject(base) || !isObject(over)) return over === undefined || over === null || over === '' ? base : over
  const out = { ...base }
  for (const k of Object.keys(over)) out[k] = k in base ? merge(base[k], over[k]) : over[k]
  return out
}

export const clone = (v) => JSON.parse(JSON.stringify(v))
