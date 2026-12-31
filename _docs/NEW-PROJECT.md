# Adding a new project

A step-by-step guide for adding a case study to the portfolio. You don't need to know how to code: you copy a folder, fill in a questionnaire, export images, and write the words in one file. Where a command is needed, you copy and paste it into the Terminal.

In this guide, **`moody-mango`** stands for your project's folder name. Use lowercase letters and hyphens, no spaces and no accents (`logo-challenge`, `moody-mango`).

---

## The 10 steps at a glance

| # | What you do | Where |
|---|---|---|
| 1 | Fill in the questionnaire | `source/moody-mango/brief.md` |
| 2 | Put your original files away safely | `source/moody-mango/` |
| 3 | Export the web images | `projects/moody-mango/media/` |
| 4 | Copy the template | `projects/_template/` → `projects/moody-mango/` |
| 5 | Keep the blocks you need | `projects/moody-mango/index.html` |
| 6 | Write the words, in French and English | `projects/moody-mango/text.js` |
| 7 | Copy the French into the page | one command |
| 8 | Look at it in your browser | one command |
| 9 | Add it to the homepage and the "next project" chain | 2 small edits |
| 10 | Run the checks and publish | a few commands |

---

## 1. Fill in the questionnaire

Every project starts with `brief.md`. The master copy is `projects/_template/brief.md`. For a new project:

1. Create the folder `source/moody-mango/`, then copy `source/_template/` into it: it already contains `brief.md` and the eight working folders.
2. Open `brief.md` and answer the questions, in French or English.

**The golden rule: never invent anything.** No figures, names, dates, results or quotes that you can't prove. If you don't know an answer, leave it empty. On the page it becomes a TODO box that only you can see.

`source/logo-challenge/` and `source/moody-mango/` are already created, each with its `brief.md`.

## 2. Put your original files away safely

Everything big and original (PSD, AI, PDF, raw photos and video) goes in `source/moody-mango/`, sorted into its folders:

| Folder | What goes in it |
|---|---|
| `00-brief/` | the client brief, emails, instructions |
| `01-context/` | photos or documents about the brand |
| `02-research-moodboard/` | research and moodboard, **only if there was one** |
| `03-sketches-process/` | sketches, directions, versions, approval steps |
| `04-system/` | `logo/`, `palette/`, `typography/` |
| `05-applications/` | the finished work in use |
| `06-results/` | figures, screenshots, client quotes (with their source) |
| `07-credits/` | team names and roles, tools |

`source/` is never published and is not saved by git (it is too big). **Keep your own backup of it** (an external drive or a cloud folder).

## 3. Export the web images

The site only uses light copies of your images, in `projects/moody-mango/media/`.

| What | Shape | Long side | Format | Weight |
|---|---|---|---|---|
| Social posts, posters | 4:5 (e.g. 1080 × 1350) | 1350–1600 px | JPG, quality ~80 | under 500 KB |
| Stories, reels covers | 9:16 (e.g. 1080 × 1920) | 1500–1600 px | JPG | under 500 KB |
| Photos, details | as shot, or square 1:1 for details | 1500–1600 px | JPG | under 500 KB |
| Presentations, websites | 16:9 or 3:2 | 1600 px | JPG | under 500 KB |
| Logo | — | — | **SVG** (or PNG with a transparent background) | small |
| Link-preview image | 1.91:1 (e.g. 1200 × 630) | — | JPG | under 300 KB |
| Video | — | 720p | MP4 (H.264), under ~10 MB, plus a JPG poster with the same name | — |

Tips:
- **Never enlarge** a small image: a sharp 1080 px image is better than a blurry 1600 px one.
- **File names**: lowercase, hyphens, numbers with two digits: `poster-01.jpg`, `detail-03.jpg`, `logo.svg`.
- **How to export**: Photoshop → File → Export → Export As (JPG, quality 80); or macOS Preview → File → Export. Check the weight in Finder (⌘I).
- **White page, white background**: if an image has a cream or grey background, export a white version as a new file (keep the original).
- **Longer videos** (over ~20 MB) go on Vimeo, not on the site. In Vimeo: Privacy → *Who can watch*: **Anyone** (or **Unlisted**); *Where can it be embedded*: **Anywhere**. Then Share → Embed → copy the `src` address.

