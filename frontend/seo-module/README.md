# SEO Module: SEO, GEO and AEO for any website

The module makes a website readable and well described for:
- Google and Bing (**SEO**);
- AI answer engines such as ChatGPT search, Perplexity, Gemini and Claude (**GEO**);
- answer boxes and voice search (**AEO**).

It also gives the site owner an admin screen to edit all of it and audit the live site.

It was extracted from the FRANS Studios site and made generic. Each website gets one `seo.config.js` file, and nothing else in the module needs to change.

**Works as-is with:** React (Vite) on the front end, and ASP.NET Core or Node on the back end.

**Other stacks:**
- `src/core` is plain JavaScript and runs anywhere.
- The two backend route files are short, so porting them to another backend language is easy.

## What it does

| | |
|---|---|
| **Per page head** | title, description, robots, canonical, hreflang, Open Graph / X cards, Search Console and Bing codes |
| **Structured data** | Organization / LocalBusiness (any schema.org type), founder (Person), WebSite, WebPage (or AboutPage, ContactPage…), breadcrumbs, FAQPage. Your own nodes go in `config.schema()` (Service, Product, VideoObject…). |
| **Pages crawlers can read** | the build writes each page's HTML with its real text, so crawlers and AI tools that don't run JavaScript see the content |
| **Site files** | `robots.txt` (AI search bots welcome, optional "block AI training"), `sitemap.xml`, `llms.txt`, `llms-full.txt`, the IndexNow key, `app.html` for real 404s, forwarding pages for old addresses |
| **Admin screen** | per-page score in the style of Yoast (keyphrase, lengths, readability), share title / text / image, Google and share previews, a per-page FAQ, business info, settings, one site-wide **Audit** button with "what changed since last time", and Publish |
| **Live audit** | opens the live site from the server the way crawlers do and checks about 20 things per page: status, speed, compression, tags, H1, words, alt text, links, structured data, sitemap. Site-wide checks: https, www, HSTS, robots, sitemap, llms files, IndexNow, 404, old addresses, verification, duplicate titles. |
| **IndexNow** | tells Bing and the other IndexNow engines about the pages after each deploy |

## Folder

```
src/core/          the engine, no framework, no site values
  seo.js           config + saved changes → the SEO in force (resolveSeo), addresses, admin draft helpers
  schema.js        JSON-LD graph per page
  head.js          the head as HTML (build) or set on the live document (browser)
  checks.js        keyphrase, length and readability checks, score
  audit.js         the live audit (runs in the admin's browser, fetching through the backend)
  files.js         robots.txt, sitemap.xml, llms.txt, llms-full.txt
  adapter.js       httpAdapter(): how the admin screen calls the backend
  index.js         everything above
src/react/
  SeoHead.jsx      <SeoHead/>, useSavedSeo(), useNoIndex() for the public app
  SeoAdmin.jsx     the admin screen (needs only React)
  seo-admin.css    its styles, scoped to .seo-admin, themable with --seo-* variables
src/build/
  prerender.mjs    writes the pages and files after the site's build
  cli.mjs          node src/build/cli.mjs --config seo.config.js --dist dist
backend/aspnet/    ASP.NET Core (C# 12, net8+; built and run on net10 here): settings, audit, publish, robots/sitemap, IndexNow, file store
backend/node/      the same endpoints for Node (Express or node:http), minus Publish
server/            nginx.conf.example: https, www, HSTS, gzip, real 404, one-hop trailing slash
examples/          seo.config.example.js (every option, commented)
skills/
  seo-module/          Claude skill: install the module in a site and raise the score to green
  seo-geo-aeo-audit/   Claude skill (third party, see SOURCE.md): a written SEO/GEO/AEO audit report of any URL
test/smoke.mjs     node test/smoke.mjs: checks the engine and the build step with the example config
```

## Install in a site (React + Vite)

### 1. Copy the folder

Copy this folder into the site, for example as `seo-module/`. Then copy `examples/seo.config.example.js` to `src/seo.config.js` and fill it in. The comments in the example explain every field.

### 2. Add the markers to `index.html`

Put the head marker inside `<head>`, and remove your own `<title>` and meta description:

```html
<head>
  <meta charset="utf-8" />
  <!--seo-head-->
</head>
<body><div id="root"></div>…</body>
```

### 3. Run the build step after Vite

```json
"build": "vite build && node seo-module/src/build/cli.mjs --config src/seo.config.js --dist dist"
```

The build reads the admin's saved SEO from the live site:
- The address comes from `SEO_SOURCE_URL`, and defaults to `siteUrl`.
- It reads the content through `config.loadContent`.
- `SEO_OFFLINE=1` builds from the config alone.

### 4. Add the head to the public app, once, in its layout

```jsx
import { SeoHead, SeoFaq, useSavedSeo, useNoIndex } from '../seo-module/src/react/SeoHead.jsx'
import seoConfig from './seo.config.js'

function PublicLayout() {
  const saved = useSavedSeo()
  return <><SeoHead config={seoConfig} saved={saved} pathname={useLocation().pathname} /><Outlet /></>
}
// In admin, account and private-link layouts:
useNoIndex()
```

