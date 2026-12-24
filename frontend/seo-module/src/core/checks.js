// The checks the admin shows for a page, in the spirit of Yoast: lengths, where the keyphrase appears, and
// readability. Each check is { id, group: 'search' | 'read', label, state: 'good' | 'ok' | 'bad' }; a page's
// light is its worst check and its score counts "could be better" as half.

const norm = (s = '') =>
  String(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ًͯ-ٟ]/g, '') // accents and Arabic vowel marks
    .replace(/[أإآ]/g, 'ا')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Small words ignored when matching a keyphrase ("photographer in Cairo" = "Cairo photographer"). Extend per language. */
export const STOP_WORDS = new Set(['in', 'the', 'a', 'an', 'of', 'and', 'for', 'to', 'at', 'on', 'with', '&', 'في', 'و', 'من', 'على'])

/** "exact" when the whole phrase is there, "words" when every word is somewhere, otherwise "no". */
export function phraseIn(text, phrase) {
  const t = ` ${norm(text)} `
  const p = norm(phrase)
  if (!p) return 'no'
  if (t.includes(` ${p} `)) return 'exact'
  const words = p.split(' ').filter((w) => !STOP_WORDS.has(w))
  // The same words in the same order, ignoring small words.
  const bare = (x) => ` ${x.split(' ').filter((w) => w && !STOP_WORDS.has(w)).join(' ')} `
  if (words.length > 1 && bare(t.trim()).includes(bare(p))) return 'exact'
  return words.length && words.every((w) => t.includes(` ${w} `) || t.includes(` ${w}`)) ? 'words' : 'no'
}

const lengthState = (n, [goodMin, goodMax], [okMin, okMax]) => (n >= goodMin && n <= goodMax ? 'good' : n >= okMin && n <= okMax ? 'ok' : 'bad')

/**
 * The page's H1, its paragraphs (judged for readability) and all its text in one string (for the keyphrase).
 * The text comes from the site's `config.pageText(path, { content, seo, page })` → { h1, heads, paras }: the same
 * words the page shows. The page's FAQ (edited in the admin) is added on its own.
 */
export function pageContent(config, path, content, seo) {
  const page = seo.pages[path] ?? {}
  const own = config.pageText?.(path, { content: content ?? {}, seo, page }) ?? {}
  const faq = page.faq ?? []
  const clean = (arr) => (arr ?? []).flat().map((x) => String(x ?? '').trim()).filter(Boolean)
  const h1 = String(own.h1 ?? '').trim()
  const heads = clean([h1, ...(own.heads ?? []), ...faq.map((f) => f.q)])
  const paras = clean([...(own.paras ?? []), ...faq.map((f) => f.a)])
  return { h1, heads, paras, text: [...heads, ...paras].join(' ') }
}

/** Scores a list of checks: the light is the worst state; the score counts "could be better" as half. */
export function summarize(checks) {
  const light = checks.some((c) => c.state === 'bad') ? 'bad' : checks.some((c) => c.state === 'ok') ? 'ok' : 'good'
  const score = Math.round((100 * checks.reduce((n, c) => n + (c.state === 'good' ? 1 : c.state === 'ok' ? 0.5 : 0), 0)) / Math.max(1, checks.length))
  return { checks, light, score }
}

// ---------------------------------------------------------------------------------------------------------------
// Readability, in the spirit of Yoast's: sentence and paragraph length, reading ease, passive voice, transition
// words and repeated sentence openings. English gets every check; other languages the length checks only.

const WORD = /[\p{L}\p{N}’']+/gu
export const wordsOf = (t) => String(t ?? '').match(WORD) ?? []
const sentencesOf = (t) =>
  String(t ?? '')
    .split(/(?<=[.!?؟…])\s+|\n+/)
    .map((x) => x.trim())
    .filter((x) => wordsOf(x).length > 0)

/** Syllables in an English word (the usual vowel-group estimate). */
function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length <= 3) return 1
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups?.length ?? 1)
}

const TRANSITIONS = [
  'also', 'and so', 'as a result', 'because', 'before', 'besides', 'but', 'consequently', 'finally', 'first', 'for example',
  'for instance', 'from then on', 'furthermore', 'however', 'in addition', 'in fact', 'in short', 'instead', 'later',
  'meanwhile', 'moreover', 'next', 'of course', 'once', 'second', 'similarly', 'since', 'so that', 'still', 'then',
  'therefore', 'thus', 'too', 'until', 'when', 'whether', 'while', 'yet', 'after', 'afterwards', 'above all', 'because of',
  'especially', 'even though', 'in the end', 'just as', 'likewise', 'no matter', 'otherwise', 'rather', 'so', 'that is why',
  'unless', 'whenever', 'whereas', 'with this in mind', 'every', 'from',
]
const PASSIVE = /\b(am|is|are|was|were|be|been|being|get|gets|got|gotten)\s+(?:\w+ly\s+)?(\w+(?:ed|en)|made|done|shot|taken|given|seen|told|known|held|kept|built|sent|left)\b/i

