# What changed in the combined site

This folder has The Handover followed by the full Lumi's journey, as one page that follows Lumi's style guidelines. Open `index.html` to view it. There is no build step and no CDN.

## Moved in

- **The Lumi chapter** replaces the placeholder "Meet Lumi" between `<!-- Lumi chapter: start -->` and `<!-- Lumi chapter: end -->` in `index.html`. It contains:
  - Scenes 1–6
  - Our goal
  - From concept to Handover
  - Where the two sides meet
  - Scenes 7–9
  - The team credits

  The bridge line ("Now let's see what happens through the eyes of a donated object.") and `<div id="collaborator-section"></div>` are untouched.
- **`lumi/inline.css`** now holds all of Lumi's styles: the original `tokens.css` and `styles.css`.
- **`lumi/inline.js`** now holds all of Lumi's scripts, in their original order:
  - `svg-defs.js`, `lumi.js`, `objects.js`, `screens.js`, `text-anim.js`
  - the scene scripts, `process.js`, `interlude.js`, `scene9-ways.js`
  - `main.js`
- **`lumi/vendor/`** has local copies of GSAP 3.13 and ScrollTrigger. They load before `lumi/inline.js`.
- **`lumi/screens/`** has the Figma screen exports. Before, they were in `public/screens/`.
- **`lumi/img/handover-logo.png`** was `assets/handover logo.png`.
- **`lumi/fonts/`** has:
  - Cooper Hewitt 400, 500 and 700;
  - Gaegu 700, which Lumi used to load from Google Fonts, plus its OFL licence.

## Renamed

- **IDs.** Every Lumi ID now starts with `lumi-`, for example `lumi-scene-1` … `lumi-scene-9` and `lumi-where-they-meet`.
  - Scene 9 had no ID before; it now has `lumi-scene-9`.
  - SVG filters, gradients, masks and clip paths are renamed too, for example `lumi-tl-soft`.
  - All references follow the new names: `aria-labelledby`, `aria-describedby`, `aria-controls`, `url(#…)` and links.
- **Chapter heading.** The Lumi page's hidden `<h1>` is now a hidden `<h2 id="lumi-title">`, so the page keeps a single `<h1>`. `#lumi` is labelled by it.
- **Scene 5 attribute.** Scene 5's panels used `data-beat="ask|trip|form|refusal"`. That is now `data-s5-beat`, because The Handover's `story.js` animates every `[data-beat]`. There is no `data-beat` or `data-pair` inside `#lumi`.
- **Display font.** Lumi's display font is now called `'Lumi Cooper Hewitt'`, so The Handover's `Cooper Hewitt` (weight 600 only) is unchanged.
  - Lumi's 600 weight points at The Handover's `fonts/cooper-hewitt-600.woff2`. It is the same file and downloads once.
  - DM Sans uses The Handover's `fonts/dm-sans-latin.woff2` and is not loaded again.

## Scoped

- **Lumi CSS.** Every Lumi selector starts with `#lumi`.
  - Rules that were on `:root`, `html` or `body` now apply to `#lumi` itself. This includes the colour tokens, base font and background.
  - Lumi's `[data-motion='reduced']` rules become `#lumi[data-motion='reduced'] …`.
  - Lumi's page grain was `position: fixed` on `body`. It now covers `#lumi` only.
  - `overflow-x: hidden` became `overflow-x: clip`, so pinned scenes still stick.
- **Lumi JS.**
  - Lumi's scripts query `#lumi` (`chapter.querySelector`), not `document`.
  - The reduced-motion attribute (`data-motion`) is set on `#lumi`, not `<html>`.
  - The SVG filter sheet is inserted inside `#lumi`.
- **`story.css`.** Rules that could reach into Lumi now skip it with `:where(:not(#lumi *))`, which keeps their specificity. Those rules are:
  - `h1, h2`, `em`, `a`, `a:focus-visible`
  - the `p` and `figure` margin reset
  - `.grain` and `.grain::after`, the only class name both sites used
