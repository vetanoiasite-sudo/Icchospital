// The SEO / GEO / AEO engine: no framework, no site-specific values. Everything about one website lives in its
// seo.config.js (see examples/seo.config.example.js).
export { merge, clone } from './merge.js'
export {
  AI_SEARCH_BOTS,
  AI_TRAINING_BOTS,
  EDITABLE_PAGE_FIELDS,
  absUrl,
  cleanDraft,
  dirOf,
  draftFrom,
  normPath,
  pageUrl,
  resolveSeo,
  seoDefaults,
  siteUrlOf,
} from './seo.js'
export { faqNode, schemaGraph, schemaIds } from './schema.js'
export { STOP_WORDS, checkPage, pageContent, phraseIn, readability, summarize, wordsOf } from './checks.js'
export { SITE_KEY, compareAudits, keepAudit, lastAudit, runAudit } from './audit.js'
export { llmsFullTxt, llmsTxt, plainText, robotsTxt, sitemapXml } from './files.js'
export { applyHead, applyNoIndex, headFor, headHtml } from './head.js'
export { httpAdapter } from './adapter.js'