## 4. Copy the template

In Finder, duplicate the folder `projects/_template` and rename the copy `projects/moody-mango`. You now have:

```
projects/moody-mango/
  index.html   the page (the structure)
  text.js      the words, in French and English
  brief.md     the questionnaire (you can delete this copy)
  media/       the template's placeholder images: replace them with yours
```

**If the project folder already exists** (Moody Mango and Logo Challenge already have `projects/<name>/media/` with your exports): don't duplicate the whole template folder. Copy only `index.html` and `text.js` from `projects/_template/` into the existing folder, and keep your `media/`.

**Then change three template-only things in `index.html`** (otherwise visitors would see your TODOs and search engines would ignore the page):

| Find | Change it to |
|---|---|
| `<body class="cs-template" data-show-todos>` | `<body class="cs-moody-mango">` |
| `<meta name="robots" content="noindex" />` | delete the line |
| the series badge `<a class="cs-series" …>` in the header | change its link, or delete it if the project isn't part of a series |

**Link previews** (the image and text shown when you share the link on LinkedIn or by message): in the `<head>`, the block starting with `<!-- Link previews` has three addresses containing `_template`: replace it with `moody-mango`. Then replace `media/og.jpg` with a 1.91:1 image of the project (e.g. 1200 × 630), and write `tpl.meta.ogTitle` and `tpl.meta.ogImageAlt` in `text.js`.

Open the template in your browser first to see every block in action (step 8 shows how): it is also the style test page.

## 5. Keep the blocks you need

Open `projects/moody-mango/index.html` in a text editor (VS Code, or TextEdit in plain-text mode). Each block starts with a comment you can find quickly:

| Comment in the file | What it is for |
|---|---|
| `── HEADER` | logo, role · dates · place, disciplines; optional "Born from the Logo Challenge →" badge |
| `── 01 CONTEXT` | one image + one or two sentences |
| `── 02 CHALLENGE` | the problem, as one big sentence |
| `── 03 CREATIVE ANGLE` | the key image + the idea in one line |
| `── 04 RESEARCH` | grids: 2 images, 3, 2 × 2, or a mixed "wall"; a tile can link to another project ("developed into a full project →") |
| `── 05 PROCESS` | sketches, before/after (slider or side by side), approval steps, a note for the whole section |
| `── 06 LOGO SYSTEM` | logo, construction grid, clear space, variants, minimum size, don'ts |
| `── 07 COLOURS` | colour swatches with codes, proportions, text contrast |
| `── 08 TYPOGRAPHY` | the brand font: name, big word, alphabet, hierarchy |
| `── 09 APPLICATIONS` | full-width image, 2 images side by side, a video |
| `── 10 RESULTS` | 2 to 4 big figures + an optional quote (real ones only) |
| `── 11 CREDITS` | role, team, tools, duration |
| `── 12 LOOKING BACK` | what you learned |
| `── NEXT PROJECT` | big link to the next case study |

- **To remove a block**: delete everything from its `<section class="cs-section"` line to its `</section>` line.
- **To hide a block until a client confirms** something: add `data-visible="drafts"` to its `<section …>` line.
- **To change an image**: change the file name in `src="media/…"`.
- Keep the **section ids** (`id="contexte"`) short, lowercase, with hyphens: they become the page's links (`…/moody-mango/index.html#contexte`).

## 6. Write the words, in French and English

All the words live in `projects/moody-mango/text.js`, never in `index.html`. Each line pairs a **key** (the label used in the page) with its text:

```js
"fr": {
  "tpl.context.title": "Contexte",
  "tpl.context.text": "Une ou deux phrases : qui est le client…",
  …
},
"en": {
  "tpl.context.title": "Context",
  "tpl.context.text": "One or two sentences: who the client is…",
  …
}
```