- **Scrolling.** The Handover sets `html { scroll-behavior: smooth }`. Lumi's own scroll jumps in Scenes 3 and 6 now ask for `behavior: 'instant'`, so they behave as before.

## Lumi style across the whole page

- **Masthead removed.** The masthead is gone from `index.html` and `sources.html`. That removes the wordmark, the Act 1 / Act 2 / Lumi / Sources links and the reading-progress line.
  - `--header-height` is now `0px`.
  - `story.js` no longer looks for the masthead or the progress bar.
  - The "Skip to story" link stays.
  - The sources page keeps its "Back to the story" link.
- **Display font.** Cooper Hewitt headings are always in capitals, with letter-spacing 0. This covers the beat lines, the interview names and the donation numbers.
- **No serif.** Gloock is gone. The lines that used it are now DM Sans:
  - the "inward" beat line
  - the interview quotes
  - the source findings
  - the route nodes

  The Gloock font file and its licence were removed.
- **Flat colour.** The reef transition is now solid `--reef` instead of a gradient.
- **No shadows.** The sources icon's shadow line is now drawn with borders.

- **Illustrations redrawn in Lumi's style.** The new `art/handover-art.js` draws the pieces as inline SVG, following Lumi's rules:
  - 2–5 flat, rounded shapes per object, with no outlines;
  - light from inside each shape, with no shadows;
  - grain from Lumi's filters;
  - colours from tokens only.

  The five illustrations, used six times on the page now that the first four beats are removed (see below), are:
  - the jumper and donation box;
  - the counter;
  - the reef cleaning station;
  - the workshop;
  - the jumper on its hanger.

  How it works:
  - The `<img>` art stays in the HTML as a fallback, and the script swaps each one for its drawing with the same proportions and class.
  - The `img` selectors in `story.css` now read `:is(img, .ha-art)`, so layout and scroll motion are unchanged.
  - The jumper is now cyan with light-cyan checks, and its descriptions say "blue checked jumper" to match.
  - Where a drawing runs off its frame, its edges fade out softly.
- **Photos kept.** The three interview portraits are black-and-white photos of real people and are unchanged.
- **Lumi palette.** `story.css :root` now has Lumi's palette, using the same values as Lumi's `tokens.css`.
- **Graphic elements:**
  - The donation bars are cyan and lime with uneven corners and grain.
  - The 79.2% bar is vermilion on a lavender track.
  - The Expected and Accepted cards are lavender and lime, with no border.
  - The reef focus is a soft glow behind the waiting fish instead of a dashed outline.
  - The route chart is filled tiles with thick haze-deep connectors, with no thin borders.
  - The scroll hint at the bottom of the opening is a thin line with a vermilion bar moving down it.

## Copy changes in The Handover

- **The reef section** (`#reef`) has new copy from the team. The layout, the pinned reef picture and its scroll motion are unchanged.
  - The first beat has the heading "What can a reef teach a reuse shop?" with a short paragraph under it.
  - The second beat has two subheadings with supporting text: "Make the exchange visible." and "Look at what each partner gives."
  - The "Nature-inspired workshop" source link stays.
- **The review-audit section** (`#accounts`) is reworded to say where the finding comes from and what it explains. Heading: "Low sales start with low trust." Paragraph: "Our secondary research traced a chain. When donors aren't sure what happens to their things, fewer good-quality items come in, and fewer good items means less to sell." The "Review audit" source link and the illustration are unchanged.
- **"Follow that bag beyond the counter and you start to see who and what depends on where it goes." is removed.** The reworded review-audit section now leads straight into "We looked to nature…".
- **"Back in Bergamo, the same bag is part of a bigger exchange."** now reads "Let’s get back to Bergamo, the same bag is part of a bigger exchange."
- **The interviews (Giuliana, Ammar, Isola, `#people`) moved up.** They now come straight after "We followed that question into the shop.", before the labelled findings, so the findings follow the interviews they come from.
- **Act 2's findings are labelled by type.** A small pill above each heading says what kind of finding it is, and screen readers hear the label first, for example "Insight: Donors need…".
  - Insights (filled): "Donors need to know…", "Some donors expected their gift…", "At Isola, people work together…".
  - Assumption (dashed, still to test): "After giving something away…".
  - Observation (outlined): "Isola's handmade tags…".