On every page that has an FAQ, show it to visitors with `<SeoFaq config={seoConfig} saved={saved} pathname={…} />`, or render `usePageFaq()` your own way. This step is required: Google only accepts FAQ markup for questions the page really shows.

### 5. Add the admin screen

```jsx
import { SeoAdmin } from '../seo-module/src/react/SeoAdmin.jsx'
import { httpAdapter } from '../seo-module/src/core/adapter.js'
import '../seo-module/src/react/seo-admin.css'

<SeoAdmin config={seoConfig} adapter={httpAdapter({ base: '/api', loadContent: () => fetch('/api/public/content').then(r => r.json()) })} />
```

Optional:
- Override `texts` for the wording, or `--seo-*` CSS variables to match your admin's look.
- Pass `adapter.uploadImage(file, onProgress) → url` to add an upload button for share images.

### 6. Set up the backend

**ASP.NET Core.** Add the files in `backend/aspnet/` to the API project, then:

```csharp
builder.Services.AddSeoModule(builder.Configuration);
builder.Services.AddAuthorization(o => o.AddPolicy(SeoModuleSetup.AdminPolicy, p => p.RequireRole("Admin")));
builder.Services.AddControllers();
app.MapControllers();
// app.MapSeoFiles();   // optional: robots.txt + sitemap.xml served live
```

Add this to `appsettings.json`:

```json
"Seo": {
  "SiteUrl": "https://example.com",
  "SiteName": "Example",
  "Pages": ["/", "/about", "/contact"],
  "PrivatePrefixes": ["/admin", "/api/"],
  "AllowPaths": ["/api/public/"],
  "IndexNowKey": "<32 letters/digits, same as seo.config.js>",
  "Publish": { "Repository": "owner/repo", "Workflow": "deploy.yml", "Branch": "main", "SupportName": "your developer" }
}
```

- **Saved SEO:** kept in `App_Data/seo.json` (`FileSeoStore`). **In Docker this file is lost at the next deploy** (and Publish itself deploys). Either set `Seo:StorePath` to a file on a mounted volume, or implement `ISeoStore` on your database and register it before `AddSeoModule`. The Node `fileStore()` has the same rule.
- **Publish token:** set it on the server only, as the environment variable `Seo__Publish__GitHubToken`. It must be a fine-grained token for that repository only, with Actions set to Read and write. The deploy workflow needs `workflow_dispatch`. Until the token is set, the admin shows no Publish button.

**Node.**

```js
import { createSeoRoutes } from './seo-module/backend/node/seo-routes.mjs'
app.use(createSeoRoutes({ config: seoConfig, isAdmin: (req) => req.user?.role === 'admin', serveFiles: false }))
```

### 7. Configure the web server

`server/nginx.conf.example` covers:
- http → https and www → the bare domain, both with 301;
- HSTS on every answer;
- gzip;
- `absolute_redirect off`;
- real 404s that still show the app's own not-found screen (`app.html`);
- the app's own screens (admin, accounts) served with a 200.

### 8. Check it

1. Run `node seo-module/test/smoke.mjs`, then the site's build.
2. Open the admin screen and press **Audit**.
3. The skill `skills/seo-module/SKILL.md` lists what fixes each check.

## Things to know

- **Two page lists on ASP.NET:** the live sitemap (`MapSeoFiles`) and IndexNow read `Seo:Pages` from appsettings, not `seo.config.js`. Keep both lists the same. The live sitemap has no hreflang; the one the build writes does.
- **Tested** (Dec 2026), on a made-up example site:
  - the engine and the build;
  - the ASP.NET backend, built and run on net10;
  - the Node backend;
  - the admin screen in Chromium: audit, edit and save;
  - `SeoHead` and the build reading the saved SEO back.
- **Not run yet:**
  - the nginx example;
  - `MapSeoFiles` over HTTP (it only compiled);
  - Publish with a real token;
  - the IndexNow ping (it runs in Production only);
  - language versions (hreflang), right-to-left pages and `trailingSlash: false`;
  - the brotli/gzip reading in the audit.

  Check these on the first real site.

## Not on other stacks yet

- **Other frameworks (Vue, Svelte, Next):** use `src/core` directly. `applyHead()` replaces `<SeoHead>`, and the admin screen is React only.
- **Other backends (PHP, Python…):** port `backend/node/seo-routes.mjs`, which is about 150 lines. The audit endpoint must only open the site's own host.
- **Publish:** the Node version has no Publish; use your own deploy hook.

## Using the skills with Claude

Copy `skills/seo-module` and `skills/seo-geo-aeo-audit` into `~/.claude/skills/` for Claude Code. For the Claude app, zip each folder and upload it under Customize → Skills. Then ask, for example:
- "install the SEO module in this site";
- "audit example.com for SEO, GEO and AEO".