- Write each key in **both** `fr` and `en`.
- French spacing is automatic (before `: ; ! ?` and inside `« »`): just type normal spaces.
- Keep the quotes `"…"` and the comma at the end of each line.
- If a key is no longer used in the page (you deleted its block), delete it from both languages.
- `"draft": [ … ]` lists the French texts not yet checked. Remove a key from this list once you are happy with it.
- Interface words (*Projet suivant*, *Avant / Après*…) are shared by every page in `assets/js/i18n.js`: you don't need to translate them.
- The keys start with `tpl.` because they come from the template; you can keep them like that.

## 7. Copy the French into the page

The French must also be written inside `index.html` (so the page reads without JavaScript and search engines see it). One command does it. In the Terminal:

```sh
cd "/Users/harshita/Code Folder/Portfolio Website"
python3 tools/sync-text.py moody-mango
python3 tools/sync-text.py --check
```

The check lists any key that is missing a French or English text, or that is unused. Run it again after every change to `text.js`.

## 8. Look at it in your browser

```sh
cd "/Users/harshita/Code Folder/Portfolio Website"
python3 -m http.server 8765
```

Then open:
- **http://localhost:8765/projects/moody-mango/index.html** — what visitors see
- **…/index.html?drafts** — review mode: TODO boxes and hidden sections appear, draft French is outlined
- **http://localhost:8765/projects/_template/index.html** — the template, to compare

Check it on a narrow window too (or your phone's size in the browser's responsive mode). Stop the server with `Ctrl + C`.

## 9. Add it to the homepage and the "next project" chain

**Homepage card** — in `index.html`, copy one of the existing project cards (search for `work-card--project`) and change the five marked parts:

```html
<a class="work-card work-card--project" href="projects/moody-mango/index.html" data-project="moody-mango">
  <div class="work-img">
    <img src="projects/moody-mango/media/logo.svg" alt="Moody Mango logo" loading="lazy" decoding="async" />
  </div>
  <div class="work-body">
    <span class="work-tag">BRANDING · 2026</span>
    <h3>Moody Mango</h3>
    <p>Identity · Logo · Packaging</p>
    <span class="work-link">View project ↗</span>
  </div>
</a>
```

Then, in `home-windows.js`, add one line to the list so the card opens in the homepage window:

```js
var PROJECTS = {
  symbiotika: { title: 'Symbiotika', url: 'projects/symbiotika/index.html' },
  gulaal: { title: 'Gulaal', url: 'projects/gulaal/index.html' },
  'moody-mango': { title: 'Moody Mango', url: 'projects/moody-mango/index.html' }
};
```

**Next project** — at the bottom of each page, the `cs-next` link points to the following project. The current order is Symbiotika → Asli → Moody Mango → Logo Challenge → Gulaal → Symbiotika (the same as the homepage cards). A new project goes into that loop: update the `href`, the `data-project` and the name in the footer of the page before it and in its own footer.

The homepage itself is redesigned in Phase 4; until then, keep the cards in this format.

## 10. Run the checks and publish

```sh
cd "/Users/harshita/Code Folder/Portfolio Website"
python3 tools/sync-text.py --check     # words: French and English complete, page up to date
python3 tools/check-links.py           # no broken image or link, letter case exact
python3 tools/check-html.py            # page structure
python3 tools/check-todos.py           # every TODO, and proof that visitors can't see them
```

All four must end without problems. Then save and publish:

```sh
git add projects/moody-mango index.html home-windows.js
git commit -m "Add Moody Mango case study"
git push
```

(Or ask Claude to run the checks and the commit for you.)

---

## Good to know