- **"Some donors expected their gift…"** has a side note, "Why 'gift'?": donors picture a person at the other end, so letting go feels like a gift, not a drop-off, and they hope the object will mean as much to the next person.
- **The resale assumption is reworded:** "After giving something away, people need to see what happens to the object. It needs to be much more visible." It replaces "…what a sale helps pay for."
- **In these findings the black text comes first,** then the red part fades in as the heading scrolls into place. The side note follows. With reduced motion everything shows at once. The resale and Isola headings are a step smaller on wide screens, so the longer text fits on one screen.
- **The opening** (`#opening-title`) is now two questions that appear as you scroll: "Donating goods is easy, right?" and then "But do you know what happens next?". It uses the look of Lumi's original opener, with a lavender background and brown text. "next?" sits on a coral highlight, because coral text on lavender would be too hard to read. The "Follow the handover" link is removed.
  - The h1 has the full text as its aria-label. The visible parts are aria-hidden, so screen readers hear the sentence once.
  - The section pins for about 2.5 screen heights (2 on screens 760px wide or less). This uses The Handover's own sticky-stage pattern, driven from `story.js` like the donation scene, so it needs no GSAP.
  - The sequence: "Donating goods is easy," fades in on load and "right?" follows a moment later. "right?" wobbles as you start scrolling. After a pause, question 1 dims to 40% and lifts slightly. Question 2 then rises from behind a mask, "But do you know" first and "what happens next?" second, and its "?" blinks once.
  - Space for both questions is reserved from the start, so nothing jumps. A thin scroll hint at the bottom fades out when question 2 starts.
  - With reduced motion there is no pin or scrub, and both questions show at once.
- **The first four beats of Act 1 are removed:** "You find a jumper at the back of a drawer. / Someone else could still wear it." (with the jumper and donation box), "You bring it to the donation counter." (with the counter), and "You hold the bag a little longer, waiting to find out what can stay." The opening now leads straight into "We wanted to know where usable things go in Bergamo." The ids `#act-one`, `#counter` and `#pause` are gone, and nothing linked to them.
- **The "Continue to Act 2" button** under the life-centred design question (`#trust`) is removed. Act 2 follows straight after it when scrolling.

## Lumi's chapter now opens with Lumi speaking

- **Lumi's Scene 1 is removed** from the combined site. It was the "Have you ever tried to donate something…" question, which now leads the whole page. The section `#lumi-scene-1` no longer exists.
- **"Meet Lumi" card** (`#lumi-meet-lumi`) opens the chapter, before the box opens. It has the eyebrow "Lumi's journey", the heading "Meet Lumi." and one line: "Lumi is a desk lamp, and she has just been given away. Follow her from the donation box to Triciclo's door, and on to a new home." It sits on Scene 2's lavender, so it runs straight into the box. Scene 2's hidden heading is now "Lumi in the box", so it doesn't repeat this one. This card is only in the combined site.
- **Scene 2 follows it.** Its visible heading "But do you know what happens next?" moved into the opening. The section keeps a visually hidden heading, "Meet Lumi", for screen readers. On screen it opens with Lumi's line "Hi, I'm Lumi. I lit up someone's desk for years. This morning they put me in a box. I wonder where I'm going." and then "Every year, thousands of objects in Bergamo take this trip. Follow one of them."
- **Scene labels are renumbered** down by one: Scene 3 becomes Scene 2, and so on up to Scene 9, which becomes Scene 8. Section ids are unchanged. The old Scene 6 never had a visible label, so the labels go from Scene 4 to "Scene 6 · Meet Handover".
- The Lumi project in `Triciclo Link` is unchanged and still has its Scene 1.