/** Readability checks for a page's paragraphs (none when there's too little text to judge). */
export function readability(paras, lang = 'en') {
  const text = paras.join('\n')
  const words = wordsOf(text)
  const sentences = paras.flatMap(sentencesOf)
  if (words.length < 60 || sentences.length < 3) return []
  const checks = []
  const add = (id, label, state) => checks.push({ id: `read-${id}`, group: 'read', label, state })
  const english = String(lang).startsWith('en')
  const limit = english ? 20 : 25
  const long = sentences.filter((x) => wordsOf(x).length > limit).length
  const longShare = Math.round((100 * long) / sentences.length)
  add('sentences', `Long sentences (over ${limit} words): ${longShare}% (best 25% or less)`, longShare <= 25 ? 'good' : longShare <= 35 ? 'ok' : 'bad')
  const longest = Math.max(...paras.map((x) => wordsOf(x).length))
  add('paragraphs', `Longest paragraph: ${longest} words (best 150 or fewer)`, longest <= 150 ? 'good' : longest <= 200 ? 'ok' : 'bad')
  if (!english) return checks

  const syl = words.reduce((n, w) => n + syllables(w), 0)
  const ease = Math.round(206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syl / words.length))
  add('ease', `Reading ease: ${ease} of 100 (${ease >= 60 ? 'easy' : ease >= 50 ? 'fairly easy' : ease >= 30 ? 'fairly hard' : 'hard'}; best 50 or more)`, ease >= 50 ? 'good' : ease >= 30 ? 'ok' : 'bad')
  const passive = sentences.filter((x) => PASSIVE.test(x)).length
  const passiveShare = Math.round((100 * passive) / sentences.length)
  add('passive', `Passive voice: ${passiveShare}% of sentences (best 10% or less)`, passiveShare <= 10 ? 'good' : 'ok')
  const linked = sentences.filter((x) => {
    const t = ` ${x.toLowerCase().replace(/[^\p{L}\p{N}’' ]+/gu, ' ')} `
    return TRANSITIONS.some((w) => t.includes(` ${w} `))
  }).length
  const linkedShare = Math.round((100 * linked) / sentences.length)
  add('transitions', `Sentences with linking words (because, so, then…): ${linkedShare}% (best 30% or more)`, linkedShare >= 30 ? 'good' : 'ok')
  let run = 1
  let repeated = false
  for (let i = 1; i < sentences.length; i++) {
    const a = wordsOf(sentences[i - 1])[0]?.toLowerCase()
    const b = wordsOf(sentences[i])[0]?.toLowerCase()
    run = a && a === b ? run + 1 : 1
    if (run >= 3) repeated = true
  }
  add('openings', repeated ? 'Three or more sentences in a row start with the same word' : 'Sentences start in varied ways', repeated ? 'ok' : 'good')
  return checks
}

const LATIN = /^[\p{Script=Latin}\p{N}\s\-'’&]+$/u

/** The search and readability checks for one page, from its saved fields and its text. */
export function checkPage(config, path, page, content, seo) {
  const title = page.title ?? ''
  const description = page.description ?? ''
  const key = (page.keyphrase ?? '').trim()
  const { h1, text, paras } = pageContent(config, path, content, { ...seo, pages: { ...seo.pages, [path]: { ...seo.pages[path], ...page } } })
  const checks = []
  const add = (id, label, state) => checks.push({ id, group: 'search', label, state })
  if (page.noindex) add('noindex', 'Hidden from search (your choice): Google and AI search won’t list this page', 'ok')
  add('title-length', `Title length: ${title.length} characters (best 50–60)`, lengthState(title.length, [40, 60], [25, 70]))
  add('desc-length', `Description length: ${description.length} characters (best 120–160)`, lengthState(description.length, [120, 162], [70, 180]))
  const others = Object.entries(seo.pages).filter(([p]) => p !== path)
  if (title.trim() && others.some(([, p]) => (p.title ?? '').trim().toLowerCase() === title.trim().toLowerCase())) add('title-unique', 'Another page has the same title', 'bad')
  if (page.socialTitle?.trim()) add('social-title', `Share title: ${page.socialTitle.trim().length} characters (best 70 or fewer)`, page.socialTitle.trim().length <= 70 ? 'good' : 'ok')
  if (!h1) add('h1', 'No main heading (H1) known for this page (pageText in the config)', 'ok')
  if (!key) {
    add('key', 'No keyphrase: add the phrase people search to find this page', 'ok')
  } else {
    const where = (id, label, found, required = true) =>
      add(
        `key-${id}`,
        found === 'exact' ? `Keyphrase in the ${label}` : found === 'words' ? `Keyphrase words in the ${label} (not as one phrase)` : `Keyphrase not in the ${label}`,
        found === 'exact' ? 'good' : found === 'words' ? 'ok' : required ? 'bad' : 'ok',
      )
    where('title', 'title', phraseIn(title, key))
    where('desc', 'description', phraseIn(description, key))
    if (h1) where('h1', 'main heading (H1)', phraseIn(h1, key), false)
    where('text', 'page text', phraseIn(text, key))
    // The address: not for the home page (its address is the domain), nor for keyphrases in non-Latin scripts.
    if (path !== '/' && LATIN.test(key)) where('url', 'page address', phraseIn(path.replace(/[-/_]/g, ' '), key), false)
  }
  for (const other of (page.related ?? []).map((k) => k.trim()).filter(Boolean)) {
    const inHead = phraseIn(`${title} ${description}`, other) !== 'no'
    const inText = phraseIn(text, other) !== 'no'
    add(
      `related-${other.toLowerCase()}`,
      inHead && inText ? `“${other}” is in the title or description and the text` : inHead ? `“${other}” is in the title or description, not the text` : inText ? `“${other}” is in the text, not the title or description` : `“${other}” isn’t on this page yet`,
      inHead && inText ? 'good' : 'ok',
    )
  }
  checks.push(...readability(paras, page.lang ?? seo.pages[path]?.lang ?? config.language ?? 'en'))
  return summarize(checks)
}