- **One font for every project**: Bricolage Grotesque, with the same sizes everywhere. A project's own brand font can appear only inside its *Typography* block (its files go in `assets/fonts/`).
- **Colours of a page**: a project can have its own colours in an optional `projects/moody-mango/theme.css` (see `projects/symbiotika/theme.css`); nothing else changes per project.
- **Tabs**: when a tab has only one image, the arrows and counter hide by themselves.
- **The "next" button** is built by itself on every project: a big round arrow centred under the work, with « Suite : [next section] » (or the next tab's name) in small letters below it. One click = one scroll step; on the last screen the arrow points right and reads « Projet suivant : [name] » (taken from the page-end link). Nothing to add in the page.
- **Section names on the right** work like the Mac Dock: small, the current one big, its two neighbours a little bigger. Nothing to add.
- **A silent loop** (e.g. a moving moodboard made from a GIF): `<video class="cs-loop" muted loop playsinline preload="none" data-src="media/x.mp4" data-poster="media/x.webp" aria-label="…">`. It plays only while it is on screen; with reduced motion the still (`data-poster`) stays.
- **Short photo sets**: 2 or 3 photos in a step (or in a tab) are one scroll step each, so nobody misses them. 4 or more stay one step with the small arrows. To keep a short set on arrows, add `data-arrows` to its `cs-step`.
- **Decor** (shapes that are not the work): never on a screen of their own. Either a thin band along the page edge (the Asli border, in its `theme.css`), or `data-decor="name"` on a step with content: the page's `theme.css` then draws it in the free corner of the section names (see the circles on Moody Mango), hidden on phones.
- **Small text** (captions, notes, credits, logo names, constraints) is always 16 px or more, medium weight, never italic. Put names in a credit line in `<strong>…</strong>`: they show in bold. The Credits block is 18 px or more on desktop.
- **AI and references**: end an image's file name with `-ai` (made with AI), `-mix` (your work and AI together) or `-ref` (a reference, not your work), e.g. `bag-packaging-ai.webp`. A small French / English caption then appears under it by itself. If the step already credits the AI in your own words, add `data-ai-credit` to that caption: the automatic one is then left out (said once).
- **A series of logos** (as on the Logo Challenge page): `<div class="cs-logos"><div class="cs-grid" data-layout="logos" style="--n: 5">`, one `<figure class="cs-grid-item">` per logo with its name in `<figcaption><b>…</b></figcaption>` (and an optional `<span class="cs-constraint">…</span>` under it). Every logo on the page gets the same size; a click enlarges it. `--n` is the number of columns, `--m` the number on phones.
- **Full-colour screens** (as on Moody Mango): add `data-tone="yellow"` (or any name) to a `cs-step` or `cs-slide`, and define that tone's colours in the project's `theme.css` (see `projects/moody-mango/theme.css`). The whole page takes that colour while the screen is on show. Check that text stays readable (the theme file lists the contrast of each tone).
- **A link to another project** (series badge, a tile that grew into a project, next project) gets `data-project="moody-mango"`, so inside the homepage window it switches project in place.
- **Visuals first** (as on Gulaal, Asli, Symbiotika): add `data-visual` to `<body>`. The header becomes compact, and on desktop the tabs, small arrows and round arrow move under the section names, so the work gets the whole height. Then, per photo:
  - `<div class="cs-media" data-text="over" style="--scrim: .6">`: its caption, its text and the section note sit ON the photo, bottom left, in white on a soft dark fade. Only for a photo whose bottom left has no face, jewellery or text. `--scrim` is how dark the fade gets (about .4 on a dark photo, up to .9 on a white background).
  - `data-text="beside"`: the same text sits next to the visual (reels, posts with text in them).
  - Nothing: the text stays under the work. Logos, moodboards, sketches, colours, packaging and grids always stay whole, with no text on them.
- **A handwritten note**: `<p class="cs-hand" data-i18n="…">…</p>` near its visual (in the text beside it). One per project, short. `data-show-tab="tab-id"` shows it with one tab only.
- **A tall image that moves slowly in a frame** (the Asli illustration): `<button class="cs-pan" type="button" aria-pressed="false" aria-label="…"><img …></button>`. It travels top to bottom in 20 s and back; hover or tap pauses it; with reduced motion it stands still and shows the whole image.
- **Live site address**: `tools/site.json`. If you get a custom domain, change it there and run `python3 tools/set-site-url.py`.
- **Something looks wrong?** Open the page with `?drafts`, run the four checks above, and compare with the template.