## Added

- **"Our goal" reads in five parts** (`goal.js`, in the Lumi project too):
  - The parts are grouped under "What", "How" and "Why".
  - The section holds for about 3 screen heights (2.5 on screens 699px wide or less). Part 1 is there on arrival. Each next part rises line by line from behind a mask, earlier parts dim to 45%, and the new part's keyword gets a butter-yellow marker (`--butter: #FBEFA6`). At the end the whole goal comes back to full strength.
  - The keywords are brown on butter, at 15:1 contrast. Butter-coloured text on vermilion would only be 3.0:1.
  - Screen readers get the full sentence once, from a visually hidden paragraph.
  - With reduced motion there is no pin or scrub, and all parts show at once with their markers.
- **Two new sections in Lumi's chapter**, right after "From concept to Handover". They were added to the Lumi project too, so both sites match.
  - "A quick drop-off had to work without a phone.": brown background, with Lumi's phone and donation box in a lavender glow.
  - "We designed for walk-ins, too.": two routes, "Bring a ticket" and "Walk in", each joined by a line to "Donation records". Screen readers hear "Both routes lead to the Donation records".
  - Headings and labels use Cooper Hewitt in capitals, following the style rule. Text fades in with Lumi's usual text animations.
- **ScrollTrigger.** `ScrollTrigger.refresh()` runs once fonts and images have loaded, so pins are measured with The Handover above them.
- **`sources.html`** has four new entries in its existing format:
  - `#source-lumi-ammar`
  - `#source-lumi-galiena`
  - `#source-lumi-synthesis`
  - `#source-lumi-figma`
- **Evidence links.** "Source" links go from Lumi's evidence to those entries:
  - Scene 3 cards
  - the Scene 4 and 5 quote cards
  - the Scene 6 stage cards
  - next to the two "Try the prototype" links in Scenes 7 and 8

  Quotes from Giuliana link to The Handover's existing `#source-giuliana`.

## Observations, insights and assumptions look different

Each kind of finding now has its own look across the whole page, from the shared `info.css` and `info.js` (both in the Lumi project, so both sites match). A legend under "We wanted to know where usable things go in Bergamo." explains the three.

- **Observed** (eye icon): what we saw or heard. In normal-flow sections it is a field-note card with a strip of tape, a slight tilt and its source underneath. On scroll it drops in and settles.
- **Insight** (spark icon): what we concluded. A 6px coral bar on the left with larger bold text, plus a "→ From …" link back to the observations it came from. The bar grows, then the words light up one by one.
- **Assumption** (question-mark icon): what we believe but have not tested. A dashed card with an "Untested" chip and a "How we'd test it:" line. Its text stays upright at 75% ink. The dashed border draws itself, then the question mark wobbles.
- Every label shows an icon and a word, so the kind never relies on colour alone.
- Inside pinned Lumi scenes, the finding keeps its place and gets only the label (with a bar or dashed border where it fits), so the scroll timing is unchanged.
- With reduced motion, nothing moves and every card shows in its final state.
- Act 2 labels now follow these definitions:
  - "Some donors expected their gift…" is an **observation**, and the "why they call it a gift" note is an **insight**.
  - "At Isola…" is an **observation**.
  - "Isola's handmade tags…" is an **insight**.
  - "After giving something away…" stays an **assumption**.
- The old "Evidence" pills in Lumi's chapter are now "Observed" labels.

## Not changed

- No story text was removed or shortened in either story. The overlapping parts are still waiting for the team's decision.
- The original `The-Handover` folder was not modified. Changes meant for both sites were made in the Lumi project.
