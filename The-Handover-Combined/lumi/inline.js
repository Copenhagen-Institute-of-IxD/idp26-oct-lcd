/*
  Lumi's journey: the full chapter's scripts in one file (built from the Lumi
  project's assets/js/*.js, scenes/*.js and main.js, in the original order).
  Needs lumi/vendor/gsap.min.js and lumi/vendor/ScrollTrigger.min.js first.

  Everything runs inside #lumi: queries use chapter.querySelector, and the
  reduced-motion switch (data-motion) sits on #lumi, not on <html>.
*/
(() => {
const chapter = document.getElementById('lumi');
if (!chapter || !window.gsap) return;

/* ===== assets/js/svg-defs.js ===== */
/*
  Shared SVG filters for every illustration on the site, and the
  reduced-motion switch. Load this script first, at the top of <body>.

  Use a filter on any SVG element:  filter="url(#lumi-tl-soft)"
  (the list of filters and what they are for is at the bottom of tokens.css)

  Tweak the look in FILTERS below:
    freq    grain size (higher = finer)
    amount  grain strength (contrast of the noise)
    blur    soft, airbrushed edge (0 = crisp)
    wobble  imperfect, clay-like edges (0 = none)
*/
(function () {
  const TL = (window.TL = window.TL || {});

  const FILTERS = {
    'lumi-tl-grain-light': { freq: 0.9, amount: 1.8 },
    'lumi-tl-grain': { freq: 0.9, amount: 2.6 },
    'lumi-tl-grain-heavy': { freq: 0.75, amount: 4.2 },
    'lumi-tl-soft': { freq: 0.9, amount: 2.6, blur: 1.2 },
    'lumi-tl-soft-strong': { freq: 0.9, amount: 2.6, blur: 2.5 },
    'lumi-tl-clay': { freq: 0.9, amount: 2.6, wobble: 6 },
  };

  // One grain filter: (blur) → (wobble) → noise, clipped to the shape, blended soft-light.
  function grainFilter(id, { freq, amount, blur = 0, wobble = 0 }) {
    const intercept = (0.5 - amount / 2).toFixed(2);
    let shape = 'SourceGraphic';
    let steps = '';
    if (blur) {
      steps += `<feGaussianBlur in="${shape}" stdDeviation="${blur}" result="soft"/>`;
      shape = 'soft';
    }
    if (wobble) {
      steps +=
        `<feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" seed="4" result="warp"/>` +
        `<feDisplacementMap in="${shape}" in2="warp" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="wobbly"/>`;
      shape = 'wobbly';
    }
    return `
      <filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
        ${steps}
        <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" stitchTiles="stitch" result="noise"/>
        <feColorMatrix in="noise" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="gray"/>
        <feComponentTransfer in="gray" result="contrast">
          <feFuncR type="linear" slope="${amount}" intercept="${intercept}"/>
          <feFuncG type="linear" slope="${amount}" intercept="${intercept}"/>
          <feFuncB type="linear" slope="${amount}" intercept="${intercept}"/>
        </feComponentTransfer>
        <feComposite in="contrast" in2="${shape}" operator="in" result="clipped"/>
        <feBlend in="clipped" in2="${shape}" mode="soft-light" result="textured"/>
        <feComposite in="textured" in2="${shape}" operator="in"/>
      </filter>`;
  }

  const spray = `
      <filter id="lumi-tl-spray" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="1.7" numOctaves="1" seed="2" result="speckle"/>
        <feDisplacementMap in="SourceGraphic" in2="speckle" scale="26" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;

  const filters = Object.entries(FILTERS).map(([id, o]) => grainFilter(id, o)).join('') + spray;

  // Exposed so the style guide can show and copy the markup.
  TL.filterMarkup = (id) => (id === 'lumi-tl-spray' ? spray : grainFilter(id, FILTERS[id])).replace(/\n\s+/g, '\n  ').trim();
  TL.filterSettings = FILTERS;

  chapter.insertAdjacentHTML(
    'afterbegin',
    `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" focusable="false"
          style="position:absolute;width:0;height:0;overflow:hidden"><defs>${filters}</defs></svg>`
  );

  /*
    Reduced motion: <html data-motion="reduced"> when the visitor's system asks
    for less motion. All animation CSS checks this attribute, so the style guide
    can also preview it with TL.setMotion('reduced').
  */
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  TL.setMotion = (value) => (chapter.dataset.motion = value);
  TL.setMotion(mq.matches ? 'reduced' : 'full');
  mq.addEventListener('change', (e) => TL.setMotion(e.matches ? 'reduced' : 'full'));
})();

/* ===== assets/js/lumi.js ===== */
/*
  Lumi, the donated lamp: a reusable SVG character.
  Needs tokens.css, styles.css and assets/js/svg-defs.js on the page.

  Usage:
    const lumi = TL.createLumi({ mood: 'glow' });
    someElement.appendChild(lumi.el);
    lumi.setMood('dim');
    lumi.setChain('curl');     // or null to let the mood choose

  Options:
    mood        'glow' | 'dim' | 'flicker' | 'happy'          (default 'glow')
    chain       'swing' | 'droop' | 'curl' | 'raised'          (default: from the mood)
    view        'front' | 'three-quarter' | 'box' | 'shelf'   (default 'front')
    label       accessible description; leave out to use the default
    decorative  true hides Lumi from screen readers (when nearby text already says it)
    face        false hides her face
    className   extra classes for the <svg>

  Moods (from the narrative):
    glow     valued: warm light, lavender haze, chain swinging, smiling and blinking
    dim      ignored, in a box, refused: grey-lavender, light off, chain drooping, frowning
    flicker  unsure: her light pulses, chain curled, eyes glancing around
    happy    joy: full glow, closed happy eyes, big smile, chain raised like a wave

  Colours come from the --lumi-* tokens in tokens.css.
  Motion and mood changes are in the Lumi section of styles.css.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const MOODS = ['glow', 'dim', 'flicker', 'happy'];
  const CHAINS = ['swing', 'droop', 'curl', 'raised'];
  const VIEWS = ['front', 'three-quarter', 'box', 'shelf'];
  const MOOD_CHAIN = { glow: 'swing', dim: 'droop', flicker: 'curl', happy: 'raised' };
  const MOOD_LABEL = {
    glow: 'glowing warmly',
    dim: 'dim, her light switched off',
    flicker: 'her light flickering',
    happy: 'glowing with joy',
  };
  const VIEW_LABEL = {
    front: '',
    'three-quarter': ', seen from the side',
    box: ', peeking out of a donation box',
    shelf: ', on a shop shelf with a price tag',
  };
  let count = 0;

  // stop-color from a token or a mix of tokens
  const stop = (offset, color, opacity = 1) =>
    `<stop offset="${offset}" style="stop-color:${color}" stop-opacity="${opacity}"/>`;
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;
  const SHADE = 'var(--lumi-shade)', GLOW = 'var(--lumi-glow)', HAZE = 'var(--lumi-haze)';
  const STEM = 'var(--lumi-stem)', BASE = 'var(--lumi-base)', DIM = 'var(--lumi-dim)';

  const SHADE_FRONT = 'M80 244 C78 176 98 112 140 84 C182 58 242 58 282 84 C324 112 342 176 340 244 Z';
  const SHADE_34 = 'M86 240 C84 174 104 112 146 84 C186 60 244 62 282 88 C320 116 336 176 334 240 A124 20 0 0 1 86 240 Z';

  function defs(id, shadePath) {
    return `
    <defs>
      <radialGradient id="${id}-halo" cx="50%" cy="50%" r="50%">
        ${stop(0, GLOW, 0.6)}${stop(0.45, HAZE, 0.4)}${stop(1, HAZE, 0)}
      </radialGradient>
      <linearGradient id="${id}-cone" x1="0" y1="0" x2="0" y2="1">
        ${stop(0, HAZE, 0.9)}${stop(0.5, mix(HAZE, 'white', 30), 0.5)}${stop(1, mix(HAZE, 'white', 60), 0)}
      </linearGradient>
      <radialGradient id="${id}-pool" cx="50%" cy="50%" r="50%">
        ${stop(0, GLOW, 0.5)}${stop(1, GLOW, 0)}
      </radialGradient>
      <radialGradient id="${id}-shade-lit" cx="60%" cy="66%" r="66%">
        ${stop(0, GLOW)}${stop(0.32, SHADE)}${stop(0.62, SHADE)}${stop(1, HAZE)}
      </radialGradient>
      <radialGradient id="${id}-shade-dim" cx="60%" cy="66%" r="66%">
        ${stop(0, mix(DIM, 'white', 25))}${stop(0.7, DIM)}${stop(1, mix(DIM, HAZE, 35))}
      </radialGradient>
      <radialGradient id="${id}-bulb" cx="50%" cy="100%" r="70%">
        ${stop(0, mix(GLOW, 'white', 50), 0.9)}${stop(1, GLOW, 0)}
      </radialGradient>
      <linearGradient id="${id}-stem" x1="0" y1="0" x2="1" y2="0">
        ${stop(0, mix(STEM, 'black', 25))}${stop(0.45, STEM)}${stop(0.72, mix(STEM, 'white', 45))}${stop(1, mix(STEM, 'black', 10))}
      </linearGradient>
      <linearGradient id="${id}-base" x1="0" y1="0" x2="1" y2="0">
        ${stop(0, mix(BASE, HAZE, 40))}${stop(0.3, BASE)}${stop(0.52, mix(BASE, SHADE, 45))}${stop(0.78, BASE)}${stop(1, mix(BASE, HAZE, 40))}
      </linearGradient>
      <linearGradient id="${id}-box" x1="0" y1="0" x2="0" y2="1">
        ${stop(0, mix('var(--burnt-orange)', 'var(--mint-light)', 45))}${stop(1, mix('var(--burnt-orange)', 'var(--mint-light)', 20))}
      </linearGradient>
      <clipPath id="${id}-shade-clip"><path d="${shadePath}"/></clipPath>
    </defs>`;
  }

  // Faces: one expression per mood, hand-drawn marks.
  function faces(shift) {
    return `
        <g class="lumi-faces" transform="translate(${shift})"
           style="fill:var(--lumi-face);stroke:var(--lumi-face)" stroke-linecap="round" stroke-linejoin="round">
          <!-- Bold, simple marks: solid dot eyes and thick rounded strokes. No cheeks. -->
          <g class="lumi-face lumi-face-glow">
            <g class="lumi-eyes" style="stroke:none">
              <circle cx="176" cy="158" r="9.5"/>
              <circle cx="224" cy="158" r="9.5"/>
            </g>
            <path d="M184 180 C184 204 216 204 216 180" style="fill:none" stroke-width="9"/>
          </g>
          <g class="lumi-face lumi-face-dim">
            <g class="lumi-eyes" style="stroke:none">
              <circle cx="178" cy="160" r="9.5"/>
              <circle cx="222" cy="160" r="9.5"/>
            </g>
            <path d="M185 204 C185 182 215 182 215 204" style="fill:none" stroke-width="9"/>
          </g>
          <g class="lumi-face lumi-face-flicker">
            <g class="lumi-eyes" style="stroke:none">
              <circle cx="178" cy="160" r="9.5"/>
              <circle cx="222" cy="160" r="9.5"/>
            </g>
            <path d="M178 192 L222 192" style="fill:none" stroke-width="9"/>
          </g>
          <g class="lumi-face lumi-face-happy">
            <path d="M168 164 C168 150 186 150 186 164" style="fill:none" stroke-width="8.5"/>
            <path d="M214 164 C214 150 232 150 232 164" style="fill:none" stroke-width="8.5"/>
            <path d="M178 184 C188 202 212 202 222 184" style="fill:none" stroke-width="9"/>
          </g>
        </g>`;
  }

  const chain = `
    <g class="lumi-chain" style="fill:var(--lumi-chain);stroke:var(--lumi-chain)">
      <g class="lumi-chain-straight">
        <path d="M122 246 L122 314" stroke-width="5" stroke-linecap="round" style="fill:none"/>
        <circle cx="122" cy="328" r="15" style="stroke:none"/>
      </g>
      <g class="lumi-chain-curl">
        <path d="M122 246 C126 292 118 334 86 336 C60 337 54 306 72 296 C88 287 104 300 98 316"
              stroke-width="5" stroke-linecap="round" style="fill:none"/>
        <circle cx="97" cy="322" r="13" style="stroke:none"/>
      </g>
    </g>`;

  function front(id) {
    return `
    <ellipse class="lumi-halo" cx="210" cy="175" rx="215" ry="200" fill="url(#${id}-halo)"/>
    <ellipse class="lumi-pool" cx="210" cy="452" rx="190" ry="34" fill="url(#${id}-pool)"/>
    <path class="lumi-cone" filter="url(#lumi-tl-spray)" d="M88 244 L332 244 L400 418 Q210 446 20 418 Z" fill="url(#${id}-cone)"/>
    <g class="lumi-body" filter="url(#lumi-tl-soft)">
      <path class="lumi-base" fill="url(#${id}-base)"
            d="M106 424 Q105 420 110 420 L311 421 Q316 421 315 426 L314 452 Q314 456 309 456 L111 455 Q106 455 106 451 Z"/>
      <path class="lumi-stem" fill="url(#${id}-stem)" d="M195 244 L226 244 L227 423 L194 423 Z"/>
      <g class="lumi-shade">
        <path class="lumi-shade-dim" fill="url(#${id}-shade-dim)" d="${SHADE_FRONT}"/>
        <path class="lumi-shade-lit" fill="url(#${id}-shade-lit)" d="${SHADE_FRONT}"/>
        <ellipse class="lumi-bulb" cx="214" cy="244" rx="110" ry="62" fill="url(#${id}-bulb)" clip-path="url(#${id}-shade-clip)"/>
        <path class="lumi-rim" style="fill:${mix(HAZE, 'white', 10)}" d="M80 240 L340 239 L339 247 L81 248 Z"/>
        ${faces('0 0')}
      </g>
    </g>`;
  }

  function threeQuarter(id) {
    return `
    <ellipse class="lumi-halo" cx="214" cy="175" rx="215" ry="200" fill="url(#${id}-halo)"/>
    <ellipse class="lumi-pool" cx="214" cy="444" rx="200" ry="40" fill="url(#${id}-pool)"/>
    <path class="lumi-cone" filter="url(#lumi-tl-spray)" d="M92 252 L328 252 L396 420 Q214 452 26 420 Z" fill="url(#${id}-cone)"/>
    <g class="lumi-body" filter="url(#lumi-tl-soft)">
      <path class="lumi-base-side" style="fill:${mix(BASE, 'black', 18)}"
            d="M106 428 L106 450 A108 20 0 0 0 322 450 L322 428 A108 20 0 0 1 106 428 Z"/>
      <ellipse class="lumi-base" cx="214" cy="428" rx="108" ry="20" fill="url(#${id}-base)"/>
      <path class="lumi-stem" fill="url(#${id}-stem)" d="M200 250 L230 250 L231 430 L199 430 Z"/>
      <g class="lumi-shade">
        <path class="lumi-shade-dim" fill="url(#${id}-shade-dim)" d="${SHADE_34}"/>
        <path class="lumi-shade-lit" fill="url(#${id}-shade-lit)" d="${SHADE_34}"/>
        <ellipse class="lumi-bulb" cx="222" cy="252" rx="110" ry="62" fill="url(#${id}-bulb)" clip-path="url(#${id}-shade-clip)"/>
        <path class="lumi-rim" style="fill:none;stroke:${mix(HAZE, 'white', 10)}" stroke-width="7" d="M88 243 A122 20 0 0 0 332 243"/>
        ${faces('26 6')}
      </g>
    </g>`;
  }

  function box(id) {
    return `
    <ellipse class="lumi-halo" cx="210" cy="175" rx="215" ry="200" fill="url(#${id}-halo)"/>
    <g filter="url(#lumi-tl-clay)">
      <path style="fill:${mix('var(--burnt-orange)', 'var(--mint-light)', 15)}" d="M44 252 L8 200 L150 196 L176 252 Z"/>
      <path style="fill:${mix('var(--burnt-orange)', 'var(--mint-light)', 30)}" d="M376 252 L414 204 L272 196 L244 252 Z"/>
    </g>
    <g class="lumi-body" filter="url(#lumi-tl-soft)">
      <path class="lumi-stem" fill="url(#${id}-stem)" d="M195 244 L226 244 L227 300 L194 300 Z"/>
      <g class="lumi-shade">
        <path class="lumi-shade-dim" fill="url(#${id}-shade-dim)" d="${SHADE_FRONT}"/>
        <path class="lumi-shade-lit" fill="url(#${id}-shade-lit)" d="${SHADE_FRONT}"/>
        <ellipse class="lumi-bulb" cx="214" cy="244" rx="110" ry="62" fill="url(#${id}-bulb)" clip-path="url(#${id}-shade-clip)"/>
        <path class="lumi-rim" style="fill:${mix(HAZE, 'white', 10)}" d="M80 240 L340 239 L339 247 L81 248 Z"/>
        ${faces('0 0')}
      </g>
    </g>
    <g class="lumi-box" filter="url(#lumi-tl-clay)">
      <path fill="url(#${id}-box)" d="M40 250 L380 250 L372 482 L48 486 Z"/>
      <rect x="140" y="330" width="140" height="44" rx="8" style="fill:var(--mint-light)"/>
      <text x="210" y="360" text-anchor="middle" style="fill:var(--brown);font:700 28px var(--font-hand);letter-spacing:1px">DONATION</text>
    </g>`;
  }

  function shelf(id) {
    return `
    ${front(id)}
    <g class="lumi-shelf" filter="url(#lumi-tl-clay)">
      <path style="fill:${mix('var(--burnt-orange)', 'black', 15)}" d="M-10 456 L430 452 L430 480 L-10 484 Z"/>
    </g>
    <g class="lumi-tag" filter="url(#lumi-tl-soft)">
      <path d="M226 318 C246 324 262 336 272 352" style="fill:none;stroke:var(--brown)" stroke-width="3" stroke-linecap="round"/>
      <g transform="rotate(14 300 378)">
        <path style="fill:var(--lime)" d="M266 348 L326 348 Q336 348 336 358 L336 404 Q336 412 328 412 L272 412 Q264 412 264 404 L264 362 Z"/>
        <circle cx="276" cy="358" r="4.5" style="fill:var(--brown)"/>
        <text x="302" y="394" text-anchor="middle" style="fill:var(--brown);font:600 26px var(--font-display)">&#8364;10</text>
      </g>
    </g>`;
  }

  const VIEW_ART = { front, 'three-quarter': threeQuarter, box, shelf };

  // Pause animations of Lumis that are off screen, to keep scrolling smooth.
  const watcher =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => entries.forEach((e) => e.target.toggleAttribute('data-offscreen', !e.isIntersecting)),
          { rootMargin: '120px' }
        )
      : null;

  TL.createLumi = function createLumi(options = {}) {
    const { mood = 'glow', chain: chainPose = null, view = 'front', label, decorative = false, face = true, className = '' } = options;
    if (!VIEWS.includes(view)) console.warn('Lumi: unknown view "' + view + '". Use one of: ' + VIEWS.join(', '));
    const id = 'lumi' + ++count;
    const art = VIEW_ART[view] || front;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 420 500');
    svg.setAttribute('class', ['lumi', 'lumi--' + view, face ? '' : 'lumi--no-face', className].join(' ').replace(/\s+/g, ' ').trim());
    // The chain sits behind the box front in the box view, in front of everything otherwise.
    svg.innerHTML =
      defs(id, view === 'three-quarter' ? SHADE_34 : SHADE_FRONT) +
      (view === 'box' ? art(id).replace('<g class="lumi-box"', chain + '<g class="lumi-box"') : art(id) + chain);

    if (decorative) svg.setAttribute('aria-hidden', 'true');
    else svg.setAttribute('role', 'img');

    let fixedChain = chainPose;

    function update() {
      svg.dataset.chain = fixedChain || MOOD_CHAIN[svg.dataset.mood];
      if (!decorative) svg.setAttribute('aria-label', label || 'Lumi the lamp, ' + MOOD_LABEL[svg.dataset.mood] + VIEW_LABEL[view]);
    }

    function setMood(next) {
      if (!MOODS.includes(next)) return console.warn('Lumi: unknown mood "' + next + '". Use one of: ' + MOODS.join(', '));
      svg.dataset.mood = next;
      update();
    }

    function setChain(pose) {
      if (pose && !CHAINS.includes(pose)) return console.warn('Lumi: unknown chain pose "' + pose + '". Use one of: ' + CHAINS.join(', '));
      fixedChain = pose;
      update();
    }

    setMood(mood);
    if (watcher) watcher.observe(svg);

    return {
      el: svg,
      setMood,
      setChain,
      get mood() {
        return svg.dataset.mood;
      },
    };
  };

  /*
    Shortcut for HTML: any element with data-lumi gets a Lumi inside it.
      <div data-lumi="dim" data-lumi-view="box"></div>
      <div data-lumi="glow" data-lumi-chain="curl" data-lumi-decorative></div>
  */
  TL.mountLumis = function mountLumis(root = document) {
    root.querySelectorAll('[data-lumi]').forEach((host) => {
      if (host.lumi) return;
      host.lumi = TL.createLumi({
        mood: host.dataset.lumi || 'glow',
        chain: host.dataset.lumiChain || null,
        view: host.dataset.lumiView || 'front',
        label: host.dataset.lumiLabel,
        decorative: host.hasAttribute('data-lumi-decorative'),
        face: !host.hasAttribute('data-lumi-no-face'),
      });
      host.appendChild(host.lumi.el);
    });
  };
})();

/* ===== assets/js/objects.js ===== */
/*
  Object library: everyday donated objects, drawn in the same style as Lumi.
  Needs tokens.css and assets/js/svg-defs.js on the page.

  Usage:
    const pot = TL.createObject('pot');            // returns an <svg>
    const jacket = TL.createObject('jacket', { stained: true, decorative: true });
    shelf.appendChild(pot);

  or in HTML:  <div data-object="books"></div>   (then call TL.mountObjects())

  Rules every drawing follows (see the style guide, section 3):
  - 2 to 5 flat shapes, rounded and slightly wobbly, no outlines
  - light comes from inside each shape as a soft gradient, never a drop shadow
  - colours only from the tokens in tokens.css
  - drawn on a 200 x 200 grid, sitting on the bottom edge
*/
(function () {
  const TL = (window.TL = window.TL || {});
  let count = 0;

  const v = (name) => `var(--${name})`;
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;
  const lighter = (c, pct = 35) => mix(c, 'white', pct);
  const darker = (c, pct = 20) => mix(c, 'black', pct);
  const KRAFT = mix(v('burnt-orange'), v('mint-light'), 45);

  // A soft light-from-inside gradient: lighter on the lit side, deeper on the far side.
  function light(id, color, { angle = 'diagonal', from = 35, to = 15 } = {}) {
    const dir = { diagonal: 'x1="0.2" y1="0" x2="0.8" y2="1"', vertical: 'x1="0" y1="0" x2="0" y2="1"', horizontal: 'x1="0" y1="0" x2="1" y2="0"' }[angle];
    return `<linearGradient id="${id}" ${dir}>
      <stop offset="0" style="stop-color:${lighter(color, from)}"/>
      <stop offset="0.55" style="stop-color:${color}"/>
      <stop offset="1" style="stop-color:${darker(color, to)}"/>
    </linearGradient>`;
  }
  const fill = (id) => `fill="url(#${id})"`;
  const solid = (color) => `style="fill:${color}"`;

  const OBJECTS = {
    box: {
      label: 'A cardboard donation box with its flaps open',
      filter: 'lumi-tl-clay',
      draw: (id) => `
        <defs>${light(id + 'a', KRAFT, { angle: 'vertical', from: 20 })}</defs>
        <path ${solid(mix(KRAFT, 'white', 25))} d="M38 82 L12 58 L86 54 L100 82 Z"/>
        <path ${solid(darker(KRAFT, 12))} d="M162 82 L190 62 L116 54 L100 82 Z"/>
        <path ${fill(id + 'a')} d="M38 80 L162 80 L158 186 L42 188 Z"/>
        <rect x="64" y="118" width="72" height="26" rx="5" ${solid(v('mint-light'))}/>
        <text x="100" y="136" text-anchor="middle" style="fill:${v('brown')};font:700 14.5px ${v('font-hand')};letter-spacing:0.5px">DONATION</text>`,
    },

    jug: {
      label: 'A jug full of kitchen utensils',
      draw: (id) => `
        <defs>${light(id + 'a', v('haze-deep'))}${light(id + 'b', v('vermilion'))}</defs>
        <g transform="rotate(-14 82 70)">
          <ellipse cx="82" cy="34" rx="13" ry="18" ${solid(v('mint-light'))}/>
          <rect x="78" y="46" width="8" height="70" rx="4" ${solid(darker(v('mint-light'), 12))}/>
        </g>
        <g transform="rotate(12 124 70)">
          <rect x="110" y="18" width="28" height="38" rx="8" ${fill(id + 'b')}/>
          <rect x="120" y="50" width="8" height="66" rx="4" ${solid(darker(v('vermilion'), 25))}/>
        </g>
        <path ${solid(darker(v('haze-deep'), 18))} d="M142 106 C182 102 184 158 142 158 L142 144 C164 146 164 118 142 120 Z"/>
        <path ${fill(id + 'a')} d="M54 94 C52 124 50 164 64 186 L136 186 C150 164 148 124 146 94 C120 88 80 88 54 94 Z"/>`,
    },

    car: {
      label: 'A small toy car',
      draw: (id) => `
        <defs>${light(id + 'a', v('vermilion'))}${light(id + 'b', v('cyan-light'), { angle: 'vertical', from: 40 })}</defs>
        <path ${fill(id + 'a')} d="M22 140 C22 120 32 114 52 112 L70 90 C76 82 84 80 96 80 L130 80 C142 80 150 86 156 98 L164 112 C180 114 186 124 184 140 C184 150 178 154 170 154 L30 154 C24 154 22 148 22 140 Z"/>
        <path ${fill(id + 'b')} d="M80 94 C84 88 88 86 96 86 L126 86 C136 86 142 92 146 104 L148 112 L70 112 Z"/>
        <circle cx="60" cy="156" r="19" ${solid(v('brown'))}/>
        <circle cx="148" cy="156" r="19" ${solid(v('brown'))}/>
        <circle cx="60" cy="156" r="6" ${solid(v('lavender'))}/><circle cx="148" cy="156" r="6" ${solid(v('lavender'))}/>`,
    },

    books: {
      label: 'A stack of three books',
      draw: (id) => `
        <defs>${light(id + 'a', v('cyan'), { angle: 'vertical' })}${light(id + 'b', v('deep-red'), { angle: 'vertical' })}${light(id + 'c', v('lime'), { angle: 'vertical' })}</defs>
        <rect x="30" y="152" width="140" height="34" rx="7" ${fill(id + 'a')}/>
        <rect x="150" y="158" width="14" height="22" rx="3" ${solid(v('mint-light'))}/>
        <g transform="rotate(-5 100 135)">
          <rect x="42" y="118" width="120" height="32" rx="7" ${fill(id + 'b')}/>
          <rect x="142" y="124" width="14" height="20" rx="3" ${solid(v('mint-light'))}/>
        </g>
        <g transform="rotate(6 96 100)">
          <rect x="36" y="84" width="116" height="30" rx="7" ${fill(id + 'c')}/>
          <rect x="132" y="90" width="14" height="18" rx="3" ${solid(v('mint-light'))}/>
        </g>`,
    },

    pot: {
      label: 'A cooking pot with a lid',
      draw: (id) => `
        <defs>${light(id + 'a', v('burnt-orange'))}${light(id + 'b', v('burnt-orange'), { angle: 'vertical', from: 50 })}</defs>
        <rect x="18" y="104" width="30" height="14" rx="7" ${solid(darker(v('burnt-orange'), 25))}/>
        <rect x="152" y="104" width="30" height="14" rx="7" ${solid(darker(v('burnt-orange'), 25))}/>
        <path ${fill(id + 'a')} d="M40 98 L160 98 L154 166 C152 180 144 186 130 186 L70 186 C56 186 48 180 46 166 Z"/>
        <path ${fill(id + 'b')} d="M32 100 C36 70 164 70 168 100 Z"/>
        <ellipse cx="100" cy="72" rx="14" ry="9" ${solid(v('brown'))}/>`,
    },

    spray: {
      label: 'A spray bottle',
      draw: (id) => `
        <defs>${light(id + 'a', v('lime'))}${light(id + 'b', v('vermilion'))}</defs>
        <rect x="84" y="74" width="34" height="26" rx="5" ${solid(darker(v('vermilion'), 25))}/>
        <path ${fill(id + 'b')} d="M72 44 L150 44 C158 44 162 52 156 58 L138 68 L138 80 L78 80 C70 80 66 74 66 66 L66 52 C66 46 68 44 72 44 Z M100 80 C98 98 92 108 80 112 L78 104 C86 98 88 90 88 80 Z"/>
        <rect x="152" y="46" width="16" height="11" rx="4" ${solid(v('brown'))}/>
        <path ${fill(id + 'a')} d="M70 96 L134 96 C142 96 148 104 148 114 L148 176 C148 184 142 188 134 188 L70 188 C62 188 56 184 56 176 L56 114 C56 104 62 96 70 96 Z"/>
        <rect x="72" y="124" width="60" height="36" rx="8" ${solid(v('mint-light'))} opacity="0.9"/>`,
    },

    jacket: {
      label: 'A jacket',
      labelStained: 'A jacket with a big stain',
      draw: (id, o) => `
        <defs>${light(id + 'a', v('deep-red'), { from: 30 })}</defs>
        <path ${fill(id + 'a')} d="M58 50 L82 40 C90 50 110 50 118 40 L142 50 L174 122 L152 132 L144 110 L144 186 L56 186 L56 110 L48 132 L26 122 Z"/>
        <path ${solid(v('brown'))} d="M82 40 C88 62 112 62 118 40 L112 36 C106 48 94 48 88 36 Z"/>
        <rect x="98" y="58" width="4" height="128" rx="2" ${solid(v('lavender'))}/>
        ${o.stained ? `<path ${solid(v('brown'))} opacity="0.55" d="M112 118 C124 110 138 116 134 130 C142 136 132 152 120 146 C110 152 100 140 106 132 C98 126 104 116 112 118 Z"/>` : ''}`,
    },

    chair: {
      label: 'A wooden chair',
      draw: (id) => `
        <defs>${light(id + 'a', v('cyan'))}${light(id + 'b', v('cyan'), { angle: 'vertical', from: 45 })}</defs>
        <path ${fill(id + 'a')} d="M58 26 C58 18 64 14 72 14 L128 14 C136 14 142 18 142 26 L142 100 L58 100 Z"/>
        <path ${solid(v('brown'))} d="M38 128 L48 128 L46 190 L36 190 Z M152 128 L162 128 L164 190 L154 190 Z M66 128 L74 128 L73 172 L65 172 Z M126 128 L134 128 L135 172 L127 172 Z"/>
        <path ${fill(id + 'b')} d="M44 100 L156 100 L168 130 L32 130 Z"/>`,
    },

    phone: {
      label: 'A phone showing the Handover app',
      draw: (id) => `
        <defs>
          <radialGradient id="${id}a" cx="50%" cy="85%" r="85%">
            <stop offset="0" style="stop-color:${v('glow')}"/>
            <stop offset="0.35" style="stop-color:${v('vermilion')}"/>
            <stop offset="0.75" style="stop-color:${v('haze-deep')}"/>
            <stop offset="1" style="stop-color:${v('cyan')}"/>
          </radialGradient>
        </defs>
        <rect x="56" y="10" width="88" height="180" rx="20" ${solid(v('brown'))}/>
        <rect x="63" y="19" width="74" height="162" rx="14" ${fill(id + 'a')}/>
        <rect x="70" y="36" width="60" height="22" rx="11" ${solid(v('mint-light'))} opacity="0.92"/>
        <circle cx="82" cy="47" r="5" ${solid(v('lime'))}/>`,
    },

    tag: {
      label: 'A price tag for 10 euros',
      draw: (id) => `
        <defs>${light(id + 'a', v('lime'), { from: 30 })}</defs>
        <path d="M30 26 C52 34 70 52 82 70" style="fill:none;stroke:${v('brown')}" stroke-width="3.5" stroke-linecap="round"/>
        <g transform="rotate(18 112 122)">
          <path ${fill(id + 'a')} d="M64 72 L150 72 Q164 72 164 86 L164 166 Q164 178 152 178 L72 178 Q60 178 60 166 L60 96 Z"/>
          <circle cx="80" cy="92" r="6" ${solid(v('brown'))}/>
          <text x="114" y="146" text-anchor="middle" style="fill:${v('brown')};font:600 38px ${v('font-display')}">&#8364;10</text>
        </g>`,
    },

    form: {
      label: 'A long donation form to fill in',
      filter: 'lumi-tl-clay',
      draw: (id) => `
        <defs>${light(id + 'a', v('mint-light'), { angle: 'vertical', from: 40, to: 6 })}</defs>
        <path ${fill(id + 'a')} d="M42 12 L158 14 L162 190 L38 188 Z"/>
        <rect x="56" y="28" width="88" height="16" rx="8" ${solid(v('deep-red'))}/>
        <path ${solid(v('lavender'))} d="M56 60 h88 a4 4 0 0 1 0 9 h-88 a4 4 0 0 1 0 -9 Z M56 80 h70 a4 4 0 0 1 0 9 h-70 a4 4 0 0 1 0 -9 Z M56 100 h88 a4 4 0 0 1 0 9 h-88 a4 4 0 0 1 0 -9 Z M56 120 h56 a4 4 0 0 1 0 9 h-56 a4 4 0 0 1 0 -9 Z"/>
        <path ${solid(v('cyan'))} d="M56 146 h14 v14 h-14 Z M56 168 h14 v14 h-14 Z"/>
        <path ${solid(v('lavender'))} d="M80 149 h56 a4 4 0 0 1 0 9 h-56 a4 4 0 0 1 0 -9 Z M80 171 h44 a4 4 0 0 1 0 9 h-44 a4 4 0 0 1 0 -9 Z"/>`,
    },

    door: {
      label: "Triciclo's front door, with a bell",
      filter: 'lumi-tl-clay',
      draw: (id) => `
        <defs>${light(id + 'a', v('deep-red'))}${light(id + 'b', v('cyan'), { from: 30, to: 25 })}</defs>
        <path ${fill(id + 'a')} d="M28 196 L28 72 C28 30 62 8 100 8 C138 8 172 30 172 72 L172 196 Z"/>
        <path ${fill(id + 'b')} d="M46 196 L46 76 C46 44 70 26 100 26 C130 26 154 44 154 76 L154 196 Z"/>
        <rect x="66" y="52" width="68" height="20" rx="10" ${solid(v('mint-light'))}/>
        <text x="100" y="66.5" text-anchor="middle" style="fill:${v('brown')};font:600 11px ${v('font-display')};letter-spacing:1px">TRICICLO</text>
        <circle cx="132" cy="122" r="8" ${solid(v('lime'))}/>
        <path ${solid(v('burnt-orange'))} d="M160 92 C160 84 168 80 172 80 L172 104 L160 104 Z"/>`,
    },
  };

  TL.objectNames = Object.keys(OBJECTS);

  TL.createObject = function createObject(name, options = {}) {
    const obj = OBJECTS[name];
    if (!obj) throw new Error('Unknown object "' + name + '". Use one of: ' + TL.objectNames.join(', '));
    const id = 'obj' + ++count + '-';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 200');
    svg.setAttribute('class', ('tl-object tl-object--' + name + ' ' + (options.className || '')).trim());
    svg.innerHTML = `<g filter="url(#${options.filter || obj.filter || 'lumi-tl-soft'})">${obj.draw(id, options)}</g>`;
    if (options.decorative) svg.setAttribute('aria-hidden', 'true');
    else {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', options.label || (options.stained && obj.labelStained) || obj.label);
    }
    return svg;
  };

  TL.mountObjects = function mountObjects(root = document) {
    root.querySelectorAll('[data-object]').forEach((host) => {
      if (host.querySelector('.tl-object')) return;
      host.appendChild(
        TL.createObject(host.dataset.object, {
          decorative: host.hasAttribute('data-object-decorative'),
          stained: host.hasAttribute('data-object-stained'),
          label: host.dataset.objectLabel,
        })
      );
    });
  };
})();

/* ===== assets/js/screens.js ===== */
/*
  The Handover screens, shared by Scene 7 (the donor's phone) and Scene 8 (the
  drop-off desk's iPad): the Figma exports in public/screens/, their titles and
  alt text, where things sit on them (HOT), and the device frames around them.
  Loaded before the scenes; they use TL.screens.

  A device: <div class="s7-slot" data-device="phone|tablet" data-shots="d9 d10">
  becomes a frame (.s7d) around a sharp screen (.s7d-screen) holding one figure
  per screen (.s7-shot): the export, over a drawn stand-in shown if it's missing.
  'lock' is a lock screen with a notification, drawn in HTML.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  // ---------- The screens ----------
  const SHOTS = {
    d1: ['Check it before you bring it', 'The intro: check an item before bringing it to Triciclo.'],
    d2: ['How big is it?', 'Choosing the item’s size, with Small selected.'],
    d3: ['Give it a clean', 'The check found dust on the lamp and asks for a quick clean.'],
    d4: ['Check the new photo', 'A new photo of the lamp after cleaning, ready to check again.'],
    d5: ['The lamp looks ready', 'The second check passed: the lamp can be donated.'],
    d6: ['We can’t accept this cushion', 'A refusal with its reason, before the trip.'],
    d7: ['Where to take it', 'Where to take the cushion instead: the council waste centre.'],
    d8: ['Your box', 'Each item’s status: Ready, Needs cleaning or For disposal.'],
    d9: ['Tell its story', 'A field to write what the lamp meant, and a box to share it on the shop tag.'],
    d10: ['Choose a time', 'Booking a time to drop the box off.'],
    d11: ['Your ticket', 'Ticket TC-1045 for the lamp, with a QR code to show at the door.'],
    d12: ['The lamp shines again', 'Before and after photos: the lamp has found a new home.'],
    d13: ['Thanks, Alex!', 'A receipt and +20 T-Card points.'],
    w1: ['Today at the drop-off desk', 'The day at the desk: 8 expected drop-offs, 2 in review, 3 completed.'],
    w2: ['Scan a drop-off ticket', 'Scanning the donor’s ticket loads the appointment and its items.'],
    w3: ['Check the items', 'Each item with Accept, Clean or recheck, and Decline.'],
    w4: ['Explain the decision', 'An editable AI draft of the reason; staff make the final decision.'],
    w5: ['Review the form', 'The prefilled form, with the item’s story on a card.'],
    w6: ['Review the donation', 'The whole donation on one screen, ready to confirm.'],
    w7: ['Donation recorded', 'The donation is saved, and the donor will get updates on each item.'],
  };
  // the Figma exports (PNG at 2x), by screen
  const FILE = {
    d1: 'donor/d01-check-before', d2: 'donor/d02-how-big', d3: 'donor/d03-give-it-a-clean', d4: 'donor/d04-new-photo',
    d5: 'donor/d05-lamp-ready', d6: 'donor/d06-cushion-refused', d7: 'donor/d07-where-to-take-it', d8: 'donor/d08-your-box',
    d9: 'donor/d09-tell-its-story', d10: 'donor/d10-choose-time', d11: 'donor/d11-ticket', d12: 'donor/d12-lamp-shines',
    d13: 'donor/d13-thanks',
    w1: 'desk/w01-today', w2: 'desk/w02-scan-ticket', w3: 'desk/w03-check-items', w4: 'desk/w04-explain-decision',
    w5: 'desk/w05-review-form', w6: 'desk/w06-review-donation', w7: 'desk/w07-donation-recorded',
  };
  const SIZE = { phone: [393, 852], tablet: [960, 720] }; // the exports' pixel size
  // where things sit on a screen, in % of the image (left, top, width, height), measured on the exports
  const HOT = {
    d9field: [5.5, 46, 89, 5.5],    // the story line inside "Write a few lines"
    d9check: [5, 64.5, 85, 6.5],    // "Triciclo may share my story anonymously"
    d11qr: [29, 32.5, 42, 19.5],    // the ticket's QR code
    w3accept: [65.4, 63.6, 29.8, 6],   // "Accept item"
    w4staff: [51.5, 62.5, 23, 5.5],    // "Staff make the final decision"
    w5story: [68.8, 29.8, 27.8, 54.1], // the story card
    w1list: [24, 46.6, 72.6, 36.2],    // the appointments list
    w2scan: [52.5, 39, 15.5, 21],      // the QR code inside the scan box
    w4draft: [51, 30, 45.7, 37],       // the AI draft message, down to "Staff make the final decision"
  };
  const box = (k) => `left:${HOT[k][0]}%;top:${HOT[k][1]}%;width:${HOT[k][2]}%;height:${HOT[k][3]}%`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // the stand-in: the screen's title, what it shows, and the parts the overlays point at
  function standIn(id) {
    const [title, what] = SHOTS[id];
    const parts = {
      d9: `<span class="s7-ph-field" style="${box('d9field')}"></span><span class="s7-ph-check" style="${box('d9check')}">Triciclo may share my story on the shop tag</span>`,
      d11: `<span class="s7-ph-qr" style="${box('d11qr')}"></span>`,
      w3: `<span class="s7-ph-btn" style="${box('w3accept')}">Accept</span>`,
      w4: `<span class="s7-ph-line" style="${box('w4staff')}">Staff make the final decision</span>`,
      w5: `<span class="s7-ph-card" style="${box('w5story')}">Its story</span>`,
    };
    return `<div class="s7-ph" aria-hidden="true"><p class="s7-ph-app">Handover</p><p class="s7-ph-title">${esc(title)}</p><p class="s7-ph-what">${esc(what)}</p>${parts[id] || '<span class="s7-ph-block"></span>'}</div>`;
  }
  function shot(id, kind) {
    if (id === 'lock') {
      return `<figure class="s7-shot s7-shot--lock" data-id="lock" aria-hidden="true">
        <p class="s7-lock-time">18:42</p>
        <div class="s7-notif"><p class="s7-notif-app"><span></span>Handover · now</p>
          <p><strong>The lamp shines again.</strong> It found a new home.</p></div>
      </figure>`;
    }
    const [title, what] = SHOTS[id];
    const [w, h] = SIZE[kind];
    return `<figure class="s7-shot" data-id="${id}">${standIn(id)}<img src="lumi/screens/${FILE[id]}.png" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${esc(title)}: ${esc(what)}"></figure>`;
  }
  function device(slot) {
    const kind = slot.dataset.device;
    const ids = slot.dataset.shots.split(' ');
    slot.innerHTML = `<div class="s7d s7d--${kind}"><div class="s7d-screen"><div class="s7d-zoom">${ids.map((id) => shot(id, kind)).join('')}</div></div></div>`;
    // a missing export: hide the broken image, let the stand-in speak for it
    slot.querySelectorAll('img').forEach((img) => {
      const missing = () => {
        img.hidden = true;
        const ph = img.previousElementSibling;
        ph.removeAttribute('aria-hidden');
        ph.setAttribute('role', 'img');
        ph.setAttribute('aria-label', img.alt);
      };
      if (img.complete && !img.naturalWidth) missing();
      img.addEventListener('error', missing);
    });
    const shots = {};
    slot.querySelectorAll('.s7-shot').forEach((f) => (shots[f.dataset.id] = f));
    return { el: slot.querySelector('.s7d'), zoom: slot.querySelector('.s7d-zoom'), shots };
  }
  // an overlay on a screen, placed by HOT
  function overlay(dev, key, cls) {
    const el = document.createElement('span');
    el.className = 's7-hot ' + cls;
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = box(key);
    dev.zoom.appendChild(el);
    return el;
  }

  /*
    Pin a section and scrub a timeline with scroll, holding still at each of its
    labels for a stretch of scroll so every screen can be read. This replaces
    ScrollTrigger's snap, which could leave the scrub stuck when someone kept
    scrolling while it was snapping; nothing here ever moves the page.
      unit: px of scroll per second of timeline · hold: the pause, in seconds
      measure: called on refresh, with the timeline at its start
  */
  function holdScrub({ trigger, tl, unit = () => innerHeight * 0.36, hold = 0.8, smooth = 0.5, measure = () => {} }) {
    // the scroll → time map: a ramp between labels, a flat stretch at each one
    let knots = [];
    let S = 1;
    function build() {
      const D = tl.duration();
      const labels = [...new Set(Object.values(tl.labels))].filter((t) => t > 0 && t < D).sort((a, b) => a - b);
      knots = [[0, 0]];
      let s = 0;
      let t = 0;
      labels.forEach((L) => {
        s += L - t;
        knots.push([s, L]);
        s += hold;
        knots.push([s, L]);
        t = L;
      });
      s += D - t;
      knots.push([s, D]);
      S = s;
    }
    const timeAt = (p) => {
      const s = p * S;
      for (let i = 1; i < knots.length; i++) {
        const [s0, t0] = knots[i - 1];
        const [s1, t1] = knots[i];
        if (s <= s1) return s1 === s0 ? t1 : t0 + ((t1 - t0) * (s - s0)) / (s1 - s0);
      }
      return tl.duration();
    };
    build();
    const P = { t: tl.time() };
    const to = gsap.quickTo(P, 't', { duration: smooth, ease: 'power3', onUpdate: () => tl.time(P.t) });
    const st = ScrollTrigger.create({
      trigger,
      start: 'top top',
      end: () => '+=' + Math.round(S * unit()),
      pin: true,
      invalidateOnRefresh: true,
      onRefreshInit: build,
      // re-measure from the start, then let function-based values be read again
      onRefresh: () => {
        const t = tl.time();
        tl.progress(0);
        measure();
        tl.invalidate().time(t);
        P.t = t;
      },
      onUpdate: (self) => to(timeAt(self.progress)),
    });
    st.timeline = tl; // handy when debugging
    return st;
  }

  TL.screens = { SHOTS, HOT, device, overlay, holdScrub };
})();

/* ===== assets/js/text-anim.js ===== */
/*
  The text animation system. Mark text in HTML with data-anim:
    data-anim="lines"     headlines: a line reveal (each word rises out of its own mask, left to right)
    data-anim="fade"      body copy: a block fade (fades in and rises 16px)
    data-anim="key-line"  the key line: a word highlight linked to scroll (dim words light up one by one;
                          <em> inside it turns coral)

  By default each one plays when it scrolls into view (key lines follow the scroll).
  A section that runs its own timeline puts data-anim-manual on itself and uses the
  helpers instead, e.g. in a pinned scene:
      TL.text.lines(el, tl, at)     TL.text.fade(el, tl, at)     TL.text.key(el, tl, at, duration)
  Splitting keeps the words as text (screen readers read the sentence as usual).
  Reduced motion: everything shows at once.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const reduced = () => chapter.dataset.motion === 'reduced';

  // wrap every word of el (inside any inline elements too) in <span class="ta-w"><span class="ta-wi">
  function split(el) {
    if (el.dataset.split) return [...el.querySelectorAll('.ta-wi')];
    el.dataset.split = '1';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      // a research label (info.css) stays whole
      acceptNode: (n) => (n.parentElement.closest('.info-tag') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const parts = node.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(part));
        const w = document.createElement('span');
        w.className = 'ta-w';
        const i = document.createElement('span');
        i.className = 'ta-wi';
        i.textContent = part;
        w.appendChild(i);
        frag.appendChild(w);
      });
      node.replaceWith(frag);
    });
    return [...el.querySelectorAll('.ta-wi')];
  }

  const text = {
    split,
    // a headline's line reveal; returns the timeline
    lines(el, tl, at = 0, { duration = 0.55, stagger = 0.035 } = {}) {
      el.classList.add('ta-lines');
      return tl.fromTo(split(el), { yPercent: 110 }, { yPercent: 0, duration, stagger, ease: 'power3.out' }, at)
        .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, at);
    },
    // a block fade
    fade(el, tl, at = 0, { duration = 0.5, y = 16 } = {}) {
      return tl.fromTo(el, { autoAlpha: 0, y }, { autoAlpha: 1, y: 0, duration, ease: 'power2.out' }, at);
    },
    // the key line's highlight: words go from dim to full, one after another, over `duration`
    key(el, tl, at = 0, duration = 1) {
      el.classList.add('ta-key');
      const words = split(el);
      return tl.fromTo(words, { '--lit': 0 }, { '--lit': 1, duration: duration / 3, ease: 'none', stagger: (duration * 2) / 3 / Math.max(1, words.length - 1) }, at);
    },
  };
  TL.text = text;

  // ---------- the default: each [data-anim] plays as it comes into view ----------
  function auto() {
    if (!window.gsap || !window.ScrollTrigger || reduced()) return;
    gsap.registerPlugin(ScrollTrigger);
    chapter.querySelectorAll('[data-anim]').forEach((el) => {
      if (el.closest('[data-anim-manual]')) return;
      const kind = el.dataset.anim;
      if (kind === 'key-line') {
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 45%', scrub: 0.5 } });
        text.key(el, tl, 0, 1);
      } else {
        const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%', once: true } });
        if (kind === 'lines') text.lines(el, tl, 0);
        else text.fade(el, tl, 0);
      }
    });
  }
  (TL.scenes = TL.scenes || []).push(auto);
})();

/* ===== assets/js/info.js ===== */
/*
  Research blocks (see info.css): the labels, and a short motion for each type.

  TL.infoTag(kind) returns the label's HTML: an icon, the word, and a ": " that only
  screen readers hear, so "Observed: …", "Insight: …", "Assumption: …" read as one.

  Motion, once, when a block marked data-info-anim scrolls into view:
    observation  the note drops in and settles, as if pinned (0.4 s); notes in a group land in turn
    insight      the coral bar draws down, then the statement lights up word by word
    assumption   the dashed outline draws itself round the card, then the "?" wobbles once
  Blocks inside the pinned scenes carry the labels only, so they never move on their own.
  Reduced motion: no movement; labels and outlines still show the type.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  const ICONS = {
    observation:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-6.2 10-6.2S22 12 22 12s-3.6 6.2-10 6.2S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="currentColor"/></svg>',
    insight:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 1.8c.8 5.3 4.9 9.4 10.2 10.2-5.3.8-9.4 4.9-10.2 10.2-.8-5.3-4.9-9.4-10.2-10.2C7.1 11.2 11.2 7.1 12 1.8Z" fill="currentColor"/></svg>',
    assumption:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3.2 2.6"/><path d="M9.3 9.4a2.8 2.8 0 1 1 4.2 2.4c-.9.5-1.5 1.1-1.5 2.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.3" r="1.3" fill="currentColor"/></svg>',
  };
  const WORDS = { observation: 'Observed', insight: 'Insight', assumption: 'Assumption' };

  TL.infoTag = (kind, extra = '') =>
    `<span class="info-tag info-tag--${kind}${extra ? ' ' + extra : ''}">${ICONS[kind]}${WORDS[kind]}<span class="info-sep">: </span></span>`;

  function start() {
    const reduced = () =>
      chapter.dataset.motion === 'reduced' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced() || !window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    const once = (el, build) => {
      const tl = gsap.timeline({ paused: true });
      build(tl);
      ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => tl.play() });
    };

    document.body.querySelectorAll('[data-info-anim]').forEach((el) => {
      const kind = el.dataset.info;
      if (kind === 'observation') {
        // a group of notes lands one after another
        const notes = el.matches('.info-card') ? [el] : [...el.querySelectorAll('.info-card')];
        gsap.set(notes, { autoAlpha: 0, y: -26, rotation: -4 });
        once(el, (tl) => tl.to(notes, { autoAlpha: 1, y: 0, rotation: 0, duration: 0.4, ease: 'back.out(2.2)', stagger: 0.18 }));
      } else if (kind === 'insight') {
        const text = el.querySelector('.info-band-text');
        const words = text && TL.text ? TL.text.split(text) : [];
        el.style.setProperty('--bar', 0);
        if (words.length) gsap.set(words, { opacity: 0.2 });
        once(el, (tl) => {
          tl.to(el, { '--bar': 1, duration: 0.35, ease: 'power2.out' });
          if (words.length) tl.to(words, { opacity: 1, duration: 0.25, stagger: 0.05, ease: 'none' }, '>-0.05');
        });
      } else if (kind === 'assumption') {
        const icon = el.querySelector('.info-tag--assumption svg');
        el.style.setProperty('--draw', 0);
        once(el, (tl) => {
          tl.to(el, { '--draw': 1, duration: 0.8, ease: 'power1.inOut' });
          if (icon) tl.to(icon, { keyframes: { rotation: [0, -16, 12, -6, 0] }, duration: 0.6, ease: 'none', transformOrigin: '50% 50%' }, '>-0.1');
        });
      }
    });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene1.js ===== */
/*
  Scene 1: Donating is easy, right?
  A pile of taped-up cardboard boxes, as if someone is moving out. One of them
  is marked DONATION. As the visitor starts to scroll, the pile wobbles.

  Draws into:  <div data-scene1-box></div>
  Tweak:       the pile in PILE (position, size, label of each box), wobble timing in start()
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;

  // Three cardboard shades, so the boxes don't look like one block
  const KRAFT = [
    mix('var(--burnt-orange)', 'var(--mint-light)', 45),
    mix('var(--burnt-orange)', 'var(--mint-light)', 32),
    mix('var(--burnt-orange)', 'var(--mint-light)', 56),
  ];
  const TAPE = mix('var(--burnt-orange)', 'var(--mint-light)', 70);

  // Boxes, drawn back to front. x,y = bottom-left corner of the front face;
  // w,h = front size; d = depth; tilt in degrees; shade = index into KRAFT.
  // label: { text, sticker } — sticker draws a mint label, else it's written on the cardboard.
  const PILE = [
    { x: 30, y: 400, w: 210, h: 150, d: 62, shade: 0, label: { text: 'DONATION', sticker: true } },
    { x: 246, y: 400, w: 178, h: 128, d: 56, shade: 1, label: { text: 'KITCHEN' } },
    { x: 436, y: 402, w: 96, h: 78, d: 32, shade: 2, tilt: 3, label: { text: 'FRAGILE', size: 17 } },
    { x: 62, y: 244, w: 172, h: 112, d: 52, shade: 2, tilt: -3, label: { text: 'BOOKS' } },
    { x: 104, y: 128, w: 104, h: 72, d: 36, shade: 1, tilt: 4, label: { text: 'MISC', size: 22 } },
  ];

  function box({ x, y, w, h, d, shade, tilt = 0, label }) {
    const c = KRAFT[shade];
    const top = y - h;
    const dy = d * 0.55;
    const cx = x + w / 2;
    const face = `M${x} ${top} L${x + w} ${top} L${x + w - 2} ${y} L${x + 2} ${y + 1} Z`;
    const side = `M${x + w} ${top} L${x + w + d} ${top - dy} L${x + w + d - 2} ${y - dy} L${x + w - 2} ${y} Z`;
    const lid = `M${x} ${top} L${x + d} ${top - dy} L${x + w + d} ${top - dy} L${x + w} ${top} Z`;
    // tape: across the lid's middle seam, then a short strip down the front
    const tw = Math.max(14, w * 0.11);
    const tape = `M${cx - tw / 2} ${top} L${cx - tw / 2 + d} ${top - dy} L${cx + tw / 2 + d} ${top - dy} L${cx + tw / 2} ${top} Z
                  M${cx - tw / 2} ${top} L${cx + tw / 2} ${top} L${cx + tw / 2} ${top + h * 0.22} L${cx - tw / 2} ${top + h * 0.22} Z`;
    const size = label.size || 26;
    const ly = top + h * 0.62;
    const lw = label.text.length * size * 0.56 + 24;
    const text = label.sticker
      ? `<g filter="url(#lumi-tl-grain-light)" transform="rotate(-2 ${cx} ${ly})">
           <rect x="${cx - lw / 2}" y="${ly - size * 0.85}" width="${lw}" height="${size * 1.6}" rx="7" style="fill:var(--mint-light)"/>
           <text x="${cx}" y="${ly + size * 0.28}" text-anchor="middle" style="fill:var(--brown);font:700 ${size}px var(--font-hand);letter-spacing:1px">${label.text}</text>
         </g>`
      : `<text x="${cx}" y="${ly + size * 0.28}" text-anchor="middle" transform="rotate(-3 ${cx} ${ly})"
               style="fill:var(--brown);opacity:.85;font:700 ${size}px var(--font-hand);letter-spacing:1px">${label.text}</text>`;
    return `
      <g transform="rotate(${tilt} ${cx} ${y})">
        <g filter="url(#lumi-tl-clay)">
          <path style="fill:${mix(c, 'black', 20)}" d="${side}"/>
          <path style="fill:${c}" d="${face}"/>
          <path style="fill:${mix(c, 'white', 22)}" d="${lid}"/>
          <path style="fill:${TAPE};opacity:.9" d="${tape}"/>
        </g>
        ${text}
      </g>`;
  }

  function boxSVG() {
    return `
    <svg viewBox="0 0 580 420" role="img"
         aria-label="A pile of taped-up cardboard boxes, as if someone is moving out. They are labelled kitchen, books, misc and fragile, and one is marked donation.">
      <ellipse cx="290" cy="404" rx="270" ry="14" style="fill:var(--brown);opacity:.12"/>
      ${PILE.map(box).join('')}
    </svg>`;
  }

  function start() {
    const host = chapter.querySelector('[data-scene1-box]');
    if (!host) return;
    host.innerHTML = boxSVG();
    const box = host.querySelector('svg');

    // Wobble once each time the visitor starts scrolling while the pile is in view.
    let visible = true;
    let lastScroll = 0;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 }).observe(host);

    function wobble() {
      if (chapter.dataset.motion === 'reduced') return;
      box.classList.remove('motion-wobble');
      void box.getBoundingClientRect(); // restart the animation
      box.classList.add('motion-wobble');
    }

    window.addEventListener(
      'scroll',
      () => {
        const now = performance.now();
        if (visible && now - lastScroll > 600) wobble(); // a new scroll gesture, not every frame
        lastScroll = now;
      },
      { passive: true }
    );
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene2.js ===== */
/*
  Scene 2: But do you know what happens next?
  The box lid pops open, Lumi rises out (light off, chain swinging, looking
  around), her light flickers on, and her glow fills the screen.

  How it works: the section is taller than the screen and its content is
  sticky. Scroll progress (0 → 1) through the section sets CSS variables
  on .scene-2, and the CSS in styles.css ("Scene 2") moves things with them:
    --open   lid flaps opening        0 → 1
    --rise   Lumi rising out          0 → 1
    --look   Lumi tilting side to side (deg)
    --shine  her glow filling the screen 0 → 1 (not --glow: that's the colour token)
    --talk   her line and the supporting line appearing 0 → 1

  Tweak the timing in STEPS below (fractions of the scroll through the scene).
*/
(function () {
  const TL = (window.TL = window.TL || {});

  const STEPS = {
    open: [0.04, 0.16],
    rise: [0.14, 0.58],
    flicker: 0.6, // her light starts flickering
    glowOn: 0.72, // her light comes on
    glow: [0.72, 0.88],
    talk: [0.8, 0.94],
  };

  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;
  const KRAFT = mix('var(--burnt-orange)', 'var(--mint-light)', 45);

  // The box is drawn in two layers so Lumi can sit between them.
  // Both use the same 400 x 500 grid as the stage.
  const BOX_BACK = `
    <svg class="s2-box-back" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
      <g filter="url(#lumi-tl-clay)">
        <path style="fill:${mix(KRAFT, 'black', 35)}" d="M92 300 L308 300 L330 332 L70 332 Z"/>
      </g>
    </svg>`;

  const BOX_FRONT = `
    <svg class="s2-box-front" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lumi-s2-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style="stop-color:${mix(KRAFT, 'white', 12)}"/>
          <stop offset="1" style="stop-color:${mix(KRAFT, 'black', 8)}"/>
        </linearGradient>
      </defs>
      <g filter="url(#lumi-tl-clay)">
        <path class="s2-flap s2-flap--left" style="fill:${mix(KRAFT, 'white', 28)}" d="M70 332 L200 332 L200 300 L92 300 Z"/>
        <path class="s2-flap s2-flap--right" style="fill:${mix(KRAFT, 'white', 18)}" d="M200 332 L330 332 L308 300 L200 300 Z"/>
        <path class="s2-seam" style="fill:var(--glow)" d="M198 332 L202 332 L202 300 L198 300 Z"/>
        <path fill="url(#lumi-s2-front)" d="M70 330 L330 330 L326 482 L74 486 Z"/>
      </g>
      <g filter="url(#lumi-tl-grain-light)" transform="rotate(-2 200 408)">
        <rect x="130" y="386" width="140" height="44" rx="8" style="fill:var(--mint-light)"/>
        <text x="200" y="416" text-anchor="middle"
              style="fill:var(--brown);font:700 27px var(--font-hand);letter-spacing:1px">DONATION</text>
      </g>
    </svg>`;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, [a, b]) => clamp((p - a) / (b - a));
  const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2; // sine in-out

  function start() {
    const scene = chapter.querySelector('.scene-2');
    if (!scene) return;
    const stage = scene.querySelector('.s2-stage');
    stage.insertAdjacentHTML('afterbegin', BOX_BACK);
    stage.insertAdjacentHTML('beforeend', BOX_FRONT);

    const lumi = TL.createLumi({ mood: 'dim', chain: 'swing', decorative: true });
    scene.querySelector('.s2-lumi').appendChild(lumi.el);

    let ticking = false;

    function update() {
      ticking = false;
      const reduced = chapter.dataset.motion === 'reduced';
      const rect = scene.getBoundingClientRect();
      const travel = scene.offsetHeight - window.innerHeight;
      const p = reduced ? 1 : clamp(-rect.top / Math.max(travel, 1));

      const rise = ease(seg(p, STEPS.rise));
      const glow = ease(seg(p, STEPS.glow));
      const look = Math.sin(rise * Math.PI * 3) * 7 * (1 - glow);

      scene.style.setProperty('--open', ease(seg(p, STEPS.open)).toFixed(3));
      scene.style.setProperty('--rise', rise.toFixed(3));
      scene.style.setProperty('--look', look.toFixed(2) + 'deg');
      scene.style.setProperty('--shine', glow.toFixed(3));
      scene.style.setProperty('--talk', ease(seg(p, STEPS.talk)).toFixed(3));

      const mood = p >= STEPS.glowOn ? 'glow' : p >= STEPS.flicker ? 'flicker' : 'dim';
      if (lumi.mood !== mood) lumi.setMood(mood);
    }

    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    // the reduce-motion setting can change while the page is open
    new MutationObserver(request).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
    update();
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene3.js ===== */
/*
  Scene 3: Behind Triciclo's door
  The way in (plays on a click on the bell or the door, or on scrolling down at the
  door, which holds the page still until it's done):
  Triciclo's door on a sky ground ("Ring the bell.") unfolds like a box, top flap to
  ceiling, bottom flap to floor; the camera flies down a one-point-perspective
  corridor (nested slices scaled from the centre, not real 3D) into a block of
  stripes, which slide apart onto a glowing room: Lumi on a stage and the line.
  Reduced motion: the door, then one crossfade to the room.
  Back above the scene, the door waits again. Then five stations, pinned in the
  same block (snapping to each one).
    Left:   the station list as a big vertical ticker. The active word sits in the
            middle row with an arrow; the list slides up a row at each step.
    Centre: Lumi on Triciclo's conveyor. She stays put while each station's scene
            slides past. The insight hangs just under the conveyor belt.
    Right:  the evidence (a white card, a grey one peeking out behind; same place
            every station), then the headline (overlapping the picture) and the body.
            Lumi's line sits top-left of the stage, its tail pointing down at her.
  Each switch (about 0.9 s): the ticker slides, the scenes slide (the conveyor
  moves), Lumi bounces and her chain swings; the evidence card slides out left
  while the grey one comes forward and turns white (a new grey one slides in
  behind); the headline and body swap; her bubble shrinks into its tail and pops
  out with the new line; the insight swaps last. Arrow up/down move a station.
  Reduced motion: a quick crossfade, and the arrow jumps to the active word.
  Under 900px: the ticker, her bubble above the picture, the evidence (full
  width), the headline and body, and the insight under the text.

  To change the content, edit STATIONS. To move things in a picture, edit ART.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;

  // ---------- The content ----------
  // lumiMood: flicker | glow | soft (a softer glow) | warm (glow, with a little shake)
  const STATIONS = [
    {
      name: 'The door',
      headline: 'Someone decides on the spot.',
      body: 'An operator checks every item and registers who brought what.',
      lumiLine: 'Someone is looking at me very carefully.',
      quote: "We aren't robots.",
      source: 'Ammar, Triciclo',
      isParaphrase: false,
      insight: 'Every yes or no is a human judgement.',
      lumiMood: 'flicker',
    },
    {
      name: 'Sorting',
      headline: 'Not everything can stay.',
      body: 'Six people sort by hand, guided by experience, what sells and the law.',
      lumiLine: 'Am I a keeper?',
      quote: "Children's items that don't meet EU rules can't be sold, and those rules change month to month.",
      source: 'Ammar, Triciclo',
      isParaphrase: true,
      insight: 'Rules decide as much as taste.',
      lumiMood: 'flicker',
    },
    {
      name: 'Testing',
      headline: 'Does it still work?',
      body: 'Electrical things get plugged in and tried. With no repair department, anything broken is set aside.',
      lumiLine: 'Still working!',
      quote: 'You have to plug it in, try it.',
      source: 'Giuliana, former Triciclo worker',
      isParaphrase: false,
      insight: 'Only what works gets a second life here.',
      lumiMood: 'glow',
    },
    {
      name: 'Cleaning',
      headline: 'Clean enough to sell.',
      body: "Items get a wipe, and clothes go through a sanitising chamber. Mould and stains can't be saved.",
      lumiLine: 'Feeling fresh and new!',
      quote: 'Are you not here also to clean it?',
      source: 'a donor, as remembered by Giuliana, former Triciclo worker',
      isParaphrase: false,
      insight: 'Every dirty donation costs time.',
      lumiMood: 'soft',
    },
    {
      name: 'The shelf',
      headline: 'A price, not a profit.',
      body: 'The price pays the people who sorted, tested and cleaned her, many of them migrants learning to work in Italy.',
      lumiLine: 'A price tag? I thought I was a gift.',
      quote: 'You get everything for free, why are you selling it for 10 euros?',
      source: 'a customer, as told by Ammar, Triciclo',
      isParaphrase: false,
      insight: 'Selling is how the work gets paid.',
      lumiMood: 'warm',
    },
  ];
  const N = STATIONS.length;
  const MOODS = { flicker: 'flicker', glow: 'glow', soft: 'glow', warm: 'glow' };

  // ---------- The pictures ----------
  // Props sit in a Lumi-sized "spot" (% of her box). bg: the colour behind each station.
  const obj = (name, style, extra = {}) => {
    const el = TL.createObject(name, Object.assign({ decorative: true }, extra));
    el.setAttribute('style', style);
    el.classList.add('s3-prop');
    return el.outerHTML;
  };
  const svg = (cls, viewBox, style, inner) =>
    `<svg class="s3-prop ${cls}" viewBox="${viewBox}" aria-hidden="true" style="${style}">${inner}</svg>`;

  const BELL = svg('s3-bell', '0 0 100 100', 'left:96%;bottom:84%;width:22%', `
    <g filter="url(#lumi-tl-soft)">
      <rect x="44" y="4" width="12" height="16" rx="4" style="fill:var(--brown)"/>
      <path style="fill:var(--lime)" d="M18 74 C18 40 30 18 50 18 C70 18 82 40 82 74 Z"/>
      <rect x="10" y="72" width="80" height="12" rx="6" style="fill:${mix('var(--lime)', 'black', 25)}"/>
      <circle cx="50" cy="90" r="8" style="fill:var(--brown)"/>
    </g>`);
  const TABLE = `<div class="s3-prop s3-table" style="left:-72%;bottom:0;width:244%"></div>`;
  const HAND = svg('s3-hand', '0 0 240 200', 'left:86%;bottom:16%;width:64%', `
    <g filter="url(#lumi-tl-soft)">
      <path style="fill:${mix('var(--cyan)', 'black', 10)}" d="M118 -10 L182 -10 L170 76 L112 70 Z"/>
      <path style="fill:var(--brown)" d="M70 96 L150 96 Q160 96 160 106 L160 132 Q160 142 150 142 L70 142 Z"/>
      <rect x="158" y="104" width="30" height="8" rx="3" style="fill:var(--cyan-light)"/>
      <rect x="158" y="126" width="30" height="8" rx="3" style="fill:var(--cyan-light)"/>
      <path style="fill:var(--haze-deep)" d="M84 70 C88 46 148 40 164 62 C176 78 170 104 160 112 C150 120 134 112 136 100 C120 108 98 108 86 100 C74 92 80 80 84 70 Z"/>
    </g>`);
  const SOCKET = svg('', '0 0 100 100', 'left:128%;bottom:24%;width:28%', `
    <g filter="url(#lumi-tl-soft)">
      <rect x="8" y="8" width="84" height="84" rx="22" style="fill:var(--mint-light)"/>
      <circle cx="36" cy="50" r="7" style="fill:var(--brown)"/>
      <circle cx="64" cy="50" r="7" style="fill:var(--brown)"/>
    </g>`);
  const CABLE = `<svg class="s3-prop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="left:60%;bottom:4%;width:84%;height:36%">
      <path d="M2 88 C30 104 52 96 70 70 C80 56 90 52 100 52" style="fill:none;stroke:var(--brown)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    </svg>`;
  const CHAMBER = svg('', '0 0 200 220', 'left:96%;bottom:4%;width:78%', `
    <g filter="url(#lumi-tl-clay)">
      <path style="fill:var(--cyan)" d="M14 218 L14 80 C14 30 54 6 100 6 C146 6 186 30 186 80 L186 218 Z"/>
      <rect x="44" y="70" width="112" height="100" rx="44" style="fill:var(--cyan-light)"/>
    </g>`);
  const SHELF = `
    <div class="s3-prop s3-shelf" style="left:-78%;bottom:58%;width:96%">
      <div class="s3-shelf-objects">${obj('jug', 'width:34%')}${obj('spray', 'width:30%')}${obj('books', 'width:36%')}</div>
      <div class="s3-plank"></div>
    </div>`;

  const ART = [
    { // the door, with its bell (magenta: the glow of the room the way in ends on)
      bg: 'var(--magenta)',
      props: () => obj('door', 'left:-34%;bottom:2%;width:168%') + BELL,
    },
    { // the sorting table
      bg: 'var(--lavender)',
      props: () => TABLE + obj('pot', 'left:-60%;bottom:4%;width:50%') + obj('books', 'left:102%;bottom:4%;width:52%') + obj('jacket', 'left:150%;bottom:4%;width:44%'),
    },
    { // the plug and socket
      bg: 'var(--lime)',
      props: () => CABLE + SOCKET + HAND,
    },
    { // the sanitising chamber
      bg: 'var(--cyan-light)',
      props: () => CHAMBER + obj('jacket', 'left:116%;bottom:26%;width:36%;transform:rotate(-8deg)'),
    },
    { // the shelf and the price tag
      bg: 'var(--glow)',
      props: () => SHELF + obj('car', 'left:128%;bottom:3%;width:46%'),
    },
  ];

  // what Lumi wears at a station (fresh copies, so gradient ids never clash)
  const WEAR = {
    3: () => `
      <svg class="s3-wear s3-cloth" viewBox="0 0 100 60" aria-hidden="true" style="left:44%;top:6%;width:42%">
        <path filter="url(#lumi-tl-soft)" style="fill:var(--lime)" d="M6 18 C20 4 80 0 92 14 C100 26 90 48 70 52 C46 58 14 54 6 40 C2 32 2 24 6 18 Z"/>
      </svg>
      <span class="s3-wear s3-soap" style="left:6%;top:4%;width:12%"></span>
      <span class="s3-wear s3-soap" style="left:88%;top:22%;width:9%"></span>`,
    4: () => TL.createObject('tag', { decorative: true, className: 's3-wear s3-tag' }).outerHTML.replace('<svg ', '<svg style="left:54%;top:46%;width:40%" '),
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // the evidence card's label: where it comes from
  const evFrom = (s) => 'From our interview · ' + s.source.charAt(0).toUpperCase() + s.source.slice(1);

  function start() {
    const scene = chapter.querySelector('.scene-3');
    if (!scene || !window.gsap) return;
    const pin = scene.querySelector('.s3-pin');
    const list = scene.querySelector('.s3-list');
    const count = scene.querySelector('.s3-count');
    const graphic = scene.querySelector('.s3-graphic');
    const backdrop = scene.querySelector('.s3-backdrop');
    const layersEl = scene.querySelector('.s3-layers');
    const beltRun = scene.querySelector('.s3-belt-run');
    const wrap = scene.querySelector('.s3-lumi-wrap');
    const wears = scene.querySelector('.s3-wears');
    const says = scene.querySelector('.s3-says');
    const insight = scene.querySelector('.s3-insight');
    const stack = scene.querySelector('.s3-ev-stack');
    const headline = scene.querySelector('.s3-headline');
    const body = scene.querySelector('.s3-body');
    const extras = scene.querySelector('.s3-extras');
    const status = scene.querySelector('.s3-status');
    const phone = window.matchMedia('(max-width: 899px)');
    const reduced = () => chapter.dataset.motion === 'reduced';

    // ---------- Build from STATIONS ----------
    list.innerHTML = STATIONS.map((s) => `<li>${esc(s.name)}</li>`).join('');
    const items = [...list.children];
    layersEl.innerHTML = ART.map((a) => `<div class="s3-layer"><div class="s3-spot">${a.props()}</div></div>`).join('');
    const layers = [...layersEl.children];
    wears.innerHTML = Object.entries(WEAR).map(([i, draw]) => `<div class="s3-wear-set" data-for="${i}">${draw()}</div>`).join('');
    const wearSets = [...wears.children];
    const lumi = TL.createLumi({ mood: 'flicker', chain: 'droop', decorative: true });
    scene.querySelector('.s3-lumi').appendChild(lumi.el);

    // Under 900px: the insight sits under the text; desktop: under the conveyor belt
    function place() {
      if (phone.matches) extras.appendChild(insight);
      else graphic.appendChild(insight); // under the conveyor, clear of Lumi
      if (evBack) gsap.set(evBack, BACK());
    }

    // ---------- The evidence: a white card in front, a warm grey one peeking out behind ----------
    const BACK = () => (phone.matches ? { x: 12, y: 10 } : { x: 100, y: 20 });
    function evCard() {
      const el = document.createElement('div');
      el.className = 's3-ev';
      el.innerHTML = '<div class="s3-ev-face"></div><div class="s3-ev-text">' + TL.infoTag('observation') + '<p class="s3-ev-from"></p><p class="s3-ev-said"></p></div>';
      stack.appendChild(el);
      return el;
    }
    function evFill(el, s) {
      // a paraphrase of the interview: no quotation marks
      el.querySelector('.s3-ev-from').textContent = evFrom(s);
      el.querySelector('.s3-ev-from').insertAdjacentHTML('beforeend', ' <a class="lumi-src" href="sources.html#' + (/giuliana/i.test(s.source) ? 'source-giuliana' : 'source-lumi-ammar') + '">Source</a>');
      el.querySelector('.s3-ev-said').textContent = s.quote;
    }
    function asFront(el) {
      el.removeAttribute('aria-hidden');
      gsap.set(el, { x: 0, y: 0, autoAlpha: 1, zIndex: 2 });
      gsap.set(el.querySelector('.s3-ev-face'), { opacity: 1 });
      gsap.set(el.querySelector('.s3-ev-text'), { autoAlpha: 1 });
    }
    function asBack(el) {
      el.setAttribute('aria-hidden', 'true');
      gsap.set(el, Object.assign({ autoAlpha: 1, zIndex: 1 }, BACK()));
      gsap.set(el.querySelector('.s3-ev-face'), { opacity: 0 });
      gsap.set(el.querySelector('.s3-ev-text'), { autoAlpha: 0 });
    }
    let evFront = evCard();
    let evBack = evCard();
    asFront(evFront);
    asBack(evBack);

    let current = -1;
    let tl = null;

    // put station i's words and pictures in place (no motion)
    function fill(i) {
      const s = STATIONS[i];
      count.textContent = `[${i + 1}/${N}]`;
      headline.textContent = s.headline;
      body.textContent = s.body;
      says.textContent = s.lumiLine || '';
      says.hidden = !s.lumiLine;
      insight.innerHTML = TL.infoTag('insight') + esc(s.insight);
      backdrop.style.background = ART[i].bg;
      wearSets.forEach((w) => w.classList.toggle('is-on', +w.dataset.for === i));
      const mood = MOODS[s.lumiMood];
      if (lumi.mood !== mood) lumi.setMood(mood);
      lumi.setChain('droop');
      wrap.dataset.mood = s.lumiMood;
      status.textContent = `Station ${i + 1} of ${N}: ${s.name}. ${s.headline}`;
    }
    function tickerTo(i, animate) {
      const row = items[0].offsetHeight;
      items.forEach((li, k) => {
        li.classList.toggle('is-now', k === i);
        li.dataset.far = Math.min(3, Math.abs(k - i));
      });
      const y = -i * row;
      if (animate) gsap.to(list, { y, duration: 0.6, ease: 'power3.inOut', overwrite: true });
      else gsap.set(list, { y });
    }

    function go(i) {
      i = Math.max(0, Math.min(N - 1, i));
      if (i === current) return;
      const from = current;
      const dir = from < 0 || i > from ? 1 : -1;
      current = i;
      if (tl) tl.progress(1).kill();

      // the first time: no motion
      if (from < 0) {
        layers.forEach((l, k) => gsap.set(l, { autoAlpha: k === i ? 1 : 0, xPercent: 0 }));
        fill(i);
        evFill(evFront, STATIONS[i]);
        tickerTo(i, false);
        return;
      }

      const old = layers[from];
      const next = layers[i];
      const lines = [headline, body];
      tickerTo(i, !reduced());

      if (reduced()) {
        // a quick crossfade: nothing slides or bounces
        // the words change at once, so they never wait on an animation
        fill(i);
        evFill(evFront, STATIONS[i]);
        const words = evFront.querySelector('.s3-ev-text');
        gsap.set(old, { autoAlpha: 0, xPercent: 0 });
        gsap.set([...lines, insight], { y: 0, rotation: 0 });
        gsap.set(says, { autoAlpha: says.hidden ? 0 : 1, scale: 1 });
        tl = gsap.timeline().fromTo([next, ...lines, words, says, insight], { autoAlpha: 0.15 }, { autoAlpha: (k, el) => (el === says && says.hidden ? 0 : 1), xPercent: 0, duration: 0.25, ease: 'none' });
        return;
      }

      tl = gsap.timeline({ defaults: { ease: 'power3.inOut' } });
      // the conveyor: the old station slides out to the left, the new one comes in, the belt runs
      tl.to(old, { xPercent: -70 * dir, autoAlpha: 0, duration: 0.6 }, 0)
        .fromTo(next, { xPercent: 70 * dir, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.6 }, 0)
        .fromTo(beltRun, { x: 0 }, { x: -52 * 4 * dir, duration: 0.6, ease: 'power2.inOut' }, 0)
        .set(beltRun, { x: 0 });
      // Lumi stays centred: a small bounce, her chain swinging
      tl.call(() => lumi.setChain('swing'), null, 0)
        .to(wrap, { y: -16, duration: 0.22, ease: 'power2.out' }, 0.05)
        .to(wrap, { y: 0, duration: 0.4, ease: 'bounce.out' }, 0.27)
        .call(() => lumi.setChain('droop'), null, 1.1);
      // the headline and body leave and come back, 60 ms apart
      tl.to(lines, { y: -20, autoAlpha: 0, duration: 0.2, stagger: 0.06, ease: 'power2.in' }, 0)
        .to(insight, { autoAlpha: 0, duration: 0.15 }, 0)
        .call(() => fill(i), null, 0.28)
        .fromTo(lines, { y: 20, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, stagger: 0.06, ease: 'power2.out' }, 0.3);

      // the evidence: the front card slides out left; the grey one comes forward and turns
      // white with the new words; a new grey card slides in behind from the right
      const leaving = evFront;
      const coming = evBack;
      const behind = evCard();
      evFill(coming, STATIONS[i]);
      leaving.setAttribute('aria-hidden', 'true');
      coming.removeAttribute('aria-hidden');
      gsap.set(leaving, { zIndex: 1 });
      gsap.set(coming, { zIndex: 3 });
      gsap.set(behind, { zIndex: 0, autoAlpha: 0, x: BACK().x + 160, y: BACK().y });
      behind.setAttribute('aria-hidden', 'true');
      gsap.set(behind.querySelector('.s3-ev-face'), { opacity: 0 });
      gsap.set(behind.querySelector('.s3-ev-text'), { autoAlpha: 0 });
      evFront = coming;
      evBack = behind;
      tl.to(leaving, { x: -90, autoAlpha: 0, duration: 0.5, ease: 'power3.out' }, 0)
        .to(coming, { x: 0, y: 0, duration: 0.5, ease: 'power3.out' }, 0)
        .to(coming.querySelector('.s3-ev-face'), { opacity: 1, duration: 0.4, ease: 'power2.out' }, 0.05)
        .fromTo(coming.querySelector('.s3-ev-text'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'power2.out' }, 0.2)
        .to(behind, Object.assign({ autoAlpha: 1, duration: 0.5, ease: 'power3.out' }, BACK()), 0.1)
        .call(() => leaving.remove(), null, 0.5)
        .call(() => gsap.set(evFront, { zIndex: 2 }), null, 0.5);

      // her bubble shrinks into its tail, then pops out again with the new line (0.15 s after the card)
      tl.to(says, { scale: 0, duration: 0.13, ease: 'power2.in' }, 0.15)
        .fromTo(says, { scale: 0 }, { scale: 1, autoAlpha: () => (says.hidden ? 0 : 1), duration: 0.36, ease: 'back.out(1.7)' }, 0.3)
        // the insight sticker swaps last
        .fromTo(insight, { rotation: -32, autoAlpha: 0 }, { rotation: 0, autoAlpha: 1, duration: 0.35, ease: 'back.out(2.2)' }, 0.55);
    }

    // ---------- The way in: the door, the corridor, the room ----------
    // Scrubbed by scroll before the stations. Depth is faked: each layer is the door's size,
    // centred on the vanishing point, scaled 1 / (its depth − the camera's).
    const E = scene.querySelector('.s3e');
    const world = E.querySelector('.s3e-world');
    const corridor = E.querySelector('.s3e-corridor');
    const front = E.querySelector('.s3e-front');
    const endWall = E.querySelector('.s3e-end');
    const flaps = [...E.querySelectorAll('.s3e-flap')];
    const leak = E.querySelector('.s3e-leak');
    const boxEl = E.querySelector('.s3e-box');
    const bell = E.querySelector('.s3e-bell');
    const hint = E.querySelector('.s3e-hint');
    const hud = E.querySelector('.s3e-hud');
    const room = E.querySelector('.s3e-room');
    const heroEl = E.querySelector('.s3e-hero');
    const line = E.querySelector('.s3e-line');
    const tickerZone = scene.querySelector('.s3-ticker-zone');
    const textCol = scene.querySelector('.s3-text');
    const hero = TL.createLumi({ mood: 'dim', chain: 'droop', decorative: true });
    heroEl.appendChild(hero.el);
    boxEl.appendChild(TL.createObject('box', { decorative: true }));

    // the stripes: periwinkle, lime, pink, cobalt, magenta, twice
    const STRIPES = ['haze-deep', 'lime', 'pink', 'cobalt', 'magenta'];
    const bands = [...STRIPES, ...STRIPES].map((c) => `<i style="--c:var(--${c})"></i>`).join('');
    const halves = [...E.querySelectorAll('.s3e-half')];
    halves.forEach((h) => (h.innerHTML = bands));

    // the corridor: slices from the door (depth 1) to the end wall
    const Z_END = 4.5;
    const C1 = Z_END - 0.62; // where the camera stops before going into the stripes
    const DEPTHS = Array.from({ length: 7 }, (_, k) => 1 + k * 0.5);
    const ON_WALLS = { 1: ['chair', 'l'], 2: ['books', 'r'], 3: ['jacket', 'l'], 4: ['car', 'r'], 5: ['books', 'l'] };
    // flat silhouettes (no filters: they're scaled every frame)
    const SIL = {
      chair: 'M30 10h14v44h40v14H74v30H64V68H40v30H30z',
      books: 'M14 40h18v58H14zM36 30h16v68H36zM56 46h30l-6 52H56z',
      jacket: 'M38 14l12 10 12-10 22 12 8 50-14 2-4-30v52H34V48l-4 30-14-2 8-50z',
      car: 'M10 62l12-22h42l16 22h10v20H10zM30 92a8 8 0 1 0 0-1zM74 92a8 8 0 1 0 0-1z',
    };
    const pct = (n) => Math.round(n) + '%';
    function slice(t, odd, cls, extra = '') {
      // near: lighter walls (soft light at the edges); far: deeper walls, a brighter floor
      let wall = `color-mix(in srgb, var(--glow), var(--vermilion) ${pct(12 + t * 58)})`;
      if (odd) wall = `color-mix(in srgb, ${wall}, var(--brown) 7%)`;
      const right = `color-mix(in srgb, ${wall}, var(--deep-red) 14%)`;
      const ceil = `color-mix(in srgb, var(--brown), var(--deep-red) ${pct(18 + t * 30 + (odd ? 6 : 0))})`;
      const floor = `color-mix(in srgb, var(--burnt-orange), var(--glow) ${pct(t * 92 + (odd ? 0 : 6))})`;
      return `<div class="s3e-slice ${cls}"><svg viewBox="0 0 300 500" preserveAspectRatio="none">
        <polygon points="0,0 300,0 150,250" style="fill:${ceil}"/>
        <polygon points="300,0 300,500 150,250" style="fill:${right}"/>
        <polygon points="300,500 0,500 150,250" style="fill:${floor}"/>
        <polygon points="0,500 0,0 150,250" style="fill:${wall}"/>
        <rect class="s3e-seam" width="300" height="500"/></svg>${extra}</div>`;
    }
    corridor.innerHTML =
      slice(0, false, 's3e-slice--base') + // everything nearer than the nearest slice: never moves
      DEPTHS.map((z, k) => {
        const w = ON_WALLS[k];
        const thing = w ? `<svg class="s3e-shelf s3e-shelf--${w[1]}" viewBox="0 0 100 104"><path d="${SIL[w[0]]}"/><rect y="98" width="100" height="6" rx="3"/></svg>` : '';
        return slice(k / (DEPTHS.length - 1), k % 2 === 1, '', thing);
      }).join('');
    const base = corridor.firstElementChild;
    base.style.transform = 'scale(40)';
    const slices = [...corridor.children].slice(1).map((el, k) => ({ el, z: DEPTHS[k], thing: el.querySelector('.s3e-shelf') }));

    const P = { fly: 0, dive: 0 }; // fly: down the corridor; dive: into the stripes
    let cEnd = Z_END - 0.1;
    function measure() {
      // close enough that the stripe block fills the screen
      const bw = front.offsetWidth * 0.64;
      const bh = front.offsetHeight * 0.46;
      if (bw && bh) cEnd = Z_END - 1 / (Math.max(innerWidth / bw, innerHeight / bh) * 1.08);
    }
    function render() {
      const c = P.fly * C1 + P.dive * (cEnd - C1);
      const at = (el, z) => {
        const d = z - c;
        if (d < 0.06) { el.style.visibility = 'hidden'; return; } // behind the camera
        el.style.visibility = '';
        el.style.transform = `scale(${(1 / d).toFixed(4)})`;
      };
      slices.forEach((s) => {
        at(s.el, s.z);
        // the things on the walls fade as they come close, instead of filling the screen
        if (s.thing) s.thing.style.opacity = Math.max(0, Math.min(1, (s.z - c - 0.35) / 0.6)).toFixed(2);
      });
      at(endWall, Z_END);
      at(front, 1);
    }

    // Lumi in the room: off, then flickering on, then lit, her chain swinging
    let heroState = '';
    function heroAt(f) {
      const on = etl.labels.room / etl.duration();
      const state = f < on ? 'off' : f < on + 0.035 ? 'flicker' : 'lit';
      if (state === heroState) return;
      heroState = state;
      hero.setMood(state === 'off' ? 'dim' : state === 'flicker' ? 'flicker' : 'glow');
      hero.setChain(state === 'lit' && !reduced() ? 'swing' : 'droop');
    }

    // The way in plays on a click (the bell or the door), not on scroll.
    // state: 'door' (waiting) → 'playing' → 'done' (the stations show)
    let etl = null;
    let state = 'door';
    let skipFade = null;
    function buildEntry() {
      if (etl) etl.kill();
      const touched = [E, world, hud, hint, bell, leak, boxEl, room, heroEl, line, tickerZone, graphic, textCol, ...flaps, ...halves];
      gsap.set(touched, { clearProps: 'transform,opacity,visibility' });
      P.fly = 0;
      P.dive = 0;
      measure();
      const t = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onUpdate: () => heroAt(t.progress()) });
      let handover;
      if (!reduced()) {
        t.addLabel('go', 1.1)
          // 1. the door tilts · 2. it unfolds: top flap → ceiling, bottom flap → floor
          .fromTo(flaps, { rotationX: 0 }, { rotationX: (k) => (k ? -7 : 7), duration: 0.4 }, 1.1)
          .to(flaps, { rotationX: (k) => (k ? -89 : 89), duration: 2 }, 1.5)
          .fromTo([hud, hint, bell], { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.6 }, 1.5)
          // 3. the corridor: the camera goes in, the door's sides fly past
          .fromTo(P, { fly: 0 }, { fly: 1, duration: 3, onUpdate: render }, 3.4)
          .fromTo([...flaps, boxEl, leak], { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.7 }, 3.4)
          // 4. the end wall: into the stripes
          .fromTo(P, { dive: 0 }, { dive: 1, duration: 2.2, ease: 'power2.in', onUpdate: render }, 6.4)
          // 5. the reveal: the stripes slide apart like doors
          .fromTo(halves, { xPercent: 0 }, { xPercent: (k) => (k ? 104 : -104), duration: 1.1, ease: 'back.out(1.5)' }, 8.6)
          .addLabel('room', 9.4)
          .fromTo(room, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'none' }, 'room')
          .fromTo(heroEl, { scale: 0.84, y: 24 }, { scale: 1, y: 0, duration: 0.8, ease: 'back.out(1.6)' }, 'room')
          .fromTo(line, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 9.8);
        handover = 12.4; // the line holds about a second
      } else {
        // reduced motion: the door, then one crossfade to Lumi in the room
        t.addLabel('go', 0)
          .addLabel('room', 0)
          .fromTo([world, hud], { autoAlpha: 1 }, { autoAlpha: 0, duration: 1.2, ease: 'none' }, 0)
          .fromTo(room, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2, ease: 'none' }, 0)
          .set(line, { autoAlpha: 1 }, 0);
        handover = 4.5;
      }
      // the hand-over: the room gives way to the stations, the ticker slides in from the left
      t.fromTo(E, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.8, ease: 'none' }, handover)
        .fromTo(tickerZone, { x: reduced() ? 0 : -90, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out' }, handover + 0.1)
        .fromTo([graphic, textCol], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, ease: 'none' }, handover + 0.2);
      t.eventCallback('onComplete', () => setState('done'));
      etl = t;
      heroState = '';
      if (state === 'door') { t.progress(0); setState('door'); }
      else { t.progress(1); setState('done'); }
      render();
      heroAt(t.progress());
    }
    function setState(v) {
      state = v;
      E.classList.toggle('is-waiting', v === 'door');
    }
    function play() {
      if (state !== 'door') return;
      setState('playing');
      etl.timeScale(reduced() ? 1.4 : 2).play('go'); // about 6 seconds, the door to station 1
    }
    function skip() {
      // scrolled on without ringing: the door steps aside quickly
      if (state === 'done') return;
      setState('done');
      etl.pause();
      skipFade = gsap.to(E, { autoAlpha: 0, duration: reduced() ? 0 : 0.35, onComplete: () => etl.progress(1) });
    }
    function reset() {
      // back above the scene: the door waits again
      if (skipFade) skipFade.kill();
      etl.pause().progress(0);
      gsap.set(E, { autoAlpha: 1 });
      setState('door');
      render();
      heroAt(0);
    }

    // the bell: rings (a soft ding), and the way in plays
    function ding() {
      try {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        const ctx = (ding.ctx = ding.ctx || new A());
        const now = ctx.currentTime;
        [1318.5, 1975.5].forEach((f, k) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(k ? 0.03 : 0.08, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
          o.connect(g).connect(ctx.destination);
          o.start(now);
          o.stop(now + 1.4);
        });
      } catch (e) { /* no sound: fine */ }
    }
    bell.addEventListener('click', () => {
      bell.classList.remove('is-ringing');
      void bell.offsetWidth;
      bell.classList.add('is-ringing');
      if (state === 'door') ding();
      play();
    });
    front.addEventListener('click', play); // the door itself works too

    // ---------- Scroll: pinned, snapping to each station ----------
    gsap.registerPlugin(ScrollTrigger);
    place();
    go(0);
    buildEntry();
    const stepPx = () => Math.round(window.innerHeight * 0.8);
    const st = ScrollTrigger.create({
      trigger: pin,
      start: 'top top',
      end: () => '+=' + stepPx() * (N - 1),
      pin: true,
      snap: { snapTo: 1 / (N - 1), inertia: false, duration: { min: 0.2, max: 0.6 }, delay: 0.05, ease: 'power1.inOut' },
      onUpdate: (self) => {
        if (state !== 'done' && self.progress > 0) {
          if (self.progress > 1.5 / (N - 1)) skip(); // a big jump (scrollbar, a link): the door steps aside
          else {
            // scrolled into the door: hold here and play the way in
            window.scrollTo({ top: self.start, behavior: 'instant' });
            play();
            return;
          }
        }
        go(Math.round(self.progress * (N - 1)));
      },
      onRefresh: () => {
        tickerTo(Math.max(current, 0), false);
        measure();
        render();
      },
    });
    // At the door, scrolling down plays the way in (like the bell), and the page holds still
    // until it's done. Scrolling up still leaves.
    const atDoor = () => state !== 'done' && Math.abs(window.scrollY - st.start) < 8;
    const hold = (e, down) => {
      if (!atDoor()) return;
      if (state === 'playing') e.preventDefault();
      else if (down) {
        e.preventDefault();
        play();
      }
    };
    window.addEventListener('wheel', (e) => hold(e, e.deltaY > 0), { passive: false });
    let touchY = 0;
    window.addEventListener('touchstart', (e) => (touchY = e.touches[0].clientY), { passive: true });
    window.addEventListener('touchmove', (e) => hold(e, touchY - e.touches[0].clientY > 4), { passive: false });
    window.addEventListener('keydown', (e) => {
      const down = ['ArrowDown', 'PageDown', 'End'].includes(e.key) || (e.key === ' ' && e.target === document.body);
      const up = ['ArrowUp', 'PageUp', 'Home'].includes(e.key);
      if (down || up) hold(e, down);
    });

    // well above the scene again: reset the door
    ScrollTrigger.create({ trigger: scene, start: 'top bottom', onLeaveBack: reset });

    // arrow up/down move a station while the scene is pinned
    window.addEventListener('keydown', (e) => {
      if (!st.isActive || state !== 'done' || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      const to = current + (e.key === 'ArrowDown' ? 1 : -1);
      if (to < 0 || to > N - 1) return; // past the ends, the page scrolls on
      e.preventDefault();
      window.scrollTo({ top: st.start + to * stepPx(), behavior: reduced() ? 'instant' : 'smooth' });
    });
    new MutationObserver(buildEntry).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
    phone.addEventListener('change', () => {
      place();
      ScrollTrigger.refresh();
    });
  }

  (TL.scenes = TL.scenes || []).push(start);

  // The closing line: its second sentence fades in 0.3 s after the line comes into view
  (TL.scenes = TL.scenes || []).push(function closingLine() {
    const line = chapter.querySelector('.s3-closing');
    if (!line || !('IntersectionObserver' in window)) return;
    if (chapter.dataset.motion === 'reduced') return;
    line.classList.add('is-waiting');
    new IntersectionObserver((entries, io) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      line.classList.remove('is-waiting');
      io.disconnect();
    }, { threshold: 0.6 }).observe(line);
  });
})();

/* ===== assets/js/scenes/scene4.js ===== */
/*
  Scene 4: A new home
  In the shop, a big hand comes down, lifts Lumi off the shelf and turns her
  over to look at her. Night falls from where she was, and she's glowing on a
  desk in a cosy room. As the visitor keeps scrolling, the seasons change
  outside the window and small moments pass: study nights, a birthday, the
  desk moving to a new corner.

  How it works (like Scene 2): the section is taller than the screen, its
  content is sticky, and scroll progress (0 → 1) sets CSS variables on
  .scene-4 that styles.css ("Scene 4") reads:
    --reach  the hand coming down              0 → 1
    --quote  the evidence card appearing        0 → 1
    --lift   Lumi lifted off the shelf          0 → 1
    --turn   Lumi turned over in the hand       (deg)
    --dark   night filling the screen, the room appearing 0 → 1
             (not --night: that's the colour token); it spreads along ARC
    --cam    the camera orbiting round Lumi, from the desk's front to beside her 0 → 1
    --talk   her line appearing                 0 → 1
  and data attributes on the stage:
    data-season  spring | summer | autumn | winter   (what's outside the window)
    data-sky     the same, on .s4-sticky, once the seasons start: the room's colour
    data-moment  0 | 1 | 2 | 3                        (which moment's props show)

  Tweak the timing in STEPS (fractions of the scroll through the scene).
  The stage is a 600 x 500 grid: the SVGs use those units, and the HTML
  layers are placed in % of it (x / 6, y / 5).
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;

  const STEPS = {
    reach: [0.04, 0.16],
    quote: [0.1, 0.2],
    lift: [0.22, 0.36],
    turn: [0.24, 0.38],
    dark: [0.34, 0.46],
    cam: [0.36, 0.6], // the camera orbits from the front of the desk round to beside Lumi (back, right)
    talk: [0.46, 0.54],
    seasons: [0.46, 1], // the seasons go round twice in this stretch
    moments: [0.56, 0.7, 0.84], // where each moment starts
  };
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const seg = (p, [a, b]) => clamp((p - a) / (b - a));
  const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;

  const SHELF_WOOD = mix('var(--burnt-orange)', 'black', 15);
  const FRAME = mix('var(--night)', 'white', 28);
  const BARK = mix('var(--brown)', 'var(--burnt-orange)', 30);

  // ---------- The shop: a shelf (objects and Lumi are HTML layers) ----------
  const SHOP = `
    <svg class="s4-shop-art" viewBox="0 0 600 500" aria-hidden="true">
      <g filter="url(#lumi-tl-clay)">
        <path style="fill:${SHELF_WOOD}" d="M-20 400 L620 398 L620 422 L-20 424 Z"/>
        <path style="fill:${mix('var(--burnt-orange)', 'black', 28)}" d="M60 422 L92 422 L76 470 Z M508 422 L540 422 L524 470 Z"/>
      </g>
    </svg>`;

  // ---------- The big hand that picks her up, gripping the top of her shade ----------
  const HAND = `
    <svg class="s4-hand" viewBox="0 0 600 500" aria-hidden="true">
      <g filter="url(#lumi-tl-soft)">
        <path style="fill:${mix('var(--cyan)', 'black', 10)}" d="M262 -420 L340 -420 L344 176 L256 176 Z"/>
        <rect x="250" y="150" width="100" height="22" rx="10" style="fill:var(--cyan-light)"/>
        <ellipse cx="300" cy="196" rx="84" ry="34" style="fill:var(--haze-deep)"/>
        <rect x="236" y="190" width="28" height="48" rx="14" style="fill:var(--haze-deep)"/>
        <rect x="268" y="196" width="28" height="44" rx="14" style="fill:var(--haze-deep)"/>
        <rect x="300" y="196" width="28" height="44" rx="14" style="fill:var(--haze-deep)"/>
        <rect x="332" y="190" width="28" height="46" rx="14" style="fill:var(--haze-deep)"/>
      </g>
    </svg>`;

  // ---------- The room at night ----------
  const blossoms = [[96, 198], [132, 180], [160, 146], [178, 168], [206, 158], [228, 150], [118, 190]];
  const SPRING = blossoms
    .map(([x, y], i) => `<circle cx="${x}" cy="${y - 4}" r="${i % 2 ? 6 : 8}" style="fill:${i % 3 ? 'var(--lime)' : 'var(--mint-light)'}"/>`)
    .join('');
  const leaf = (x, y, r, c) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" transform="rotate(${r} ${x} ${y})" style="fill:${c}"/>`;
  const SUMMER =
    [[90, 196, -30], [110, 186, 20], [134, 176, -40], [150, 160, 30], [164, 140, -20], [180, 158, 40], [198, 150, -30], [218, 150, 20], [232, 140, -50], [124, 196, 60]]
      .map(([x, y, r], i) => leaf(x, y - 6, r, i % 2 ? 'var(--lime)' : mix('var(--lime)', 'black', 30)))
      .join('') +
    [[96, 100], [150, 118], [88, 150], [206, 206]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" style="fill:var(--lime)" opacity=".9"/>`).join('');
  const AUTUMN =
    [[100, 192, -20], [140, 172, 30], [168, 150, -40], [210, 150, 30]]
      .map(([x, y, r], i) => leaf(x, y - 6, r, i % 2 ? 'var(--burnt-orange)' : 'var(--vermilion)'))
      .join('') +
    [[112, 226, 60], [170, 214, -30], [204, 232, 20], [84, 120, 40]].map(([x, y, r], i) => leaf(x, y, r, i % 2 ? 'var(--vermilion)' : 'var(--burnt-orange)')).join('');
  const snow = [[80, 70], [120, 96], [96, 130], [150, 74], [176, 118], [214, 128], [228, 190], [70, 176], [140, 220], [190, 224], [110, 160], [232, 80], [160, 200], [84, 226]];
  const WINTER =
    `<path d="M50 207 C96 193 128 171 168 161 C190 155 214 151 240 143" style="fill:none;stroke:var(--mint-light)" stroke-width="5" stroke-linecap="round"/>` +
    snow.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 2.5 : 3.5}" style="fill:var(--mint-light)"/>`).join('');

  // The room is a little 3D model the camera moves around (see .s4-world in styles.css).
  // Units are the stage's 600 x 500 grid; depth runs from the wall (0) to the desk's front edge (372).
  //   layer   a flat 600 x 500 drawing standing at a depth z (a share of the desk's depth).
  //           Give it a turning point ox (in %) and it turns to face the camera as it
  //           moves: right for round things (Lumi, the pot, the mug), which look the same from every side.
  //   block   a solid box with lit and shaded faces (the desk, its legs, the books).
  //           x, y: its top-left corner; z: the middle of its depth; w, h, d: its size; ry: a turn.
  //           c: the top's colour; cf, cl, cr: front, left and right faces (default: c, shaded).
  //   decal   something lying flat on the desk top: a shadow, her light pool, from depth z to z + d.
  const layer = (z, inner, ox) =>
    ox == null
      ? `<div class="s4-layer" style="--z:${z}">${inner}</div>`
      : `<div class="s4-layer s4-layer--face" style="--z:${z};--ox:${ox}%">${inner}</div>`;
  const block = ({ x, y, z, w, h, d, ry = 0, c, cf, cl, cr, cls = '' }) =>
    `<div class="s4-block ${cls}" style="--x:${x};--y:${y};--z:${z};--w:${w};--h:${h};--d:${d};--ry:${ry}deg;--c:${c}` +
    (cf ? `;--cf:${cf}` : '') + (cl ? `;--cl:${cl}` : '') + (cr ? `;--cr:${cr}` : '') + `">` +
    ['front', 'back', 'left', 'right', 'top'].map((f) => `<i class="s4-face s4-face--${f}"></i>`).join('') +
    `</div>`;
  const decal = (cls, x, z, w, d) => `<div class="s4-decal ${cls}" style="--x:${x};--z:${z};--w:${w};--d:${d}"></div>`;
  const art = (inner) => `<svg viewBox="0 0 600 500" aria-hidden="true">${inner}</svg>`;

  const WALL = art(`
      <defs>
        <radialGradient id="lumi-s4-pool" cx="50%" cy="50%" r="50%">
          <stop offset="0" style="stop-color:var(--glow)" stop-opacity=".5"/>
          <stop offset=".55" style="stop-color:var(--vermilion)" stop-opacity=".14"/>
          <stop offset="1" style="stop-color:var(--vermilion)" stop-opacity="0"/>
        </radialGradient>
        <clipPath id="lumi-s4-glass"><rect x="62" y="52" width="176" height="186" rx="12"/></clipPath>
      </defs>

      <!-- her light on the wall -->
      <ellipse cx="330" cy="260" rx="310" ry="240" fill="url(#lumi-s4-pool)"/>

      <!-- the window, with the season outside -->
      <g class="s4-window">
        <rect x="50" y="40" width="200" height="210" rx="20" filter="url(#lumi-tl-clay)" style="fill:${FRAME}"/>
        <g clip-path="url(#lumi-s4-glass)">
          <rect x="62" y="52" width="176" height="186" style="fill:var(--night-sky)"/>
          <circle cx="200" cy="92" r="17" style="fill:var(--mint-light)"/>
          <path d="M40 216 C96 200 128 178 168 168 C190 162 214 158 250 148" style="fill:none;stroke:${BARK}" stroke-width="9" stroke-linecap="round"/>
          <path d="M128 182 C134 166 150 156 158 136" style="fill:none;stroke:${BARK}" stroke-width="5" stroke-linecap="round"/>
          <g class="s4-season s4-season--spring">${SPRING}</g>
          <g class="s4-season s4-season--summer">${SUMMER}</g>
          <g class="s4-season s4-season--autumn">${AUTUMN}</g>
          <g class="s4-season s4-season--winter">${WINTER}</g>
        </g>
        <path d="M150 52 L150 238 M62 145 L238 145" style="fill:none;stroke:${FRAME}" stroke-width="8"/>
        <rect x="38" y="244" width="224" height="14" rx="6" style="fill:${FRAME}"/>
      </g>

      <!-- moment 2: a birthday garland -->
      <g class="s4-m s4-m2">
        <path d="M262 34 Q430 96 598 30" style="fill:none;stroke:var(--mint-light)" stroke-width="2"/>
        ${[[290, 46], [330, 60], [370, 70], [410, 74], [450, 72], [490, 64], [530, 54], [570, 42]]
          .map(([x, y], i) => `<path d="M${x - 13} ${y} L${x + 13} ${y} L${x} ${y + 26} Z" style="fill:${['var(--vermilion)', 'var(--lime)', 'var(--cyan)', 'var(--lavender)'][i % 4]}"/>`)
          .join('')}
      </g>`);

  const PLANT = art(`
      <g class="s4-plant" filter="url(#lumi-tl-soft)">
        <path style="fill:var(--lime)" d="M530 342 C486 330 478 282 500 262 C520 290 528 314 530 342 Z"/>
        <path style="fill:${mix('var(--lime)', 'black', 28)}" d="M530 342 C540 300 574 270 590 280 C588 312 562 336 530 342 Z"/>
        <path style="fill:var(--lime)" d="M530 342 C522 300 530 254 552 236 C562 272 548 312 530 342 Z"/>
        <path style="fill:var(--burnt-orange)" d="M496 340 L564 340 L556 400 L504 400 Z"/>
        <rect x="490" y="334" width="80" height="14" rx="6" style="fill:${mix('var(--burnt-orange)', 'white', 18)}"/>
      </g>`);

  // moment 1: study nights
  const STUDY = art(`
      <g class="s4-m s4-m1" filter="url(#lumi-tl-soft)">
        <path style="fill:var(--mint-light)" d="M388 392 L470 390 L474 400 L384 400 Z"/>
        <path d="M398 394 L456 393" style="stroke:var(--lavender)" stroke-width="2"/>
        <rect x="424" y="362" width="32" height="36" rx="7" style="fill:var(--cyan)"/>
        <path d="M456 370 C470 370 470 390 456 390" style="fill:none;stroke:var(--cyan)" stroke-width="6"/>
        <path d="M432 354 C428 346 438 342 434 334 M446 354 C442 346 452 342 448 334" style="fill:none;stroke:var(--mint-light)" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
      </g>`);

  // moment 2: a birthday cake
  const CAKE = art(`
      <g class="s4-m s4-m2" filter="url(#lumi-tl-soft)">
        <ellipse cx="440" cy="314" rx="12" ry="16" style="fill:var(--glow)" opacity=".55"/>
        <path style="fill:var(--glow)" d="M440 304 C447 314 445 324 440 326 C435 324 433 314 440 304 Z"/>
        <rect x="436" y="326" width="8" height="26" rx="3" style="fill:var(--lime)"/>
        <rect x="404" y="350" width="72" height="50" rx="10" style="fill:var(--lavender)"/>
        <path style="fill:var(--mint-light)" d="M404 360 C404 350 410 350 420 350 L462 350 C472 350 476 352 476 360 C470 368 466 360 460 366 C452 374 448 360 440 366 C432 372 428 360 420 366 C414 370 408 364 404 360 Z"/>
      </g>`);

  // the desk: a thick top and four legs
  const WOOD = 'var(--burnt-orange)';
  const LEG = mix('var(--burnt-orange)', 'black', 45);
  const DESK =
    block({ x: 8, y: 400, z: 188, w: 584, h: 24, d: 372, c: mix(WOOD, 'black', 22), cf: mix(WOOD, 'black', 6) }) +
    [[40, 352], [536, 352], [40, 26], [536, 26]].map(([x, z]) => block({ x, y: 424, z, w: 24, h: 100, d: 22, c: LEG })).join('');

  // books beside her: cover on top and spine at the front, pages on the other sides
  const PAGES = mix('var(--mint-light)', 'white', 40);
  const BOOKS = [
    { x: 150, y: 378, w: 112, h: 22, z: 48, d: 66, ry: 0, c: 'var(--cyan)' },
    { x: 160, y: 358, w: 96, h: 20, z: 50, d: 60, ry: -7, c: 'var(--lavender)' },
    { x: 154, y: 340, w: 104, h: 18, z: 47, d: 62, ry: 5, c: 'var(--deep-red)' },
  ]
    .map((b) => block({ ...b, cl: PAGES, cr: PAGES }))
    .join('');

  // Lumi's base: a solid slab (her flat drawn base is hidden in this scene), lit from her shade above
  const LUMI_BASE = block({
    x: 276, y: 381, z: 45, w: 109, h: 19, d: 64,
    c: mix('var(--lumi-base)', 'var(--glow)', 30), cf: 'var(--lumi-base)', cls: 's4-lumi-base',
  });

  // what lies flat on the desk: her light, and a soft shadow under each thing
  const ON_DESK =
    decal('s4-decal--pool', 110, 2, 440, 260) +
    decal('s4-decal--shade', 266, 22, 128, 50) +
    decal('s4-decal--shade', 136, 10, 140, 80) +
    decal('s4-decal--shade s4-decal--plant', 488, 18, 88, 42) +
    decal('s4-decal--shade s4-m s4-m1', 380, 50, 96, 34) +
    decal('s4-decal--shade s4-m s4-m2', 396, 46, 88, 44);

  // Lumi, the pot, the mug and the cake turn to face the camera (ox: where each one stands, in % across)
  const ROOM = `
    <div class="s4-world">
      ${layer(0, WALL)}
      ${DESK}
      ${ON_DESK}
      ${BOOKS}
      ${LUMI_BASE}
      ${layer(0.12, '<div class="s4-home-lumi"></div>', 55)}
      ${layer(0.1, PLANT, 88.3)}
      ${layer(0.18, STUDY, 73.3)}
      ${layer(0.18, CAKE, 73.3)}
    </div>`;

  // The night spreads along an arc: it starts at the window, sweeps over the
  // top and settles on Lumi (points on the 600 x 500 stage grid).
  const ARC = [[150, 145], [400, -80], [325, 255]];
  const bezier = (t, [a, b, c]) => [0, 1].map((k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k]);

  function start() {
    const scene = chapter.querySelector('.scene-4');
    if (!scene) return;
    const stage = scene.querySelector('.s4-stage');
    const momentList = scene.querySelector('.s4-moments');
    const moments = [...momentList.querySelectorAll('li')];

    // Layers, back to front: room, shop, Lumi at home, Lumi in the hand
    const shopLumi = TL.createLumi({ mood: 'flicker', decorative: true });
    const homeLumi = TL.createLumi({ mood: 'glow', decorative: true });
    const obj = (name, style) => {
      const el = TL.createObject(name, { decorative: true, className: 's4-obj' });
      el.setAttribute('style', style);
      return el.outerHTML;
    };
    const tag = TL.createObject('tag', { decorative: true, className: 's4-tag' });

    stage.innerHTML = `
      <div class="s4-room">${ROOM}</div>
      <div class="s4-shop">${SHOP}
        ${obj('jug', 'left:3%;bottom:19.6%;width:22%')}
        ${obj('books', 'left:73%;bottom:19.6%;width:22%')}
      </div>
      <div class="s4-carry"><div class="s4-lumi"></div>${HAND}</div>`;
    stage.querySelector('.s4-home-lumi').appendChild(homeLumi.el);
    const carried = stage.querySelector('.s4-lumi');
    carried.appendChild(shopLumi.el);
    carried.appendChild(tag);

    const sticky = scene.querySelector('.s4-sticky');

    let ticking = false;
    function update() {
      ticking = false;
      const reduced = chapter.dataset.motion === 'reduced';
      const rect = scene.getBoundingClientRect();
      const travel = scene.offsetHeight - window.innerHeight;
      // Reduced motion: no pinning; show the room with the first moment
      const p = reduced ? 0.6 : clamp(-rect.top / Math.max(travel, 1));

      const set = (name, v) => scene.style.setProperty(name, v);
      set('--reach', ease(seg(p, STEPS.reach)).toFixed(3));
      set('--quote', ease(seg(p, STEPS.quote)).toFixed(3));
      set('--lift', ease(seg(p, STEPS.lift)).toFixed(3));
      set('--turn', (Math.sin(seg(p, STEPS.turn) * Math.PI) * -24).toFixed(2) + 'deg');
      const dark = ease(seg(p, STEPS.dark));
      set('--dark', dark.toFixed(3));
      set('--cam', ease(seg(p, STEPS.cam)).toFixed(3));

      // the stage's size (the 3D depth scales with it), and where the night is spreading from
      const box = stage.getBoundingClientRect();
      const frame = sticky.getBoundingClientRect();
      stage.style.setProperty('--sw', box.width.toFixed(1) + 'px');
      const [ax, ay] = bezier(dark, ARC);
      sticky.style.setProperty('--gx', (box.left - frame.left + (ax / 600) * box.width).toFixed(1) + 'px');
      sticky.style.setProperty('--gy', (box.top - frame.top + (ay / 500) * box.height).toFixed(1) + 'px');
      set('--talk', ease(seg(p, STEPS.talk)).toFixed(3));

      const turns = Math.floor(seg(p, STEPS.seasons) * 8 - 1e-6);
      stage.dataset.season = SEASONS[Math.max(0, turns) % 4];
      // the room's colour follows the seasons, once they start turning
      sticky.dataset.sky = turns >= 0 ? SEASONS[turns % 4] : '';
      const moment = STEPS.moments.filter((m) => p >= m).length;
      stage.dataset.moment = moment;
      // the ticker (as in Scene 3): the list slides so the current moment sits in the middle row
      const at = Math.max(0, moment - 1);
      momentList.style.setProperty('--at', at);
      moments.forEach((li, i) => {
        li.classList.toggle('is-now', i + 1 === moment);
        li.dataset.far = Math.min(2, Math.abs(i - at));
      });

      // she flickers on the shelf, and lights up once someone picks her up
      const mood = p >= STEPS.reach[1] ? 'glow' : 'flicker';
      if (shopLumi.mood !== mood) shopLumi.setMood(mood);
    }

    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    new MutationObserver(request).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
    update();
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene5.js ===== */
/*
  Scene 5: Time to let go again
  The donor's side: four struggles (who to ask first, the trip, the form and
  the wait, the refusal), then the insight.

  Clicked through like Scene 3: the right half of the scene goes forward, the
  left half goes back (arrow keys work too), and the track slides one panel.
  Phones: text above the picture, and the window fits the panel's height.
  Reduced motion: same clicks, no sliding.

  Draws into each panel's .s5-stage, a 600 x 500 grid: layers are placed in
  % of it (x / 6, y / 5). Tweak ART (what each beat shows) and MOOD.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  const MOOD = { intro: 'dim', ask: 'dim', trip: 'dim', form: 'flicker', refusal: 'dim' };

  const place = (el, style, cls = 's5-layer') => {
    el.setAttribute('style', style);
    el.classList.add(...cls.split(' '));
    return el.outerHTML;
  };
  const obj = (name, style, extra = {}) => place(TL.createObject(name, Object.assign({ decorative: true }, extra)), style);
  const boxed = (name, style) => {
    const wrap = document.createElement('div');
    wrap.appendChild(TL.createLumi({ mood: MOOD[name], view: 'box', decorative: true }).el);
    return place(wrap, style, 's5-layer s5-lumi');
  };
  const say = (text, style, who = '') => `<p class="s5-layer s5-says ${who}" style="${style}">${text}</p>`;
  const sign = (text, style) => `<p class="s5-layer s5-sign" style="${style}">${text}</p>`;

  const ART = {
    intro: () => boxed('intro', 'left:28%;top:2%;width:44%'),
    ask: () =>
      obj('phone', 'left:0;top:4%;width:46%;transform:rotate(-6deg)') +
      say('Anyone want a lamp?', 'left:42%;top:8%', 's5-says--me') +
      say('Sorry, no space!', 'left:50%;top:26%') +
      say('Try Vinted?', 'left:56%;top:42%') +
      boxed('ask', 'left:56%;top:50%;width:34%'),
    trip: () =>
      sign('Closed on Sunday?', 'right:0;top:8%;transform:rotate(4deg)') +
      boxed('trip', 'left:15%;top:15%;width:34%') +
      obj('car', 'left:0;top:30%;width:66%'),
    form: () =>
      obj('form', 'left:30%;top:-16%;width:84%;transform:rotate(5deg)') +
      say("Don't they give it to people in need?", 'left:0;top:4%;max-width:42%') +
      say("Aren't they volunteers?", 'left:6%;top:28%;max-width:38%') +
      boxed('form', 'left:4%;top:46%;width:32%'),
    refusal: () =>
      obj('jacket', 'left:46%;top:2%;width:44%;transform:rotate(10deg)', { stained: true }) +
      '<span class="s5-layer s5-cross" style="left:54%;top:4%;width:30%" aria-hidden="true"></span>' +
      sign('Recycling centre &rarr;', 'right:0;top:70%;transform:rotate(-3deg)') +
      boxed('refusal', 'left:2%;top:30%;width:36%'),
  };

  function start() {
    const scene = chapter.querySelector('.scene-5');
    if (!scene) return;
    const viewport = scene.querySelector('.s5-viewport');
    const panels = [...scene.querySelectorAll('.s5-panel')];
    const prev = scene.querySelector('.s5-hit--prev');
    const next = scene.querySelector('.s5-hit--next');
    const status = scene.querySelector('[data-s5-status]');
    const phone = window.matchMedia('(max-width: 760px)');
    const reduced = () => chapter.dataset.motion === 'reduced';

    panels.forEach((panel) => {
      const stage = panel.querySelector('.s5-stage');
      const draw = ART[panel.dataset.s5Beat];
      if (stage && draw) stage.innerHTML = draw();
    });

    let current = 0;
    function fitHeight() {
      viewport.style.height = phone.matches ? panels[current].offsetHeight + 'px' : '';
    }

    function go(i, announce = true) {
      i = Math.max(0, Math.min(panels.length - 1, i));
      current = i;
      scene.style.setProperty('--pos', i);
      panels.forEach((panel, k) => {
        panel.inert = k !== i;
        panel.setAttribute('aria-hidden', String(k !== i));
      });
      prev.disabled = i === 0;
      next.disabled = i === panels.length - 1;
      fitHeight();
      if (!announce) return;
      const panel = panels[i];
      const step = panel.querySelector('.s5-step');
      const title = panel.querySelector('h2, h3, .s5-insight');
      status.textContent = [step && step.textContent, title && title.textContent].filter(Boolean).join(': ');
      // Phones: if the reader has scrolled down a long panel, show the next one from its top
      if (scene.getBoundingClientRect().top < 0) {
        scene.scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth', block: 'start' });
      }
    }

    prev.addEventListener('click', () => go(current - 1));
    next.addEventListener('click', () => go(current + 1));
    scene.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { go(current + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(current - 1); e.preventDefault(); }
    });
    window.addEventListener('resize', fitHeight);
    phone.addEventListener('change', fitHeight);
    if (document.fonts) document.fonts.ready.then(fitHeight);
    go(0, false);
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene6.js ===== */
/*
  Scene 6: It's not just one donor
  The story zooms out from Lumi's owner to every donor. The donor journey is
  one long, soft, grainy line that rises and falls with how donors feel,
  across 9 stages. Small donated objects (Lumi, a jacket, a chair, a box of
  books) ride along it in their boxes and dim at the low points; Lumi
  flickers there. Above the line, a card for the current stage: how donors
  feel (big), what they do, and the evidence from an interview. The words
  swap (out up, in from below, staggered); the card itself never moves.

  How it works
    Desktop: .s6-journey is taller than the screen and its content is sticky.
      Scrolling moves along the line (the track slides left), and so does
      dragging the line. The left and right arrow keys go stage by stage.
    Phones (≤760px): the line runs down the page. Whichever stage is in the
      middle of the screen is the current one; tap a stage to go to it.
    Reduced motion: no pinning. The whole line is shown, and every card is
      listed below it (.s6-list).

  To change the content, edit STAGES below. level is how donors feel,
  0 (hurt) to 100 (hopeful): it sets the line's height and colour, and the
  tint of the card's headline.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  // ---------- The content ----------
  // feeling: the card's headline · action: what donors do · evidence + source.
  // Quotation marks only on exact quotes. level (0 hurt → 100 hopeful) is still a
  // placeholder: check it against the narrative doc.
  const STAGES = [
    { stage: 'Decide to let go', feeling: 'Attached, unsure.', action: 'Choose what they no longer need.', evidence: "One item was the last Christmas gift from a donor's late mum.", source: 'AMMAR, TRICICLO', level: 60 },
    { stage: 'Ask family and friends', feeling: 'Hopeful.', action: 'Hand things down, post in the family chat.', evidence: '“With my family and friends we tend to share a lot.”', source: 'GALIENA, OROBIA-CLIMB', level: 92 },
    { stage: 'Try markets and Vinted', feeling: 'Tired.', action: 'Photograph, list, sell at a flea market.', evidence: 'Out-of-season things barely sell.', source: 'GALIENA, OROBIA-CLIMB', level: 70 },
    { stage: 'Pack and drive', feeling: 'Effortful.', action: 'Clean, box up, drive to Triciclo.', evidence: 'Cleaning 30 bags of clothes is a job in itself.', source: 'GALIENA, OROBIA-CLIMB', level: 52 },
    { stage: 'Arrive at the door', feeling: 'Uncertain.', action: 'Ring the bell, wait for someone.', evidence: 'Donors assume the staff are volunteers.', source: 'GALIENA, OROBIA-CLIMB', level: 46 },
    { stage: 'Fill in the form', feeling: 'Bureaucratic.', action: 'Name, address, list of items.', evidence: 'Every donation is registered at the door.', source: 'AMMAR, TRICICLO', level: 30 },
    { stage: 'Wait for the decision', feeling: 'Anxious.', action: 'Watch each item get checked.', evidence: "“We aren't robots.” Each worker decides what's acceptable.", source: 'AMMAR, TRICICLO', level: 24 },
    { stage: 'Refused', feeling: 'Hurt.', action: 'Hear “we can\'t take this.”', evidence: '“You won\'t take it? Why ask for my help then?”', source: 'AMMAR, TRICICLO', level: 4 },
    { stage: 'Redirected', feeling: 'Frustrated.', action: 'Take the rest to the recycling centre.', evidence: 'A redirect is a rejection with homework.', source: 'OUR SYNTHESIS', level: 8 },
  ];
  const LOW = 35; // below this, the objects dim and Lumi flickers

  // the objects riding the line, and how far (in stages) each one trails Lumi
  const RIDERS = [
    { kind: 'lumi', lag: 0 },
    { kind: 'jacket', lag: 0.38 },
    { kind: 'chair', lag: 0.76 },
    { kind: 'books', lag: 1.14 },
  ];

  const N = STAGES.length;
  const GAP = 300; // one stage, in the line's drawing units
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- The line's shape ----------
  // Horizontal (desktop): stages left to right, feeling up and down.
  // Vertical (phones): stages top to bottom, feeling left (low) to right (high);
  // the stage names sit in a column on the left.
  const LAYOUT = {
    across: { W: GAP * N, H: 520, at: (i, lv) => [GAP / 2 + GAP * i, 450 - lv * 3.7] },
    down: { W: 600, H: GAP * N, at: (i, lv) => [250 + lv * 3.1, GAP / 2 + GAP * i] },
  };

  // coral where donors feel good, periwinkle in the middle, grey-lilac at the low points
  const feel = (lv) =>
    lv >= 50
      ? mix('var(--vermilion)', 'var(--haze-deep)', Math.round((100 - lv) * 2))
      : mix('var(--haze-deep)', 'var(--dim)', Math.round((50 - lv) * 2));

  // a smooth curve through the stage points (Catmull-Rom)
  function curve(L) {
    const P = STAGES.map((s, i) => L.at(i, s.level));
    const p = (i) => P[clamp(i, 0, N - 1)];
    const point = (s) => {
      if (s <= 0) return L === LAYOUT.across ? [P[0][0] + s * GAP, P[0][1]] : [P[0][0], P[0][1] + s * GAP];
      if (s >= N - 1) return P[N - 1];
      const i = Math.floor(s);
      const u = s - i;
      const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
      return [0, 1].map(
        (k) =>
          0.5 *
          (2 * b[k] + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u * u * u)
      );
    };
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < N - 1; i++) {
      const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
      d += ` C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
    }
    return { P, point, d };
  }
  const levelAt = (s) => {
    const i = clamp(Math.floor(s), 0, N - 2);
    const u = clamp(s - i);
    return STAGES[i].level * (1 - u) + STAGES[i + 1].level * u;
  };

  // ---------- Drawing ----------
  const KRAFT = mix('var(--burnt-orange)', 'var(--mint-light)', 45);
  const BOX_FRONT = `
    <svg class="s6-rider-box" viewBox="0 0 200 110" aria-hidden="true" focusable="false">
      <g filter="url(#lumi-tl-clay)">
        <path style="fill:${mix(KRAFT, 'white', 20)}" d="M22 30 L0 6 L92 8 L100 30 Z M178 30 L200 8 L108 6 L100 30 Z"/>
        <path style="fill:${KRAFT}" d="M18 28 L182 28 L176 106 L24 108 Z"/>
      </g>
    </svg>`;

  function track(L, line) {
    const ends = L === LAYOUT.across ? ['x1', 'x2'] : ['y1', 'y2'];
    const k = L === LAYOUT.across ? 0 : 1;
    const stops = STAGES.map((s, i) => `<stop offset="${(i / (N - 1)).toFixed(3)}" style="stop-color:${feel(s.level)}"/>`).join('');
    const svg = `
      <svg class="s6-line" viewBox="0 0 ${L.W} ${L.H}" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="lumi-s6-feel" gradientUnits="userSpaceOnUse"
            ${ends[0]}="${line.P[0][k]}" ${ends[1]}="${line.P[N - 1][k]}">${stops}</linearGradient>
        </defs>
        <path class="s6-line-haze" d="${line.d}" stroke="url(#lumi-s6-feel)" filter="url(#lumi-tl-soft-strong)"/>
        <path class="s6-line-main" d="${line.d}" stroke="url(#lumi-s6-feel)" filter="url(#lumi-tl-clay)"/>
      </svg>`;
    const stages = STAGES.map((s, i) => {
      const [x, y] = line.P[i];
      return `
        <button class="s6-stage${s.level < LOW ? ' is-low' : ''}" type="button" data-i="${i}" tabindex="-1"
          style="--i:${i};--px:${((x / L.W) * 100).toFixed(2)}%;--py:${((y / L.H) * 100).toFixed(2)}%;--c:${feel(s.level)}">
          <span class="s6-dot" aria-hidden="true"></span>
          <span class="s6-label">${esc(s.stage)}</span>
        </button>`;
    }).join('');
    const riders = RIDERS.map(
      (r) => `
        <div class="s6-rider s6-rider--${r.kind}" style="width:${((96 / L.W) * 100).toFixed(2)}%">
          ${r.kind === 'lumi' ? '<div class="s6-rider-lumi"></div>' : `<div class="s6-rider-obj"></div>${BOX_FRONT}`}
        </div>`
    ).join('');
    return svg + stages + `<div class="s6-riders">${riders}</div>`;
  }

  // the card's words: the feeling (tinted like the line there, darkened to read on lilac),
  // what donors do, then the evidence. The stage name is under the dot, so not here.
  const words = (s) => `
    <h3 class="s6-feel" style="color:${mix(feel(s.level), 'var(--brown)', 48)}">${esc(s.feeling)}</h3>
    <p class="s6-act">${esc(s.action)}</p>
    <figure class="s6-ev">
      ${TL.infoTag(s.source === 'OUR SYNTHESIS' ? 'insight' : 'observation')}
      <blockquote>${esc(s.evidence)}</blockquote>
      <figcaption>${esc(s.source)}<a class="lumi-src" href="sources.html#${/GALIENA/.test(s.source) ? 'source-lumi-galiena' : /SYNTHESIS/.test(s.source) ? 'source-lumi-synthesis' : 'source-lumi-ammar'}">Source</a></figcaption>
    </figure>`;
  // the list shown with reduced motion has no moving dot, so each card names its stage
  const card = (s, i) => `<p class="s6-card-step">${i + 1} · ${esc(s.stage)}</p>${words(s)}`;
  const label = (i) => `Stage ${i + 1} of ${N}: ${STAGES[i].stage}`;

  // ---------- Behaviour ----------
  function start() {
    const scene = chapter.querySelector('.scene-6');
    if (!scene) return;
    const journey = scene.querySelector('.s6-journey');
    const panel = scene.querySelector('.s6-panel');
    const trackEl = scene.querySelector('.s6-track');
    const cardEl = scene.querySelector('.s6-card');

    // the static list (reduced motion), and a fresh copy of the line for it
    scene.querySelector('.s6-list').innerHTML = STAGES.map(
      (s, i) => `<li class="s6-card s6-card--static${s.level < LOW ? ' is-low' : ''}">${card(s, i)}</li>`
    ).join('');

    const phone = window.matchMedia('(max-width: 760px)');
    let L, line, riders, buttons, lumi;
    let t = 0; // where we are along the line, in stages (0 → N - 1)
    let current = -1;

    function build() {
      L = phone.matches ? LAYOUT.down : LAYOUT.across;
      line = curve(L);
      trackEl.innerHTML = track(L, line);
      trackEl.style.setProperty('--ar', `${L.W} / ${L.H}`);
      trackEl.style.setProperty('--n', N);
      scene.dataset.layout = phone.matches ? 'down' : 'across';
      buttons = [...trackEl.querySelectorAll('.s6-stage')];
      riders = [...trackEl.querySelectorAll('.s6-rider')];
      riders.forEach((el, n) => {
        const kind = RIDERS[n].kind;
        if (kind === 'lumi') {
          lumi = TL.createLumi({ view: 'box', mood: 'glow', decorative: true });
          el.querySelector('.s6-rider-lumi').appendChild(lumi.el);
        } else {
          el.querySelector('.s6-rider-obj').appendChild(TL.createObject(kind, { decorative: true }));
        }
      });
      current = -1;
    }

    const reduced = () => chapter.dataset.motion === 'reduced';

    // where on the page a given point on the line is (for scrolling to it)
    function scrollFor(s) {
      if (L === LAYOUT.across) {
        const top = journey.getBoundingClientRect().top + window.scrollY;
        const travel = journey.offsetHeight - window.innerHeight;
        return top + (s / (N - 1)) * travel;
      }
      const box = trackEl.getBoundingClientRect();
      const y = ((GAP / 2 + GAP * s) / L.H) * box.height;
      return box.top + window.scrollY + y - window.innerHeight * 0.45;
    }
    function goTo(i, instant) {
      i = clamp(i, 0, N - 1);
      if (reduced()) return;
      window.scrollTo({ top: scrollFor(i), behavior: instant ? 'instant' : 'smooth' });
    }

    // The card: all nine stages' words sit hidden in one cell (so the card is always as
    // tall as the longest and never resizes), with the current stage's words on top.
    cardEl.innerHTML =
      STAGES.map((s) => `<div class="s6-c s6-c--sizer" aria-hidden="true">${words(s)}</div>`).join('') +
      '<div class="s6-c s6-c--live"></div>';
    const live = cardEl.querySelector('.s6-c--live');
    let swap = null;
    function show(i) {
      if (i === current) return;
      const first = current < 0;
      current = i;
      cardEl.setAttribute('aria-label', label(i));
      buttons.forEach((b, n) => {
        b.classList.toggle('is-now', n === i);
        b.classList.toggle('is-past', n < i);
        b.tabIndex = n === i ? 0 : -1;
      });
      if (swap) swap.progress(1).kill();
      if (first || reduced() || !window.gsap) {
        live.innerHTML = words(STAGES[i]);
        return;
      }
      // old words up and out; new ones in from below: feeling → action → evidence
      swap = gsap
        .timeline()
        .to(live.children, { autoAlpha: 0, y: -8, duration: 0.14, ease: 'power1.in' })
        .call(() => (live.innerHTML = words(STAGES[i])))
        .add(() => {
          gsap.fromTo(live.children, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.2, stagger: 0.08, ease: 'power2.out' });
        });
    }

    let ticking = false;
    function update() {
      ticking = false;
      if (reduced()) {
        t = N - 1;
      } else if (L === LAYOUT.across) {
        const rect = journey.getBoundingClientRect();
        const travel = journey.offsetHeight - window.innerHeight;
        t = clamp(-rect.top / Math.max(travel, 1)) * (N - 1);
        // slide the track so the current point is in the middle of the panel
        const w = trackEl.offsetWidth;
        const x = (line.point(t)[0] / L.W) * w;
        trackEl.style.setProperty('--shift', (panel.clientWidth / 2 - x).toFixed(1) + 'px');
      } else {
        const box = trackEl.getBoundingClientRect();
        const y = ((window.innerHeight * 0.45 - box.top) / box.height) * L.H;
        t = clamp((y - GAP / 2) / GAP, 0, N - 1);
      }
      show(Math.round(t));

      // the objects ride along, trailing Lumi; they dim at the low points
      riders.forEach((el, n) => {
        const s = t - RIDERS[n].lag;
        const [x, y] = line.point(s);
        const [x2, y2] = line.point(s + 0.02);
        const lv = levelAt(s);
        const tilt = L === LAYOUT.across ? clamp((Math.atan2(y2 - y, x2 - x) * 180) / Math.PI, -22, 22) : 0;
        el.style.left = ((x / L.W) * 100).toFixed(2) + '%';
        el.style.top = ((y / L.H) * 100).toFixed(2) + '%';
        el.style.setProperty('--lv', (lv / 100).toFixed(3));
        el.style.setProperty('--tilt', tilt.toFixed(1) + 'deg');
      });
      const mood = levelAt(t) < LOW ? 'flicker' : 'glow';
      if (lumi && lumi.mood !== mood) lumi.setMood(mood);
    }
    const request = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    // the arrow keys, and tapping or clicking a stage
    panel.addEventListener('keydown', (e) => {
      const to = { ArrowRight: current + 1, ArrowDown: current + 1, ArrowLeft: current - 1, ArrowUp: current - 1, Home: 0, End: N - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const i = clamp(to, 0, N - 1);
      goTo(i);
      if (buttons[i]) buttons[i].focus({ preventScroll: true });
    });
    let dragged = false;
    trackEl.addEventListener('click', (e) => {
      const b = e.target.closest('.s6-stage');
      if (!b || dragged) return;
      goTo(+b.dataset.i);
    });

    // dragging along the line (desktop): moves the page to match
    let drag = null;
    panel.addEventListener('pointerdown', (e) => {
      if (L !== LAYOUT.across || reduced() || e.button !== 0) return;
      drag = { x: e.clientX, t, id: e.pointerId };
      dragged = false;
    });
    panel.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!dragged && Math.abs(dx) < 6) return;
      if (!dragged) {
        dragged = true;
        panel.setPointerCapture(e.pointerId);
        panel.classList.add('is-dragging');
      }
      const perStage = (trackEl.offsetWidth / L.W) * GAP;
      window.scrollTo({ top: scrollFor(clamp(drag.t - dx / perStage, 0, N - 1)), behavior: 'instant' });
    });
    const endDrag = () => {
      if (!drag) return;
      if (dragged) goTo(Math.round(t)); // settle on the nearest stage
      drag = null;
      panel.classList.remove('is-dragging');
      setTimeout(() => (dragged = false), 0);
    };
    panel.addEventListener('pointerup', endDrag);
    panel.addEventListener('pointercancel', endDrag);

    build();
    phone.addEventListener('change', () => {
      build();
      request();
    });
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    new MutationObserver(request).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
    update();
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/goal.js ===== */
/*
  Our goal: five parts in three groups (What / How / Why), revealed in turn.

  The section grows (CSS .goal.is-scrubbed) and its stage sticks while this timeline is
  scrubbed by scroll, the same way the page's opening questions are:
    - part 1 is there when the section arrives; its keyword gets the butter marker
    - pause, then each next part rises line by line from behind a mask, earlier parts dim
      to 45%, and the new part's keyword gets its marker just after
    - a pause between groups (after part 1 and after part 3)
    - at the end every part returns to full strength and the goal reads as one statement
  Lines are measured from the layout, so the timeline is rebuilt when the width changes.
  Reduced motion: no pin or scrub; all five parts show at once with their markers.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  function start() {
    const sec = chapter.querySelector('.goal');
    if (!sec || !sec.querySelector('.goal-part')) return;
    const parts = [...sec.querySelectorAll('.goal-part')];
    const labels = [...sec.querySelectorAll('.goal-label')];
    const kws = parts.map((p) => p.querySelector('.goal-kw'));
    const reduced = () => chapter.dataset.motion === 'reduced';

    parts.forEach((p) => p.classList.add('ta-lines'));
    const words = parts.map((p) => TL.text.split(p));

    // a part's words, grouped into the lines they sit on
    function linesOf(ws) {
      const rows = [];
      let top = null;
      ws.forEach((w) => {
        const t = w.parentElement.offsetTop;
        if (top === null || Math.abs(t - top) > 4) {
          rows.push([]);
          top = t;
        }
        rows[rows.length - 1].push(w);
      });
      return rows;
    }

    let tl = null;
    function setup() {
      if (tl) {
        tl.scrollTrigger && tl.scrollTrigger.kill();
        tl.kill();
        tl = null;
        gsap.set([...parts, ...labels, ...words.flat()], { clearProps: 'opacity,visibility,transform' });
        kws.forEach((k) => k.style.removeProperty('--kw'));
      }
      const still = reduced() || !window.gsap || !window.ScrollTrigger;
      sec.classList.toggle('is-scrubbed', !still);
      if (still) return;
      gsap.registerPlugin(ScrollTrigger);

      tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
      });

      // the marker sweeps across a keyword
      const mark = (i, at) => tl.fromTo(kws[i], { '--kw': 0 }, { '--kw': 1, duration: 0.4 }, at);
      // part i rises line by line from `at`; returns when its marker is done
      function reveal(i, at) {
        const rows = linesOf(words[i]);
        rows.forEach((row, j) => tl.fromTo(row, { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: 'power3.out' }, at + j * 0.3));
        if (i > 0) tl.to(parts.slice(0, i), { opacity: 0.45, duration: 0.4 }, at);
        const end = at + (rows.length - 1) * 0.3 + 0.5;
        mark(i, end + 0.05);
        return end + 0.45;
      }
      const label = (k, at) => tl.fromTo(labels[k], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, at);

      // What
      mark(0, 0.3);
      // pause, then How
      let t = 2;
      label(1, t);
      t = reveal(1, t) + 0.15;
      t = reveal(2, t);
      // pause, then Why
      t += 1.1;
      label(2, t);
      t = reveal(3, t) + 0.15;
      t = reveal(4, t);
      // the whole goal, together, for a moment before the section moves on
      tl.to(parts, { opacity: 1, duration: 0.5 }, t + 0.4);
      tl.to({}, { duration: 1.2 });
    }

    setup();
    let lastW = window.innerWidth;
    let timer = 0;
    window.addEventListener('resize', () => {
      if (window.innerWidth === lastW) return; // a phone's toolbar showing or hiding is not a new layout
      lastW = window.innerWidth;
      clearTimeout(timer);
      timer = setTimeout(() => { setup(); ScrollTrigger.refresh(); }, 200);
    });
    if (document.fonts) document.fonts.ready.then(() => { setup(); window.ScrollTrigger && ScrollTrigger.refresh(); });
    new MutationObserver(setup).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/process.js ===== */
/*
  From concept to Handover: four steps after the goal, from the first wireframe to the
  final app.

  Each <div class="process-shot" data-device="phone|tablet" data-file="process/…png">
  becomes a device frame (Scene 7's .s7d) around the export in public/screens/. Until a
  file is exported, a placeholder shows its file name instead.

  Motion, scrubbed by scroll over the row (not pinned):
    - the line between the step numbers draws from step 1 to step 4
    - the steps fade in one after another (a block fade, like data-anim="fade")
    - the screens go from rough to finished: step 1 grey and soft, step 4 crisp (CSS)
  Reduced motion: everything shows at once, no blur.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const DIR = 'lumi/screens/';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // a device frame around one export, with the placeholder under it
  function build(slot) {
    const kind = slot.dataset.device || 'phone';
    const file = slot.dataset.file;
    const alt = slot.dataset.alt || '';
    slot.innerHTML = `<div class="s7d s7d--${kind}"><div class="s7d-screen">
        <div class="process-ph" aria-hidden="true"><span class="process-ph-label">Image to add</span><span class="process-ph-file">${esc(file)}</span></div>
        <img src="${DIR}${file}" alt="${esc(alt)}" loading="lazy" decoding="async">
      </div></div>`;
    const img = slot.querySelector('img');
    const ph = slot.querySelector('.process-ph');
    const missing = () => {
      img.hidden = true;
      ph.removeAttribute('aria-hidden');
      ph.setAttribute('role', 'img');
      ph.setAttribute('aria-label', `${alt} (image not added yet: ${file})`);
    };
    if (img.complete && !img.naturalWidth) missing();
    img.addEventListener('error', missing);
  }

  function start() {
    const sec = chapter.querySelector('.process');
    if (!sec) return;
    sec.querySelectorAll('.process-shot').forEach(build);

    const row = sec.querySelector('.process-row');
    const line = sec.querySelector('.process-line');
    const nums = [...sec.querySelectorAll('.process-n')];
    const steps = [...sec.querySelectorAll('.process-step')];
    const reduced = () => chapter.dataset.motion === 'reduced';

    // the line runs from the centre of the first number to the centre of the last:
    // across on a wide screen, down on a narrow one
    function measure() {
      // from layout offsets up to the row, so the steps' fade-in shift doesn't move the line
      const c = (el) => {
        let x = el.offsetWidth / 2;
        let y = el.offsetHeight / 2;
        for (let e = el; e && e !== row; e = e.offsetParent) {
          x += e.offsetLeft;
          y += e.offsetTop;
        }
        return [x, y];
      };
      const [x1, y1] = c(nums[0]);
      const [x2, y2] = c(nums[nums.length - 1]);
      const across = Math.abs(y2 - y1) < Math.abs(x2 - x1);
      line.dataset.dir = across ? 'across' : 'down';
      Object.assign(line.style, across
        ? { left: x1 + 'px', top: y1 + 'px', width: x2 - x1 + 'px', height: '' }
        : { left: x1 + 'px', top: y1 + 'px', height: y2 - y1 + 'px', width: '' });
    }
    measure();
    window.addEventListener('resize', measure);
    if (document.fonts) document.fonts.ready.then(measure);

    let tl = null;
    function setup() {
      if (tl) {
        tl.scrollTrigger && tl.scrollTrigger.kill();
        tl.kill();
        tl = null;
        gsap.set(steps, { clearProps: 'all' });
        line.style.removeProperty('--draw');
      }
      sec.classList.toggle('is-static', reduced());
      if (reduced() || !window.gsap || !window.ScrollTrigger) return;
      gsap.registerPlugin(ScrollTrigger);
      tl = gsap.timeline({
        scrollTrigger: { trigger: row, start: 'top 78%', end: 'bottom 62%', scrub: 0.6, onRefresh: measure },
      });
      tl.fromTo(line, { '--draw': 0 }, { '--draw': 1, duration: 3.1, ease: 'none' }, 0.2);
      steps.forEach((s, i) => TL.text.fade(s, tl, i * 0.95, { duration: 0.6, y: 24 }));
      tl.to({}, { duration: 0.3 }); // a beat at the end, with everything in place
    }
    setup();
    new MutationObserver(setup).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/interlude.js ===== */
/*
  Interlude: Where the two sides meet (between Scene 6 and Scene 7, not numbered)
  Zooms out from Lumi's story to the landscape of the problem, then brings in Handover.
  One pinned section, scrubbed by scroll, pausing at each readable moment
  (TL.screens.holdScrub), about four screens of scroll:
    1 Two circles   Triciclo (the back room) and Donors (the owner with a full box)
                    slide in and overlap; their words either side.
    2 The door      the overlap fills coral and Triciclo's door appears in it; "The only
                    place they meet", three chips, then the key line lights up word by word.
    3 The line      a line draws itself down from the overlap and the camera follows it to
                    the ideal scenario: the owner calmly packing Lumi's box, "donors →
                    intentional", the question and its three lines.
    4 Handover      a phone slides in: the logo in Lumi's glow, two small circles merging
                    into one; "Meet Handover". Then the rest fades, the background turns
                    Scene 7's lavender, and the phone grows into the place of Scene 7's
                    first phone, showing its first screen. Scene 7 sits right under this
                    section's last screen (.ix.is-live + .scene-7 in styles.css), so when the
                    pin ends the page switches in a single frame.
  Phones: one column (circles stacked); the camera stops at each block.
  Reduced motion: no pin; each beat's last state as still panels (no handover move).
  Text: data-anim in index.html, played here with TL.text (assets/js/text-anim.js).
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, p) => `color-mix(in srgb, ${a}, ${b} ${p}%)`;

  // ---------- Drawings (flat airbrush shapes; colours from tokens.css) ----------
  const SKIN = mix('var(--glow)', 'var(--burnt-orange)', 45);
  const HAIR = 'var(--brown)';
  const KRAFT = mix('var(--burnt-orange)', 'var(--mint-light)', 42);

  // Triciclo's back room: shelves of donated things, the sorting table in front
  const SHOP = `<svg viewBox="0 0 300 240" aria-hidden="true">
    <g filter="url(#lumi-tl-soft)">
      <rect x="36" y="14" width="10" height="170" rx="4" style="fill:${mix('var(--burnt-orange)', 'black', 30)}"/>
      <rect x="254" y="14" width="10" height="170" rx="4" style="fill:${mix('var(--burnt-orange)', 'black', 30)}"/>
      <rect x="30" y="66" width="240" height="9" rx="4" style="fill:var(--burnt-orange)"/>
      <rect x="30" y="124" width="240" height="9" rx="4" style="fill:var(--burnt-orange)"/>
      <path style="fill:var(--cyan)" d="M60 66 C56 50 62 40 70 38 L70 30 L80 30 L80 38 C88 40 94 50 90 66 Z"/>
      <rect x="102" y="34" width="12" height="32" rx="2" style="fill:var(--deep-red)"/>
      <rect x="116" y="40" width="10" height="26" rx="2" style="fill:var(--lavender)"/>
      <rect x="128" y="30" width="13" height="36" rx="2" style="fill:var(--lime)"/>
      <path style="fill:var(--haze-deep)" d="M168 66 L172 44 L200 44 L204 66 Z"/>
      <circle cx="232" cy="52" r="14" style="fill:var(--vermilion)"/>
      <rect x="56" y="92" width="44" height="32" rx="5" style="fill:var(--cyan-light)"/>
      <path style="fill:${mix('var(--lime)', 'black', 20)}" d="M124 124 C118 104 128 94 140 92 C152 94 162 104 156 124 Z"/>
      <rect x="182" y="98" width="62" height="26" rx="6" style="fill:var(--lavender)"/>
      <rect x="14" y="178" width="272" height="14" rx="5" style="fill:${mix('var(--burnt-orange)', 'var(--brown)', 25)}"/>
      <rect x="26" y="192" width="10" height="46" rx="3" style="fill:${mix('var(--burnt-orange)', 'black', 45)}"/>
      <rect x="264" y="192" width="10" height="46" rx="3" style="fill:${mix('var(--burnt-orange)', 'black', 45)}"/>
      <path style="fill:var(--cobalt)" d="M70 178 L78 150 L100 146 L122 150 L130 178 Z"/>
      <rect x="150" y="140" width="96" height="38" rx="4" style="fill:${KRAFT}"/>
      <path style="fill:var(--lime)" d="M228 136 L250 128 L256 146 L234 154 Z"/>
      <circle cx="236" cy="140" r="2.5" style="fill:var(--brown)"/>
    </g>
  </svg>`;

  // a person: legs, a body, a head with hair (no face). arms are drawn by each picture
  const body = (x, y, top) => `
      <rect x="${x - 22}" y="${y + 70}" width="18" height="70" rx="8" style="fill:${mix('var(--brown)', 'var(--cobalt)', 30)}"/>
      <rect x="${x + 4}" y="${y + 70}" width="18" height="70" rx="8" style="fill:${mix('var(--brown)', 'var(--cobalt)', 30)}"/>
      <path style="fill:${top}" d="M${x - 32} ${y + 84} C${x - 34} ${y + 30} ${x - 24} ${y + 4} ${x} ${y + 4} C${x + 24} ${y + 4} ${x + 34} ${y + 30} ${x + 32} ${y + 84} Z"/>
      <circle cx="${x}" cy="${y - 22}" r="22" style="fill:${SKIN}"/>
      <path style="fill:${HAIR}" d="M${x - 23} ${y - 24} C${x - 24} ${y - 50} ${x + 22} ${y - 54} ${x + 23} ${y - 26} C${x + 10} ${y - 36} ${x - 8} ${y - 36} ${x - 23} ${y - 24} Z"/>`;

  // the owner from Scene 5, holding a full box, unsure
  const DONOR = `<svg viewBox="0 0 300 240" aria-hidden="true">
    <g filter="url(#lumi-tl-soft)">
      ${body(150, 92, 'var(--cobalt)')}
      <rect x="96" y="118" width="108" height="66" rx="6" style="fill:${KRAFT}"/>
      <path style="fill:var(--vermilion)" d="M120 118 C120 100 128 92 140 92 C152 92 160 100 160 118 Z"/>
      <rect x="166" y="100" width="22" height="18" rx="3" style="fill:var(--lime)"/>
      <path style="fill:var(--cyan)" d="M104 118 L110 104 L120 106 L118 118 Z"/>
      <rect x="128" y="142" width="44" height="14" rx="4" style="fill:var(--mint-light)"/>
      <circle cx="98" cy="150" r="11" style="fill:${SKIN}"/>
      <circle cx="202" cy="150" r="11" style="fill:${SKIN}"/>
    </g>
    <text x="194" y="52" style="font:700 34px var(--font-hand);fill:var(--brown)">?</text>
    <text x="214" y="30" transform="rotate(14 214 30)" style="font:700 22px var(--font-hand);fill:var(--brown)" opacity=".6">?</text>
  </svg>`;

  // the ideal scenario: at home, the owner calmly packs Lumi's box (Lumi is a layer on top)
  const HOME = `<svg viewBox="0 0 400 300" aria-hidden="true">
    <defs>
      <radialGradient id="lumi-ix-home-light" cx="50%" cy="50%" r="50%">
        <stop offset="0" style="stop-color:var(--glow)" stop-opacity=".55"/>
        <stop offset=".6" style="stop-color:var(--glow)" stop-opacity=".12"/>
        <stop offset="1" style="stop-color:var(--glow)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="250" cy="150" rx="190" ry="150" fill="url(#lumi-ix-home-light)"/>
    <g filter="url(#lumi-tl-soft)">
      <rect x="40" y="30" width="90" height="100" rx="10" style="fill:${mix('var(--cyan-light)', 'var(--paper-warm)', 40)}"/>
      <path d="M85 30 V130 M40 80 H130" style="stroke:var(--paper-warm);stroke-width:6"/>
      <rect x="10" y="262" width="380" height="10" rx="5" style="fill:${mix('var(--burnt-orange)', 'var(--paper-warm)', 50)}"/>
      ${body(110, 132, 'var(--haze-deep)')}
      <path style="fill:var(--haze-deep)" d="M126 150 C160 160 190 176 214 196 L206 208 C180 192 152 180 122 174 Z"/>
      <circle cx="214" cy="202" r="11" style="fill:${SKIN}"/>
    </g>
  </svg>`;

  // the phone's screen in beat 4: the logo in Lumi's glow, two small circles that merge
  const APP = `<div class="ix-app" aria-hidden="true">
      <span class="ix-app-glow"></span>
      <img class="ix-app-logo" src="lumi/img/handover-logo.png" width="209" height="261" alt="">
      <p class="ix-app-word">Handover</p>
      <svg class="ix-app-venn" viewBox="0 0 100 50"><circle class="ix-app-c1" cx="36" cy="25" r="20"/><circle class="ix-app-c2" cx="64" cy="25" r="20"/></svg>
    </div>`;

  function start() {
    const ix = chapter.querySelector('.ix');
    if (!ix) return;
    const q = (sel) => ix.querySelector(sel);
    const qa = (sel) => [...ix.querySelectorAll(sel)];
    const reduced = () => chapter.dataset.motion === 'reduced';
    const phoneLayout = () => window.matchMedia('(max-width: 899px)').matches;

    // drawings
    q('.ix-art--shop').innerHTML = SHOP;
    q('.ix-art--donor').innerHTML = DONOR;
    q('.ix-art--home').innerHTML = HOME + '<div class="ix-home-lumi"></div>';
    q('.ix-home-lumi').appendChild(TL.createLumi({ mood: 'glow', view: 'box', decorative: true }).el);
    q('.ix-door').appendChild(TL.createObject('door', { decorative: true }));
    const phone = TL.screens.device(q('.ix-phone-in .s7-slot'));
    phone.el.querySelector('.s7d-screen').insertAdjacentHTML('beforeend', APP);

    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const pin = q('.ix-pin');
    const world = q('.ix-world');
    const text = TL.text;

    // ---------- the camera: where the world sits so a block is in view ----------
    // Desktop: the top screen (y 0) or the bottom one. Phones: the block, centred.
    const TOP_STOPS = ['venn', 'side-a', 'side-b', 'meet', 'key'];
    const offsetIn = (el) => el.getBoundingClientRect().top - world.getBoundingClientRect().top;
    function cam(name) {
      const el = q(`[data-stop="${name}"]`);
      if (!phoneLayout()) return TOP_STOPS.includes(name) ? 0 : -q('.ix-bottom').offsetTop;
      const H = pin.clientHeight;
      const y = -(offsetIn(el) + el.offsetHeight / 2 - H / 2);
      return Math.max(Math.min(y, 0), -(world.scrollHeight - H));
    }

    // ---------- where Scene 7's first phone sits (the handover target) ----------
    const G = { x: 0, y: 0, s: 1 };
    function measure() {
      const s7pin = chapter.querySelector('.scene-7 .s7-pin');
      const target = s7pin && s7pin.querySelector('.s7-beat--1 .s7d');
      const mover = q('.ix-phone-move');
      if (!target) return;
      const t = target.getBoundingClientRect();
      const tp = s7pin.getBoundingClientRect();
      const m = mover.getBoundingClientRect();
      const mp = pin.getBoundingClientRect();
      const camEnd = cam('phone');
      // measured with the camera at 0 and the mover untransformed (the timeline is at its start)
      G.s = t.width / m.width;
      G.x = t.left - tp.left - (m.left - mp.left);
      G.y = t.top - tp.top - (m.top - mp.top + camEnd);
    }

    // ---------- the timeline ----------
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
    const hold = (name, at) => tl.addLabel(name, at);
    const camTo = (name, at, duration = 0.9) => tl.to(world, { y: () => cam(name), duration, ease: 'power2.inOut' }, at);
    const ringsA = qa('.ix-ring--a');
    const ringsB = qa('.ix-ring--b');
    const [sideA, sideB] = [q('.ix-side--a'), q('.ix-side--b')];
    const meet = q('.ix-meet');
    const lens = qa('.ix-lens');
    const door = q('.ix-door');
    const drop = q('.ix-drop line');
    const app = q('.ix-app');

    hold('start', 0);
    text.lines(q('.ix-title'), tl, 0.1);

    // 1 · two circles slide in and overlap
    // (xPercent on the svg rings is a share of each ring's own width, so the ink and the pictures move together)
    tl.fromTo([q('.ix-circle--a'), ...ringsA], { xPercent: -70, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 1.0, ease: 'power3.out' }, 0.3)
      .fromTo([q('.ix-circle--b'), ...ringsB], { xPercent: 70, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 1.0, ease: 'power3.out' }, 0.3);
    camTo('side-a', 0.4);
    text.lines(q('.ix-side--a .ix-h'), tl, 1.1);
    text.fade(q('.ix-side--a p'), tl, 1.4);
    hold('a', 2.0);
    camTo('side-b', 2.1);
    text.lines(q('.ix-side--b .ix-h'), tl, 2.3);
    text.fade(q('.ix-side--b p'), tl, 2.6);
    hold('b', 3.2);

    // 2 · where they meet: the door
    camTo('venn', 3.3);
    tl.fromTo(lens, { opacity: 0 }, { opacity: 0.85, duration: 0.6, ease: 'none' }, 3.5)
      .fromTo(door, { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(2)' }, 3.8);
    hold('door', 4.4);
    camTo('meet', 4.5);
    text.lines(q('.ix-meet .ix-h'), tl, 4.7);
    text.fade(q('.ix-meet p'), tl, 5.0);
    tl.fromTo(qa('.ix-chips li'), { scale: 0.5, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(2.2)', stagger: 0.18 }, 5.4);
    hold('meet', 6.1);
    camTo('key', 6.2);
    tl.fromTo(q('.ix-key'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 6.3);
    text.key(q('.ix-key'), tl, 6.4, 1.4);
    hold('key', 8.0);

    // 3 · the line down to the ideal scenario; the camera follows it
    tl.fromTo(drop, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: 'power1.inOut' }, 8.1);
    camTo('ideal', 8.2, 1.3);
    tl.fromTo(q('.ix-ideal-label'), { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, 9.3)
      .fromTo(q('.ix-art--home'), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 9.5)
      .fromTo(q('.ix-intent-from'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 9.9)
      .fromTo(q('.ix-arrow path'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power1.inOut' }, 10.1)
      .fromTo(q('.ix-intent-to'), { autoAlpha: 0, '--hot': 0 }, { autoAlpha: 1, duration: 0.3 }, 10.5)
      .to(q('.ix-intent-to'), { '--hot': 1, duration: 0.5, ease: 'none' }, 10.8);
    hold('ideal', 11.3);
    camTo('ideal-copy', 11.4);
    text.lines(q('.ix-ideal-copy .ix-h'), tl, 11.5);
    tl.fromTo(qa('.ix-ideals li'), { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', stagger: 0.45 }, 12.1);
    hold('ideals', 13.4);

    // 4 · Handover: the phone slides in; the logo glows; the two circles merge
    camTo('phone', 13.5);
    tl.fromTo(q('.ix-phone-in'), { x: -60, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out' }, 13.6)
      .fromTo(q('.ix-app-glow'), { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 14.1)
      .fromTo([q('.ix-app-logo'), q('.ix-app-word')], { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', stagger: 0.1 }, 14.2)
      .fromTo(q('.ix-app-venn'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 14.6)
      .fromTo(q('.ix-app-c1'), { x: 0 }, { x: 14, duration: 1.0, ease: 'power2.inOut' }, 14.9)
      .fromTo(q('.ix-app-c2'), { x: 0 }, { x: -14, duration: 1.0, ease: 'power2.inOut' }, 14.9);
    text.lines(q('.ix-hello'), tl, 14.6);
    hold('phone', 16.1);

    // the handover: everything else fades, lavender comes up, the phone grows into Scene 7's
    const rest = qa('.ix-top, .ix-drop, .ix-ideal-label, .ix-ideal-figure, .ix-ideal-copy, .ix-hello');
    tl.to(rest, { autoAlpha: 0, duration: 0.5, ease: 'none' }, 16.3)
      .to(q('.ix-handbg'), { opacity: 1, duration: 0.6, ease: 'none' }, 16.4)
      .fromTo(q('.ix-phone-move'), { x: 0, y: 0, scale: 1 }, { x: () => G.x, y: () => G.y, scale: () => G.s, duration: 1.0, ease: 'power2.inOut', immediateRender: false }, 16.6)
      .to(app, { autoAlpha: 0, duration: 0.4, ease: 'none' }, 17.3);
    hold('handover', 17.9);
    tl.to({}, { duration: 0.3 }, 17.9);

    // ---------- scroll ----------
    let st = null;
    let edge = null;
    function setup() {
      if (st) st.kill(true);
      if (edge) edge.kill();
      st = edge = null;
      const still = reduced();
      ix.classList.toggle('is-static', still);
      ix.classList.toggle('is-live', !still);
      pin.classList.remove('is-gone');
      if (still) {
        // each beat's last state, as still panels: seek to just before the handover
        tl.seek('phone');
        gsap.set(world, { clearProps: 'transform' });
        return;
      }
      tl.progress(0);
      st = TL.screens.holdScrub({ trigger: pin, tl, unit: () => window.innerHeight * 0.17, measure });
      // past the end, Scene 7 (tucked under) takes over: hide this frame in the same instant
      edge = ScrollTrigger.create({
        start: () => st.start,
        end: () => st.end,
        onLeave: () => pin.classList.add('is-gone'),
        onEnterBack: () => pin.classList.remove('is-gone'),
      });
    }
    setup();
    new MutationObserver(() => {
      setup();
      ScrollTrigger.refresh();
    }).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene7.js ===== */
/*
  Scene 7: Meet Handover
  Picks up from the interlude (Where the two sides meet), whose phone lands
  exactly where this scene's first phone sits, and shows how the donation
  could go instead, with the Figma prototype's real screens. One pinned section,
  two beats, scrubbed by scroll (GSAP ScrollTrigger), pausing at each screen
  (TL.screens.holdScrub: a stretch of still scroll at every label, no snapping):
    1 Check       d1 → d2 → d3 (dusty) → d4 (cleaned) → d5 (ready); a side card
                  d6 → d7 (the cushion: a reason and where to take it); then d8
    2 Story       d9, the story typed in; the share box ticked; a shop tag flies
                  out to Lumi; then d10 → d11 (a time, ticket TC-1045)
                  Last line: the ticket, "See you there", and Lumi's first date.
  The drop-off itself is Scene 8.
  Reduced motion: no pin, no scrub; each beat is a still panel at its end.

  The screens and their overlay positions are in assets/js/screens.js.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const STORY = 'This lamp lit up my desk for years.';
  TL.story = STORY; // Scene 9 writes it on Lumi's tag

  function start() {
    const scene = chapter.querySelector('.scene-7');
    if (!scene || !window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const pin = scene.querySelector('.s7-pin');
    // beats by number (there's no beat 0 any more: the interlude before this scene opens it)
    const beats = [0, 1, 2].map((k) => scene.querySelector('.s7-beat--' + k));
    const chips = beats.map((b) => (b ? [...b.querySelectorAll('.s7-chip')] : []));
    const say = (k, key) => beats[k].querySelector(`[data-say="${key}"]`);
    const q = (sel) => scene.querySelector(sel);
    const reduced = () => chapter.dataset.motion === 'reduced';

    const { device, overlay } = TL.screens;
    // devices, in page order: beat 1's phone and its side card's, beat 2's phone
    const slots = [...scene.querySelectorAll('.s7-slot')].map(device);
    const [P1, P1side, P2] = slots;

    // Lumis (fresh ones: gradient ids never clash)
    const lumis = beats.map((b, k) => {
      const host = b && b.querySelector('.s7-lumi');
      if (!host) return null;
      const l = TL.createLumi({ mood: k ? 'glow' : 'dim', chain: 'droop', decorative: true });
      host.appendChild(l.el);
      return l;
    });

    // overlays
    const field = overlay(P2, 'd9field', 's7-type');
    field.innerHTML = '<span class="s7-type-text"></span><span class="s7-caret"></span>';
    const typed = field.firstElementChild;
    const tick = overlay(P2, 'd9check', 's7-ring');
    const tag = q('.s7-tag');
    const side = q('.s7-side');
    const spot1 = beats[1].querySelector('.s7-lumi-spot');
    const ticketLine = q('.s7-ticket-line');

    // ---------- Geometry (measured on refresh) ----------
    const G = { tagX: 0, tagY: 0 };
    const T = { n: 0 }; // how much of the story is typed
    function measure() {
      // the tag flies from the story field on the phone to where it lands, near Lumi
      const f = field.getBoundingClientRect();
      const t = tag.getBoundingClientRect();
      G.tagX = f.left + f.width / 2 - (t.left + t.width / 2 - gsap.getProperty(tag, 'x'));
      G.tagY = f.top + f.height / 2 - (t.top + t.height / 2 - gsap.getProperty(tag, 'y'));
    }

    // ---------- The timeline ----------
    // every screen but each device's first starts hidden
    slots.forEach((dev) => Object.values(dev.shots).forEach((s, k) => gsap.set(s, { autoAlpha: k ? 0 : 1 })));
    gsap.set([field, tick, tag, side, ticketLine, ...chips.flat()], { autoAlpha: 0 });
    gsap.set(scene.querySelectorAll('.s7-say, .s7-caption, .s7-puff, .s7-sparkle'), { autoAlpha: 0 });

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onUpdate: react });
    const beatIn = (k, at) => tl.fromTo(beats[k], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'none' }, at);
    const beatOut = (k, at) => tl.to(beats[k], { autoAlpha: 0, duration: 0.5, ease: 'none' }, at);
    // a new screen slides up 24px and fades in (0.4s, power2.out); the old one goes after
    const swap = (dev, from, to, at) =>
      tl.fromTo(dev.shots[to], { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, at).set(dev.shots[from], { autoAlpha: 0 }, at + 0.4);
    const chipsIn = (list, at) =>
      tl.fromTo(list, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, stagger: 0.1, ease: 'back.out(2.2)' }, at);
    const sayIn = (el, at) => tl.fromTo(el, { scale: 0.7, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.8)' }, at);
    const sayOut = (el, at) => tl.to(el, { autoAlpha: 0, duration: 0.2 }, at);
    const hold = (name, at) => tl.addLabel(name, at);

    // Beat 1 · Check before you go. The scene opens on it: the interlude before hands over
    // its phone exactly where this one sits, so only the words and Lumi fade in.
    let t = 0;
    hold('start', 0);
    tl.fromTo([q('.s7-beat--1 .s7-copy'), spot1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', stagger: 0.1 }, 0.1);
    hold('d1', t + 0.9);
    swap(P1, 'd1', 'd2', (t += 1.0));
    hold('d2', t + 0.5);
    swap(P1, 'd2', 'd3', (t += 1.0));
    const T_DUSTY = t;
    sayIn(say(1, 'dusty'), t + 0.3);
    hold('d3', t + 0.7);
    swap(P1, 'd3', 'd4', (t += 1.0));
    const T_CLEAN = t;
    sayOut(say(1, 'dusty'), t);
    const puff = q('.s7-beat--1 .s7-puff');
    const sparkle = q('.s7-beat--1 .s7-sparkle');
    tl.fromTo(puff, { scale: 0.4, autoAlpha: 0 }, { scale: 1.4, autoAlpha: 0.9, duration: 0.35, ease: 'power2.out' }, t)
      .to(puff, { autoAlpha: 0, scale: 1.8, duration: 0.3 }, t + 0.35)
      .fromTo(sparkle, { scale: 0, rotation: -40, autoAlpha: 0 }, { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.4, ease: 'back.out(3)' }, t + 0.4)
      .to(sparkle, { autoAlpha: 0, duration: 0.3 }, t + 1.0);
    hold('d4', t + 0.6);
    swap(P1, 'd4', 'd5', (t += 1.0));
    const T_READY = t;
    sayIn(say(1, 'want'), t + 0.3);
    chipsIn(chips[1].slice(0, 1), t + 0.5);
    hold('d5', t + 0.9);
    // the side card: and if it can't be accepted?
    tl.fromTo(side, { y: 40, rotation: -1, autoAlpha: 0 }, { y: 0, rotation: -5, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.6)' }, (t += 1.1));
    hold('d6', t + 0.6);
    swap(P1side, 'd6', 'd7', (t += 1.0));
    chipsIn(chips[1].slice(1), t + 0.5);
    hold('d7', t + 0.9);
    // then the box: one box, different outcomes
    t += 1.1;
    tl.to(side, { autoAlpha: 0, y: 30, duration: 0.4 }, t);
    sayOut(say(1, 'want'), t);
    swap(P1, 'd5', 'd8', t);
    tl.fromTo(q('.s7-beat--1 .s7-caption'), { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, t + 0.3);
    hold('d8', t + 0.8);
    beatOut(1, (t += 1.2));

    // Beat 2 · Tell its story
    beatIn(2, (t += 0.2));
    tl.fromTo(field, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, t + 0.4).fromTo(
      T,
      { n: 0 },
      { n: STORY.length, duration: 1.4, ease: 'none', onUpdate: () => (typed.textContent = STORY.slice(0, Math.round(T.n))) },
      t + 0.5
    );
    hold('typed', t + 2.0);
    t += 2.2;
    tl.fromTo(tick, { scale: 1.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(2)' }, t);
    // the shop tag flies out of the phone and lands near Lumi
    tl.fromTo(
      tag,
      { x: () => G.tagX, y: () => G.tagY, scale: 0.3, rotation: -24, autoAlpha: 0 },
      { x: 0, y: 0, scale: 1, rotation: -7, autoAlpha: 1, duration: 1.0, ease: 'power2.inOut', immediateRender: false },
      t + 0.4
    );
    const T_TAG = t + 1.4;
    sayIn(say(2, 'mattered'), T_TAG);
    hold('tag', t + 1.9);
    // a quick strip: book a time, get the ticket
    t += 2.1;
    tl.to([field, tick], { autoAlpha: 0, duration: 0.2 }, t);
    swap(P2, 'd9', 'd10', t);
    hold('d10', t + 0.6);
    swap(P2, 'd10', 'd11', (t += 0.9));
    chipsIn(chips[2], t + 0.4);
    // the last line: a ticket, a time, and Lumi's first date
    sayOut(say(2, 'mattered'), t + 0.2);
    tl.fromTo(ticketLine, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, t + 0.6);
    sayIn(say(2, 'date'), t + 0.9);
    hold('d11', t + 1.4);
    tl.to({}, { duration: 0.6 }, t + 1.4);

    // Lumi reacts live (from the timeline's position, so it works both ways)
    const moods = [];
    function mood(k, m) {
      if (!lumis[k] || moods[k] === m) return;
      moods[k] = m;
      lumis[k].setMood(m);
      lumis[k].setChain(m === 'happy' ? 'swing' : 'droop');
    }
    function react() {
      const now = tl.time();
      mood(1, now < T_DUSTY ? 'glow' : now < T_CLEAN ? 'dim' : now < T_READY ? 'flicker' : 'happy');
      spot1.classList.toggle('is-dusty', now >= T_DUSTY && now < T_CLEAN);
      mood(2, now < T_TAG ? 'glow' : 'happy');
    }

    // ---------- Scroll ----------
    let st = null;
    function setup() {
      if (st) st.kill(true);
      st = null;
      const still = reduced();
      scene.classList.toggle('is-static', still);
      if (still) {
        // still panels: each beat at its end
        tl.progress(1);
        typed.textContent = STORY;
        requestAnimationFrame(measure);
        return;
      }
      tl.progress(0);
      st = TL.screens.holdScrub({ trigger: pin, tl, measure: measure });
    }
    measure();
    setup();
    new MutationObserver(() => {
      setup();
      ScrollTrigger.refresh();
    }).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene8.js ===== */
/*
  Scene 8: Drop-off day
  The ticket from Scene 7, used: a short car ride, then the drop-off desk on an
  iPad, then weeks later. One pinned section, scrubbed by scroll (GSAP
  ScrollTrigger) and pausing at each readable moment (TL.screens.holdScrub:
  a stretch of still scroll at every label; nothing moves the page by itself). Shares of the scroll:
    the car ride ~40%   1 Into the car: Lumi's box hops by itself onto the passenger
                          seat; the seatbelt clicks. The cushion stays at home by
                          the door, sorted already: "→ council collection point".
                        2 The drive: parallax (Città Alta, hills, plane trees, the
                          road); Lumi bounces on small bumps; the ticket in the
                          dashboard holder says 10:00.
                        3 Arrival: Triciclo's door (Scene 3's), a sign "Expected",
                          opens on a warm light.
    the desk ~45%       4 The iPad on the counter: w1 (zoom on the appointments)
                          → w2 (the donor's phone, a dotted line from its QR code
                          to the scan box) → w3 (ring and pulse on Accept) → a side
                          card: w4 for walk-ins → w5 (the story card glows) → w7
    weeks later ~15%    5 A notification, d12, d13; Lumi glowing on her new desk.
  Mobile: the iPad fills the width, captions under it; a shorter ride, two layers.
  Reduced motion: the ride as three still frames (car, road, door), the desk as
  a list of screens with their captions, and the last panel.

  The screens and overlay positions (HOT, in % of each image) are in
  assets/js/screens.js. Captions and chips: STEPS below.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, p) => `color-mix(in srgb, ${a}, ${b} ${p}%)`;

  // ---------- The desk's screens, in order ----------
  const STEPS = [
    { id: 'w1', cap: 'The desk already knows who’s coming today.', chip: 'Arrive at the door' },
    { id: 'w2', cap: 'One scan opens everything the donor sent.' },
    { id: 'w3', cap: 'Staff still check every item, one decision at a time.', chip: 'Wait for the decision' },
    { id: 'w5', cap: 'The form is already filled in. And the story arrives too.', chip: 'Fill in the form' },
    { id: 'w7', cap: 'Done in minutes. Receipt and points go straight to the donor.' },
  ];
  const STILLS = [
    ['is-car', 'Into the car', 'Seatbelt on. They’re expecting us at ten.'],
    ['is-road', 'The drive', 'No guessing. No wasted trip.'],
    ['is-door', 'Arrival', 'Last time I didn’t know what was behind this door. This time, they know me.'],
  ];
  const DRIVE = 2.6; // how far the car drives, in widths of the scene

  // ---------- The ride, drawn (fresh markup per copy: no ids) ----------
  const CITY = mix('var(--haze-deep)', 'var(--cyan-light)', 35);
  const HILL = mix('var(--mint)', 'var(--cyan)', 16);
  const LEAF = mix('var(--lime)', 'var(--brown)', 32);
  const BARK = mix('var(--mint-light)', 'var(--brown)', 38);
  const COBALT = 'var(--cobalt)';
  const tile = (inner) => `<svg class="s8-tile" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><g filter="url(#lumi-tl-soft)">${inner}</g></svg>`;
  // Città Alta on its hill: the Venetian walls, the Campanone, the Cappella Colleoni's dome
  const city = tile(`
    <path style="fill:${CITY}" d="M0 300 L0 240 C160 228 250 200 350 172 L372 150 L1006 150 L1024 172 C1090 204 1150 230 1200 240 L1200 300 Z"/>
    <rect x="362" y="148" width="656" height="28" rx="6" style="fill:${mix(CITY, 'var(--brown)', 12)}"/>
    <g style="fill:${CITY}">
      <rect x="398" y="110" width="58" height="40" rx="4"/><rect x="462" y="96" width="52" height="54" rx="4"/>
      <rect x="520" y="116" width="72" height="34" rx="4"/><rect x="604" y="30" width="28" height="120" rx="3"/>
      <rect x="598" y="22" width="40" height="14" rx="3"/><rect x="664" y="112" width="74" height="38" rx="4"/>
      <circle cx="701" cy="112" r="36"/><rect x="697" y="62" width="8" height="18" rx="3"/>
      <rect x="772" y="62" width="22" height="88" rx="3"/><path d="M768 64 L783 30 L798 64 Z"/>
      <rect x="814" y="104" width="84" height="46" rx="4"/><rect x="906" y="120" width="72" height="30" rx="4"/>
    </g>`);
  const hills = tile(`<path style="fill:${HILL}" d="M0 300 L0 212 C140 162 300 162 440 202 C560 236 700 152 860 166 C1000 178 1100 202 1200 212 L1200 300 Z"/>`);
  const trees = tile(
    [140, 470, 790, 1060]
      .map(
        (x) => `<rect x="${x - 9}" y="160" width="18" height="140" rx="7" style="fill:${BARK}"/>
        <circle cx="${x}" cy="126" r="62" style="fill:${LEAF}"/><circle cx="${x - 48}" cy="158" r="44" style="fill:${LEAF}"/>
        <circle cx="${x + 50}" cy="152" r="48" style="fill:${LEAF}"/><circle cx="${x - 16}" cy="106" r="28" style="fill:${mix(LEAF, 'white', 22)}"/>`
      )
      .join('')
  );
  const layer = (cls, t) => `<div class="s8-layer s8-layer--${cls}" aria-hidden="true">${t}${t}</div>`;

  // the car, side on, driving right: the cabin behind the box, the door panel in front of it
  const carBack = `<svg class="s8-car s8-car--back" viewBox="0 0 400 220" aria-hidden="true"><g filter="url(#lumi-tl-clay)">
    <path style="fill:${mix(COBALT, 'var(--brown)', 22)}" d="M22 172 C20 130 48 108 86 102 L126 40 C138 24 160 18 194 18 L262 18 C294 18 314 34 330 62 L350 102 C380 108 392 130 390 172 Z"/>
    <path style="fill:${mix('var(--cyan-light)', 'var(--mint-light)', 45)}" d="M134 100 L162 44 C168 36 176 32 188 32 L204 32 L204 100 Z"/>
    <path style="fill:${mix('var(--cyan-light)', 'var(--mint-light)', 45)}" d="M218 100 L218 32 L258 32 C280 32 296 42 308 62 L328 100 Z"/>
    <rect x="166" y="62" width="30" height="48" rx="12" style="fill:var(--coral)"/>
    <path style="fill:var(--coral)" d="M226 112 L228 58 C229 48 244 46 250 54 L262 112 Z"/>
  </g></svg>`;
  const wheel = (cx, k) => `<g class="s8-wheel s8-wheel--${k}"><circle cx="${cx}" cy="186" r="30" style="fill:var(--brown)"/><circle cx="${cx}" cy="186" r="13" style="fill:var(--dim)"/><rect x="${cx - 3}" y="160" width="6" height="16" rx="3" style="fill:${mix('var(--brown)', 'var(--dim)', 40)}"/></g>`;
  const carFront = `<svg class="s8-car s8-car--front" viewBox="0 0 400 220" aria-hidden="true"><g filter="url(#lumi-tl-clay)">
    <path style="fill:${COBALT}" d="M18 168 C18 130 34 104 70 100 L340 100 C374 104 392 128 392 168 C392 182 384 188 370 188 L40 188 C26 188 18 182 18 168 Z"/>
    <path style="fill:${mix(COBALT, 'white', 30)}" d="M62 110 L348 110 C362 112 370 120 372 130 L46 130 C48 120 52 112 62 110 Z"/>
    <rect x="204" y="26" width="14" height="80" rx="5" style="fill:${COBALT}"/>
    <rect x="240" y="118" width="26" height="7" rx="3.5" style="fill:${mix(COBALT, 'var(--brown)', 30)}"/>
    <ellipse cx="386" cy="132" rx="6" ry="10" style="fill:var(--lime)"/><ellipse cx="22" cy="134" rx="6" ry="9" style="fill:var(--vermilion)"/>
  </g>
  <path class="s8-belt" d="M214 40 L300 106" pathLength="1" style="fill:none;stroke:${mix('var(--brown)', 'var(--dim)', 25)}" stroke-width="8" stroke-linecap="round"/>
  <circle class="s8-click" cx="300" cy="106" r="10" style="fill:var(--lime)"/></svg>`;
  // the wheels in their own drawing, with no grain filter: turning them every frame stays cheap
  const carWheels = `<svg class="s8-car s8-car--wheels" viewBox="0 0 400 220" aria-hidden="true">${wheel(104, 'r')}${wheel(306, 'f')}</svg>`;
  const cushion = `<svg class="s8-cushion" viewBox="0 0 200 140" aria-hidden="true"><g filter="url(#lumi-tl-clay)">
    <path style="fill:${mix('var(--burnt-orange)', 'var(--mint-light)', 62)}" d="M20 40 C10 20 30 8 50 16 C80 26 120 26 150 16 C172 8 192 22 182 44 C174 64 174 86 182 106 C192 130 170 138 150 130 C120 120 80 120 50 130 C28 138 8 126 18 104 C26 84 26 62 20 40 Z"/>
    <ellipse cx="78" cy="64" rx="18" ry="12" style="fill:${mix('var(--lime)', 'var(--brown)', 60)}" opacity="0.55"/><ellipse cx="118" cy="84" rx="12" ry="9" style="fill:${mix('var(--lime)', 'var(--brown)', 60)}" opacity="0.5"/>
  </g></svg>`;
  // Weeks later: Lumi's new room, in someone else's home. Drawn in Scene 4's style (grainy
  // frame, books, her warm light) but in other colours, so it reads as a different room:
  // a wine-red wall, curtains, rooftops outside, a painted desk and a chair.
  const HOME_DESK = 'var(--haze-deep)';
  const HOME_PAGES = mix('var(--mint-light)', 'white', 40);
  const HOME_CHAIR = 'var(--lime)';
  const homeBook = (x, y, w, h, r, c) =>
    `<g transform="rotate(${r} ${x + w / 2} ${y + h / 2})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="fill:${c}"/>` +
    `<rect x="${x + w - 10}" y="${y + 3}" width="8" height="${h - 6}" rx="2" style="fill:${HOME_PAGES}"/></g>`;
  const homeRoom = `<svg class="s8-home-art" viewBox="0 0 600 500" aria-hidden="true">
    <defs>
      <radialGradient id="lumi-s8-home-pool" cx="50%" cy="50%" r="50%">
        <stop offset="0" style="stop-color:var(--glow)" stop-opacity=".5"/>
        <stop offset=".55" style="stop-color:var(--vermilion)" stop-opacity=".14"/>
        <stop offset="1" style="stop-color:var(--vermilion)" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="lumi-s8-home-glass"><rect x="72" y="60" width="160" height="170" rx="80"/></clipPath>
    </defs>
    <ellipse cx="330" cy="260" rx="310" ry="240" fill="url(#lumi-s8-home-pool)"/>

    <!-- an arched window: evening sky and rooftops -->
    <g>
      <rect x="60" y="48" width="184" height="194" rx="92" filter="url(#lumi-tl-clay)" style="fill:${mix('var(--evening)', 'white', 30)}"/>
      <g clip-path="url(#lumi-s8-home-glass)">
        <rect x="72" y="60" width="160" height="170" style="fill:var(--evening-sky)"/>
        <circle cx="186" cy="104" r="14" style="fill:var(--mint-light)"/>
        ${[[104, 92], [136, 80], [210, 150], [96, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5" style="fill:var(--mint-light)"/>`).join('')}
        <path style="fill:${mix('var(--evening)', 'black', 20)}" d="M60 230 L60 186 L92 160 L124 186 L124 176 L150 176 L150 150 L178 128 L206 150 L206 170 L240 170 L240 230 Z"/>
        <rect x="102" y="190" width="10" height="12" style="fill:var(--glow)"/><rect x="170" y="162" width="10" height="12" style="fill:var(--glow)"/>
      </g>
      <path d="M152 60 L152 230" style="fill:none;stroke:${mix('var(--evening)', 'white', 30)}" stroke-width="7"/>
      <rect x="48" y="236" width="208" height="14" rx="6" style="fill:${mix('var(--evening)', 'white', 30)}"/>
    </g>
    <!-- curtains -->
    <g filter="url(#lumi-tl-soft)">
      <path style="fill:var(--burnt-orange)" d="M30 34 L74 34 C70 110 82 190 64 262 L26 262 C36 190 22 110 30 34 Z"/>
      <path style="fill:var(--burnt-orange)" d="M230 34 L274 34 C282 110 268 190 278 262 L240 262 C222 190 234 110 230 34 Z"/>
      <rect x="18" y="26" width="270" height="10" rx="5" style="fill:var(--brown)"/>
    </g>
    <!-- a picture on the wall -->
    <g filter="url(#lumi-tl-soft)">
      <rect x="430" y="70" width="104" height="128" rx="8" style="fill:var(--mint-light)"/>
      <rect x="442" y="82" width="80" height="104" rx="4" style="fill:var(--cyan)"/>
      <circle cx="496" cy="112" r="12" style="fill:var(--lime)"/>
      <path style="fill:var(--cyan-light)" d="M442 186 L470 140 L494 170 L508 152 L522 186 Z"/>
    </g>

    <!-- the chair, tucked behind the desk -->
    <g filter="url(#lumi-tl-soft)">
      <rect x="444" y="250" width="16" height="152" rx="7" style="fill:${mix(HOME_CHAIR, 'black', 30)}"/>
      <rect x="548" y="250" width="16" height="152" rx="7" style="fill:${mix(HOME_CHAIR, 'black', 30)}"/>
      <rect x="436" y="236" width="136" height="34" rx="16" style="fill:${HOME_CHAIR}"/>
      <rect x="436" y="286" width="136" height="18" rx="9" style="fill:${HOME_CHAIR}"/>
    </g>

    <!-- the desk: painted lavender, thin top, slim legs -->
    <g filter="url(#lumi-tl-clay)">
      <path style="fill:${mix(HOME_DESK, 'black', 18)}" d="M24 400 L576 400 L600 446 L0 446 Z"/>
      <rect x="0" y="446" width="600" height="20" style="fill:${HOME_DESK}"/>
      <path style="fill:${mix(HOME_DESK, 'black', 40)}" d="M30 466 L46 466 L42 500 L34 500 Z M554 466 L570 466 L566 500 L558 500 Z"/>
    </g>
    <ellipse cx="330" cy="418" rx="220" ry="26" style="fill:var(--glow)" opacity=".22"/>
    <ellipse cx="200" cy="404" rx="70" ry="9" style="fill:black" opacity=".28"/>
    <g filter="url(#lumi-tl-soft)">
      ${homeBook(140, 380, 116, 20, 0, 'var(--lime)')}${homeBook(150, 362, 100, 18, 3, 'var(--mint-light)')}${homeBook(146, 344, 106, 18, -4, 'var(--cyan)')}
      <rect x="60" y="360" width="34" height="40" rx="8" style="fill:var(--mint-light)"/>
      <path d="M94 370 C108 370 108 390 94 390" style="fill:none;stroke:var(--mint-light)" stroke-width="6"/>
    </g>
  </svg>`;


  const bell = `<svg class="s8-bell" viewBox="0 0 100 100" aria-hidden="true"><g filter="url(#lumi-tl-soft)">
    <rect x="44" y="4" width="12" height="16" rx="4" style="fill:var(--brown)"/><path style="fill:var(--lime)" d="M18 74 C18 40 30 18 50 18 C70 18 82 40 82 74 Z"/>
    <rect x="10" y="72" width="80" height="12" rx="6" style="fill:${mix('var(--lime)', 'var(--brown)', 25)}"/><circle cx="50" cy="90" r="8" style="fill:var(--brown)"/></g></svg>`;

  function rideHTML() {
    return `<div class="s8-world">
      ${layer('city', city)}${layer('hills', hills)}${layer('trees', trees)}
      <div class="s8-road" aria-hidden="true"><span class="s8-dashes"></span></div>
      <div class="s8-near">
        <div class="s8-house" aria-hidden="true">
          <span class="s8-house-window"></span><span class="s8-house-door"></span>
          ${cushion}<p class="s8-sticky">→ council collection point</p>
          <span class="s8-doorstep"></span>
        </div>
        <div class="s8-shop" aria-hidden="true">
          <div class="s8-door">
            <span class="s8-door-light"></span>
            <div class="s8-flap s8-flap--top"><span class="s8-door-sign">Triciclo</span></div>
            <div class="s8-flap s8-flap--bot"><span class="s8-door-knob"></span></div>
          </div>
          <span class="s8-expected">Expected: 10:00 · TC-1045</span>
          <span class="s8-leak"></span>${bell}
        </div>
      </div>
      <div class="s8-carwrap">
        ${carBack}
        <div class="s8-carry"><div class="s8-carry-in"><div class="s8-carry-lumi"></div></div></div>
        ${carFront}${carWheels}
      </div>
      <div class="s8-dash" aria-hidden="true"><div class="s7-slot" data-device="phone" data-shots="d11"></div><span class="s8-dash-time">10:00</span></div>
      <p class="lumi-says s8-say s8-say--car" data-say="belt">Seatbelt on. They’re expecting us at ten.</p>
      <p class="lumi-says s8-say s8-say--car" data-say="door">Last time I didn’t know what was behind this door. This time, they know me.</p>
    </div>`;
  }
  // fill a ride: its Lumi, its dashboard phone, its tile width
  function fillRide(ride) {
    ride.innerHTML = rideHTML();
    const lumi = TL.createLumi({ mood: 'glow', view: 'box', chain: 'droop', decorative: true });
    ride.querySelector('.s8-carry-lumi').appendChild(lumi.el);
    TL.screens.device(ride.querySelector('.s8-dash .s7-slot'));
    sizeRide(ride);
    return lumi;
  }
  const sizeRide = (ride) => ride.style.setProperty('--tile', Math.max(ride.clientWidth, 640) + 'px');

  function start() {
    const scene = chapter.querySelector('.scene-8');
    if (!scene || !window.gsap || !window.ScrollTrigger || !TL.screens) return;
    gsap.registerPlugin(ScrollTrigger);
    const { device, overlay, HOT } = TL.screens;
    const q = (sel) => scene.querySelector(sel);
    const reduced = () => chapter.dataset.motion === 'reduced';
    const small = window.matchMedia('(max-width: 899px)').matches; // a shorter ride on phones
    const pin = q('.s8-pin');
    const [bRide, bDesk, bLater] = [...scene.querySelectorAll('.s8-beat')];
    const say = (k) => scene.querySelector(`.s8-pin [data-say="${k}"]`);

    // ---- the ride ----
    const ride = q('.s8-ride');
    const carLumi = fillRide(ride);
    const R = (sel) => ride.querySelector(sel);
    const carry = R('.s8-carry');
    const carryIn = R('.s8-carry-in');
    const carParts = [R('.s8-car--back')];
    const carWrap = R('.s8-carwrap');
    const layers = [...ride.querySelectorAll('.s8-layer')].map((el, k) => ({ el, speed: [0.12, 0.3, 0.6][k] }));
    const dashes = R('.s8-dashes');
    const near = R('.s8-near');
    const wheels = [...ride.querySelectorAll('.s8-wheel')];
    const belt = R('.s8-belt');
    const click = R('.s8-click');
    const dash = R('.s8-dash');
    const rideCap = q('.s8-ride-cap');

    // ---- the desk ----
    const steps = q('.s8-steps');
    steps.innerHTML = STEPS.map(
      (s) => `<li class="s8-step" data-id="${s.id}"><p class="s8-cap">${s.cap}</p>${s.chip ? `<p class="s8-answers">${TL.infoTag('assumption')}<span class="s8-chip">answers: ${s.chip}</span></p>` : ''}</li>`
    ).join('');
    const stepEls = [...steps.children];
    const [IPAD, PHONE, NOTE, LATER] = [...scene.querySelectorAll('.s8-beat--desk .s7-slot, .s8-beat--later .s7-slot')].map(device);
    const deskLumi = TL.createLumi({ mood: 'glow', view: 'box', chain: 'droop', decorative: true });
    q('.s8-box-lumi').appendChild(deskLumi.el);
    q('.s8-worker').innerHTML = `<svg viewBox="0 0 400 200" aria-hidden="true"><g filter="url(#lumi-tl-soft)">
      <path style="fill:${mix('var(--cyan)', 'black', 10)}" d="M400 70 L170 78 L170 140 L400 150 Z"/>
      <rect x="150" y="72" width="26" height="74" rx="11" style="fill:var(--cyan-light)"/>
      <ellipse cx="118" cy="110" rx="46" ry="36" style="fill:var(--haze-deep)"/>
      <rect x="40" y="88" width="70" height="20" rx="10" style="fill:var(--haze-deep)"/></g></svg>`;
    const phoneIn = q('.s8-phone-in');
    const line = q('.s8-line');
    const lineDraw = line.querySelector('.s8-line-draw');
    const ring = overlay(IPAD, 'w3accept', 's7-ring');
    const pulse = overlay(IPAD, 'w3accept', 's7-pulse');
    const glow = overlay(IPAD, 'w5story', 's7-glow');
    const note = q('.s8-note');
    const boxSpot = q('.s8-box-spot');

    // ---- weeks later ----
    const notif = LATER.shots.lock.querySelector('.s7-notif');
    const tap = document.createElement('span');
    tap.className = 's7-tap';
    LATER.shots.lock.appendChild(tap);
    const homeLumi = TL.createLumi({ mood: 'happy', chain: 'swing', decorative: true });
    q('.s8-home').insertAdjacentHTML('afterbegin', homeRoom);
    q('.s8-home-lumi').appendChild(homeLumi.el);

    // ---------- Geometry (measured on refresh) ----------
    const G = { dx: 0, dy: 0, lift: 80, W: 1, r: 1, len: 1 };
    const P = { p: 0 }; // how far the drive has gone, 0 → 1
    const L = { p: 0 }; // how much of the dotted line is drawn
    const pt = (screen, k) => {
      const r = screen.getBoundingClientRect();
      const [x, y, w, h] = HOT[k];
      return [r.left + (r.width * (x + w / 2)) / 100, r.top + (r.height * (y + h / 2)) / 100];
    };
    function measure() {
      sizeRide(ride);
      G.W = ride.clientWidth;
      G.r = (carParts[0].getBoundingClientRect().width * 30) / 400; // the wheel's radius in px
      // the box starts on the doorstep at home
      const s = R('.s8-doorstep').getBoundingClientRect();
      const c = carry.getBoundingClientRect();
      const cx = c.left + c.width / 2 - gsap.getProperty(carry, 'x');
      const cb = c.bottom - gsap.getProperty(carry, 'y');
      const nearShift = near.getBoundingClientRect().left - ride.getBoundingClientRect().left; // the drive moves the home away
      G.dx = s.left - nearShift + s.width / 2 - cx;
      G.dy = s.bottom - cb;
      G.lift = c.height * 0.9;
      // the dotted line: from the phone's QR code to the iPad's scan box
      const host = line.parentElement.getBoundingClientRect();
      const [ax, ay] = pt(PHONE.el.querySelector('.s7d-screen'), 'd11qr');
      const [bx, by] = pt(IPAD.el.querySelector('.s7d-screen'), 'w2scan');
      const x1 = ax - host.left - gsap.getProperty(phoneIn, 'x');
      const y1 = ay - host.top - gsap.getProperty(phoneIn, 'y');
      const x2 = bx - host.left;
      const y2 = by - host.top;
      const d = `M${x1} ${y1} C ${x1 + (x2 - x1) * 0.3} ${y1 - 80}, ${x2 - (x2 - x1) * 0.3} ${y2 - 60}, ${x2} ${y2}`;
      line.setAttribute('viewBox', `0 0 ${host.width} ${host.height}`);
      line.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      G.len = lineDraw.getTotalLength() || 1;
      lineDraw.style.strokeDasharray = G.len;
      drawLine();
    }
    const drawLine = () => (lineDraw.style.strokeDashoffset = G.len * (1 - L.p));

    // the drive, from P.p: the layers, the road, the wheels, the bumps
    function drive() {
      const D = P.p * DRIVE * G.W;
      const tw = Math.max(G.W, 640);
      layers.forEach(({ el, speed }) => gsap.set(el, { x: -((D * speed) % tw) }));
      gsap.set(dashes, { x: -(D % 96) });
      gsap.set(near, { xPercent: -DRIVE * 100 * P.p });
      wheels.forEach((w) => gsap.set(w, { rotation: (D / G.r) * 57.3, svgOrigin: w.classList.contains('s8-wheel--r') ? '104 186' : '306 186' }));
      // small bumps in the road: a 2px hop, and Lumi squashes a little (both on GPU layers: no redraw)
      const bump = P.p > 0 && P.p < 1 ? Math.pow(Math.max(0, Math.sin(D / 60)), 10) * 2 : 0;
      gsap.set(carWrap, { y: -bump });
      gsap.set(carryIn, { scaleY: 1 - bump * 0.012, scaleX: 1 + bump * 0.008, transformOrigin: '50% 100%' });
    }

    // ---------- The timeline ----------
    Object.values(IPAD.shots).forEach((s, k) => gsap.set(s, { autoAlpha: k ? 0 : 1 }));
    Object.values(LATER.shots).forEach((s, k) => gsap.set(s, { autoAlpha: k ? 0 : 1 }));
    gsap.set([bDesk, bLater, click, dash, rideCap, ring, pulse, glow, note, tap, phoneIn, ...stepEls], { autoAlpha: 0 });
    gsap.set(scene.querySelectorAll('.s8-pin .s8-say, .s8-later-label'), { autoAlpha: 0 });
    gsap.set(belt, { strokeDasharray: 1, strokeDashoffset: 1 });

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' }, onUpdate: react });
    const swap = (dev, from, to, at) =>
      tl.fromTo(dev.shots[to], { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, at).set(dev.shots[from], { autoAlpha: 0 }, at + 0.4);
    const fadeIn = (el, at, d = 0.4) => tl.fromTo(el, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: d, ease: 'power2.out' }, at);
    const fadeOut = (el, at, d = 0.25) => tl.to(el, { autoAlpha: 0, duration: d }, at);
    const sayIn = (el, at) => tl.fromTo(el, { scale: 0.7, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.8)' }, at);
    const chipIn = (li, at) => {
      const chip = li.querySelector('.s8-chip');
      if (chip) tl.fromTo(chip, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(2.2)' }, at);
    };
    const hold = (name, at) => tl.addLabel(name, at);

    // 1 · Into the car: up from the doorstep, across, down onto the seat
    hold('home', 0);
    // the box jumps in by itself: crouch, hop in an arc, land with a squash
    const boxBody = R('.s8-carry-lumi');
    tl.fromTo(carry, { x: () => G.dx, y: () => G.dy }, { x: () => G.dx, y: () => G.dy, duration: 0.01 }, 0)
      .fromTo(boxBody, { scaleX: 1, scaleY: 1, transformOrigin: '50% 100%' }, { scaleX: 1.12, scaleY: 0.82, duration: 0.2, ease: 'power2.in' }, 0.3)
      .to(boxBody, { scaleX: 0.92, scaleY: 1.12, duration: 0.15, ease: 'power2.out' }, 0.5)
      .to(carry, { x: 0, duration: 0.8, ease: 'none' }, 0.5)
      .to(carry, { y: () => Math.min(G.dy, 0) - G.lift, duration: 0.4, ease: 'power2.out' }, 0.5)
      .to(carry, { y: 0, duration: 0.4, ease: 'power2.in' }, 0.9)
      .to(boxBody, { scaleX: 1, scaleY: 1, duration: 0.2 }, 0.8)
      .to(boxBody, { scaleX: 1.14, scaleY: 0.84, duration: 0.1, ease: 'power2.out' }, 1.3)
      .to(boxBody, { scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(3)' }, 1.4)
      .to(belt, { strokeDashoffset: 0, duration: 0.4, ease: 'power1.in' }, 1.7)
      .fromTo(click, { scale: 0.4, autoAlpha: 0, svgOrigin: '300 106' }, { scale: 1, autoAlpha: 1, duration: 0.25, ease: 'back.out(3)' }, 2.1);
    sayIn(say('belt'), 2.2);
    hold('belt', 2.6);
    fadeOut(say('belt'), 2.8);

    // 2 · The drive (and 3 · arriving: it slows to a stop at the door)
    const T0 = 2.9;
    const TD = small ? 2.6 : 3.6;
    tl.fromTo(P, { p: 0 }, { p: 1, duration: TD, ease: 'power1.inOut', onUpdate: drive }, T0);
    fadeIn(dash, T0 + 0.5);
    fadeIn(rideCap, T0 + 0.7);
    hold('drive', T0 + TD * 0.45);
    fadeOut(dash, T0 + TD - 0.9);
    fadeOut(rideCap, T0 + TD - 0.6);
    let t = T0 + TD;
    const doorTop = R('.s8-flap--top');
    const doorBot = R('.s8-flap--bot');
    tl.to(doorTop, { rotationX: 96, transformPerspective: 900, duration: 0.55, ease: 'power2.inOut' }, t + 0.1)
      .to(doorBot, { rotationX: -96, transformPerspective: 900, duration: 0.55, ease: 'power2.inOut' }, t + 0.25)
      .fromTo(R('.s8-leak'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'none' }, t + 0.3);
    sayIn(say('door'), t + 0.8);
    hold('door', t + 1.3);
    t += 1.5;
    tl.to(bRide, { autoAlpha: 0, duration: 0.5, ease: 'none' }, t);

    // 4 · The desk
    t += 0.2;
    tl.fromTo(bDesk, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'none' }, t);
    fadeIn(stepEls[0], t + 0.3);
    chipIn(stepEls[0], t + 0.6);
    const [lx, ly, lw, lh] = HOT.w1list;
    tl.set(IPAD.zoom, { transformOrigin: `${lx + lw / 2}% ${ly + lh / 2}%` }, t).to(IPAD.zoom, { scale: 1.3, duration: 1.3, ease: 'power1.inOut' }, t + 0.4);
    hold('w1', t + 1.5);
    t += 1.8;
    tl.to(IPAD.zoom, { scale: 1, duration: 0.35 }, t);
    fadeOut(stepEls[0], t);
    swap(IPAD, 'w1', 'w2', t + 0.2);
    fadeIn(stepEls[1], t + 0.4);
    // the donor's phone reaches in; the QR code is scanned
    tl.fromTo(phoneIn, { y: 160, rotation: -10, autoAlpha: 0 }, { y: 0, rotation: -4, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, t + 0.5).fromTo(
      L,
      { p: 0 },
      { p: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: drawLine },
      t + 1.0
    );
    hold('w2', t + 1.8);
    t += 2.0;
    tl.to(L, { p: 0, duration: 0.25, onUpdate: drawLine }, t);
    tl.to(phoneIn, { y: 160, autoAlpha: 0, duration: 0.4, ease: 'power2.in' }, t);
    fadeOut(stepEls[1], t);
    swap(IPAD, 'w2', 'w3', t + 0.2);
    fadeIn(stepEls[2], t + 0.4);
    chipIn(stepEls[2], t + 0.7);
    tl.fromTo(ring, { scale: 1.25, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.3, ease: 'back.out(2)' }, t + 0.7).fromTo(
      pulse,
      { scale: 1, autoAlpha: 0.7 },
      { scale: 1.6, autoAlpha: 0, duration: 0.5, ease: 'power1.out', immediateRender: false },
      t + 1.0
    );
    const T_W3 = t + 0.8;
    sayIn(say('careful'), t + 0.9);
    hold('w3', t + 1.4);
    t += 1.6;
    // the side card: walk-ins without checking first
    const [nx, ny, nw, nh] = HOT.w4draft;
    tl.fromTo(note, { y: 40, rotation: 0, autoAlpha: 0 }, { y: 0, rotation: 4, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.6)' }, t)
      .set(NOTE.zoom, { transformOrigin: `${nx + nw / 2}% ${ny + nh / 2}%` }, t)
      .fromTo(NOTE.zoom, { scale: 1 }, { scale: 1.9, duration: 0.7 }, t + 0.5);
    if (small) fadeOut(stepEls[2], t); // phones: the card sits over the caption
    hold('w4', t + 1.4);
    t += 1.6;
    tl.to(note, { autoAlpha: 0, y: 30, duration: 0.4 }, t);
    fadeOut([ring, say('careful')], t);
    fadeOut(stepEls[2], t);
    swap(IPAD, 'w3', 'w5', t + 0.2);
    fadeIn(stepEls[3], t + 0.4);
    chipIn(stepEls[3], t + 0.7);
    tl.fromTo(glow, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: 'none' }, t + 0.7);
    const T_W5 = t + 0.8;
    sayIn(say('story'), t + 0.9);
    hold('w5', t + 1.4);
    t += 1.6;
    fadeOut([glow, say('story')], t);
    fadeOut(stepEls[3], t);
    swap(IPAD, 'w5', 'w7', t + 0.2);
    fadeIn(stepEls[4], t + 0.4);
    const T_W7 = t + 0.5;
    hold('w7', t + 1.2);
    t += 1.5;
    tl.to(bDesk, { autoAlpha: 0, duration: 0.5, ease: 'none' }, t);

    // 5 · Weeks later
    t += 0.2;
    tl.fromTo(bLater, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'none' }, t);
    fadeIn(q('.s8-later-label'), t + 0.2);
    tl.fromTo(notif, { yPercent: -160, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(1.4)' }, t + 0.5);
    hold('notif', t + 1.0);
    t += 1.2;
    tl.fromTo(tap, { scale: 0.4, autoAlpha: 0 }, { scale: 1.3, autoAlpha: 0.8, duration: 0.3 }, t).to(tap, { autoAlpha: 0, duration: 0.2 }, t + 0.3);
    swap(LATER, 'lock', 'd12', t + 0.3);
    sayIn(say('knows'), t + 0.7);
    hold('d12', t + 1.0);
    swap(LATER, 'd12', 'd13', (t += 1.2));
    hold('d13', t + 0.8);
    tl.to({}, { duration: 0.4 }, t + 0.8);

    // Lumi reacts, from the timeline's position (so it works both ways)
    const moods = new Map();
    function mood(l, m) {
      if (moods.get(l) === m) return;
      moods.set(l, m);
      l.setMood(m);
      l.setChain(m === 'happy' ? 'swing' : 'droop');
    }
    function react() {
      const now = tl.time();
      mood(carLumi, now > T0 && now < T0 + TD ? 'happy' : 'glow');
      mood(deskLumi, now >= T_W3 && now < T_W7 ? 'happy' : 'glow');
      boxSpot.classList.toggle('is-full', now >= T_W7);
    }

    // ---------- Reduced motion: still frames and a list ----------
    const still = q('.s8-static');
    function buildStatic() {
      if (still.childElementCount) return;
      still.innerHTML =
        `<ol class="s8-stills">${STILLS.map(([cls, name, line]) => `<li class="s8-still ${cls}"><div class="s8-ride s8-ride--still" aria-hidden="true"></div><p class="s8-still-name">${name}</p><p class="s8-still-line">${line}</p></li>`).join('')}</ol>` +
        `<ol class="s8-desk-list">${STEPS.map((s) => `<li class="s8-desk-item"><div class="s7-slot" data-device="tablet" data-shots="${s.id}"></div><p class="s8-cap">${s.cap}</p>${s.chip ? `<p class="s8-answers">${TL.infoTag('assumption')}<span class="s8-chip">answers: ${s.chip}</span></p>` : ''}</li>`).join('')}</ol>`;
      still.querySelectorAll('.s8-ride--still').forEach(fillRide);
      still.querySelectorAll('.s8-desk-list .s7-slot').forEach(device);
      // the walk-in card, after the item check
      const walk = document.createElement('li');
      walk.className = 's8-desk-item s8-desk-item--note';
      walk.innerHTML = `<p class="s8-note-q">${note.querySelector('.s8-note-q').textContent}</p><div class="s7-slot" data-device="tablet" data-shots="w4"></div><p class="s8-cap">${note.querySelector('.s8-note-cap').textContent}</p><p class="s8-answers">${TL.infoTag('assumption')}<span class="s8-chip">answers: Refused</span></p>`;
      still.querySelector('.s8-desk-list').children[2].after(walk);
      device(walk.querySelector('.s7-slot'));
    }

    // ---------- Scroll ----------
    let st = null;
    function setup() {
      if (st) st.kill(true);
      st = null;
      const isStill = reduced();
      scene.classList.toggle('is-static', isStill);
      still.hidden = !isStill;
      if (isStill) {
        buildStatic();
        still.querySelectorAll('.s8-ride--still').forEach(sizeRide);
        tl.progress(1);
        return;
      }
      tl.progress(0);
      st = TL.screens.holdScrub({ trigger: pin, tl, measure: () => {
          measure();
          drive();
        } });
    }
    measure();
    drive();
    setup();
    window.addEventListener('resize', () => still.querySelectorAll('.s8-ride--still').forEach(sizeRide));
    new MutationObserver(() => {
      setup();
      ScrollTrigger.refresh();
    }).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene9.js ===== */
/*
  Scene 9: The loop closes
  Donating today is a line: it starts with a donor and ends at the door or in
  landfill. Handover turns it into a loop. The motion shows a line becoming a loop.

  The ribbon: one thick track (a flat road coming in from the left, then a
  circle), and the ribbon is a window along it, drawn as one path per coloured
  segment with offset dashes. Lumi rides on it.

  The sequence, scrubbed by scroll with GSAP ScrollTrigger (the section is
  pinned while it plays). q is the progress, 0 → 1:
    0    – 0.15  close-up: zoomed in 6×, the segments run past like a road
    0.15 – 0.45  pull back: the camera zooms out to 1× as the ribbon curls up
    0.45 – 0.70  open loop: nearly a circle, the tail flat at the bottom left,
                 a gap still open. "Today, donating is a line."
    0.70 – 0.85  close: the tail slides along and meets the head, with a small
                 snap and a glow at the join. "Handover turns it into a loop."
    0.85 →       turn and breathe (its own timeline): the ring swells once and
                 turns slowly for good; the stops' labels appear round it.
  Then: hover or tap a colour (or a label) to pause and see that stop; pull
  Lumi's chain for one fast turn and her closing line.

  Reduced motion: no pinning, no zoom, no turning: the closed ring, labels showing.

  To change the stops, their colours or their cards, edit SEGMENTS.
*/
(function () {
  const TL = (window.TL = window.TL || {});

  // ---------- The content ----------
  // In order along the ribbon, from its tail (the donor) to its head (back to a
  // donor). len: share of the ring. The short black one is the moment of
  // donating: where the loop used to break.
  const SEGMENTS = [
    { id: 'donor', name: 'Donor', len: 0.13, color: 'var(--vermilion)', text: 'Lets go of something, and checks first with Handover.' },
    { id: 'donating', name: 'The moment of donating', len: 0.035, color: 'var(--brown)', text: 'Where the loop used to break: a refusal or a redirect at the door, and nothing back.' },
    { id: 'door', name: "Triciclo's door", len: 0.14, color: 'var(--cyan)', text: 'An operator welcomes the donor and decides what can be accepted.' },
    { id: 'sorting', name: 'Sorting', len: 0.14, color: 'var(--haze-deep)', text: 'People sort, test, clean and price every object.' },
    { id: 'shop', name: 'The shop', len: 0.14, color: 'var(--deep-red)', text: 'A price tag pays the people who do this work.' },
    { id: 'buyer', name: 'The buyer', len: 0.14, color: 'var(--lime)', text: 'Someone stops, and takes it home.' },
    { id: 'next', name: 'Next life', len: 0.14, color: 'var(--cyan-light)', text: 'Sold, repaired at ISOLA, used in a workshop, recycled.' },
    { id: 'back', name: 'Back to a donor', len: 0.135, color: 'var(--vermilion)', text: '“You found Lumi at Triciclo in 2026. Ready to pass her on?”' },
  ];
  const HINT = 'Hover or tap a colour to see that stop.';
  const TURN_SECONDS = 25; // one slow turn

  // ---------- The track, in world units (the ring's centre is 0, 0) ----------
  const R = 230; // the ring's radius
  const SW = 64; // the ribbon's thickness
  const ROAD = 760; // the flat road coming in from the left
  const C = 2 * Math.PI * R; // the ribbon is exactly one ring long
  const GAP = 0.1 * C; // the gap left open before it closes
  const TRACK = `M${-ROAD} ${R} L0 ${R} A${R} ${R} 0 0 0 0 ${-R} A${R} ${R} 0 0 0 0 ${R} A${R} ${R} 0 0 0 0 ${-R}`;
  const TOTAL = ROAD + 1.5 * C;
  // a point u along the track: the road, then round the ring from the bottom, rightwards and up
  const at = (u) => {
    if (u <= ROAD) return [u - ROAD, R];
    const t = (u - ROAD) / R;
    return [R * Math.sin(t), R * Math.cos(t)];
  };
  // where each segment sits along the ribbon
  let acc = 0;
  SEGMENTS.forEach((s) => {
    s.from = acc * C;
    acc += s.len;
    s.to = acc * C;
  });

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (q, a, b) => clamp((q - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
  const backOut = (t, s = 2.2) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

  // the head's distance along the track while it draws (q 0 → 0.70)
  const HEAD = [
    [0, 320],
    [0.15, ROAD],
    [0.45, ROAD + 0.55 * C],
    [0.7, ROAD + C - GAP],
  ];
  function ribbon(q) {
    if (q >= 0.85) return [ROAD, ROAD + C];
    if (q >= 0.7) {
      const a = ROAD - GAP + GAP * backOut(seg(q, 0.7, 0.85)); // the snap
      return [a, a + C];
    }
    let h = HEAD[0][1];
    for (let i = 1; i < HEAD.length; i++) {
      if (q <= HEAD[i][0]) {
        h = lerp(HEAD[i - 1][1], HEAD[i][1], seg(q, HEAD[i - 1][0], HEAD[i][0]));
        break;
      }
    }
    return [Math.max(0, h - C), h];
  }

  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs = {}) => {
    const e = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
    return e;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function start() {
    const scene = chapter.querySelector('.scene-9');
    if (!scene) return;
    const loop = scene.querySelector('.s9-loop');
    const sticky = scene.querySelector('.s9-sticky');
    const svg = scene.querySelector('.s9-svg');
    const rider = scene.querySelector('.s9-rider');
    const tag = scene.querySelector('.s9-tag');
    const labelList = scene.querySelector('.s9-labels');
    const head = scene.querySelector('.s9-head');
    const card = scene.querySelector('.s9-card');
    const pull = scene.querySelector('.s9-pull');
    const phone = window.matchMedia('(max-width: 760px)');
    const reduced = () => chapter.dataset.motion === 'reduced';

    // ---------- Build the drawing ----------
    // the grain: a static pattern laid over the ribbon (the filter itself never animates)
    const noise = (getComputedStyle(chapter).getPropertyValue('--noise').match(/url\(["']?(.*?)["']?\)\s*$/) || [])[1];
    const defs = el('defs');
    const pattern = el('pattern', { id: 'lumi-s9-grain', patternUnits: 'userSpaceOnUse', width: 240, height: 240 });
    if (noise) pattern.appendChild(el('image', { href: noise, width: 240, height: 240 }));
    const glowGrad = el('radialGradient', { id: 'lumi-s9-join-glow' });
    glowGrad.appendChild(el('stop', { offset: 0, style: 'stop-color:var(--glow);stop-opacity:.95' }));
    glowGrad.appendChild(el('stop', { offset: 1, style: 'stop-color:var(--glow);stop-opacity:0' }));
    defs.append(pattern, glowGrad);
    const cam = el('g', { class: 's9-cam' });
    const spin = el('g', { class: 's9-spin' });
    const glow = el('circle', { class: 's9-join', cx: 0, cy: R, r: SW * 1.8, fill: 'url(#lumi-s9-join-glow)' });
    const segs = SEGMENTS.map((s, k) => {
      const p = el('path', { class: 's9-seg', d: TRACK, 'data-k': k });
      p.style.stroke = s.color;
      return p;
    });
    const grain = el('path', { class: 's9-grain', d: TRACK, stroke: 'url(#lumi-s9-grain)' });
    const tailCap = el('circle', { class: 's9-cap' });
    const headCap = el('circle', { class: 's9-cap' });
    tailCap.style.fill = SEGMENTS[0].color;
    spin.append(glow, tailCap, headCap, ...segs, grain); // the round ends sit under the colours
    cam.appendChild(spin);
    svg.append(defs, cam);

    // the labels: round the ring on desktop, in a row under it on phones
    labelList.innerHTML = SEGMENTS.map(
      (s, k) => `<li><button class="s9-label" type="button" data-k="${k}" style="--c:${s.color}"><span class="s9-swatch" aria-hidden="true"></span>${esc(s.name)}</button></li>`
    ).join('');
    const labels = [...labelList.querySelectorAll('li')];
    const labelButtons = [...labelList.querySelectorAll('.s9-label')];

    // Lumi riding the ribbon, with the visitor's story (from Scene 7) on her tag
    const mini = TL.createLumi({ mood: 'glow', decorative: true });
    rider.querySelector('.s9-rider-lumi').appendChild(mini.el);
    const storyEl = chapter.querySelector('.s7-field');
    const story = TL.story || (storyEl ? storyEl.textContent.trim() : '');
    tag.textContent = story ? `“${story}”` : '';
    tag.hidden = !story;

    // the Lumi whose chain you pull, and the one at the very end of the scene
    const big = TL.createLumi({ mood: 'glow', chain: 'straight', decorative: true });
    pull.querySelector('.s9-pull-lumi').appendChild(big.el);
    const endHost = scene.querySelector('.s9-end-lumi');
    if (endHost) endHost.appendChild(TL.createLumi({ mood: 'glow', chain: 'swing', decorative: true }).el);

    // ---------- State ----------
    const S = {
      q: 0, // scroll progress through the sequence
      spin: 0, // the slow turn (deg)
      fast: 0, // the chain's fast turn (deg)
      swell: 1, // the ribbon's thickness, × SW
      labels: 0, // the labels fading in
      closed: false,
      hover: -1, // the segment under the pointer or focus
      picked: -1, // the segment tapped
      widths: SEGMENTS.map(() => 1), // each segment's thickness, eased toward its target
    };
    const hot = () => (S.hover >= 0 ? S.hover : S.picked);
    let W = 0, H = 0, base = 1, ring = [0, 0];

    function measure() {
      W = sticky.clientWidth;
      H = sticky.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const outer = 2 * R + SW; // the ring's outer width
      if (phone.matches) {
        // the ring at about 80% of the screen's width, under the heading
        base = Math.min((W * 0.8) / outer, (H * 0.42) / outer);
        const top = head.getBoundingClientRect().bottom - sticky.getBoundingClientRect().top + 12;
        ring = [W / 2, top + (outer * base) / 2];
      } else {
        base = Math.min((H * 0.74) / outer, (W * 0.46) / outer);
        ring = [W * 0.64, H / 2];
      }
      sticky.style.setProperty('--ring-bottom', (ring[1] + (outer * base) / 2 + 14).toFixed(0) + 'px');
    }

    // ---------- Drawing one frame ----------
    function render() {
      const q = S.q;
      const [a, h] = ribbon(q);
      const pb = ease(seg(q, 0.15, 0.45)); // the pull back
      // the camera: zoomed in on the head (a little behind it), easing out to the whole ring
      const zoom0 = base * 6;
      const scale = zoom0 * Math.pow(base / zoom0, pb);
      const lead = (W * 0.28) / zoom0;
      const focus = at(Math.max(0, h - lead));
      const T = [lerp(focus[0], 0, pb), lerp(focus[1], 0, pb)];
      const O = [lerp(W / 2, ring[0], pb), lerp(H / 2, ring[1], pb)];
      cam.setAttribute('transform', `translate(${O[0].toFixed(2)} ${O[1].toFixed(2)}) scale(${scale.toFixed(4)}) translate(${(-T[0]).toFixed(2)} ${(-T[1]).toFixed(2)})`);
      const turn = S.spin + S.fast;
      spin.setAttribute('transform', `rotate(${(-turn).toFixed(3)})`);

      // the segments: each one a dash along the track, from the ribbon's tail a up to its head h
      const k0 = hot();
      SEGMENTS.forEach((s, k) => {
        const target = k === k0 ? 1.45 : 1;
        S.widths[k] = reduced() ? target : S.widths[k] + (target - S.widths[k]) * 0.2;
        const from = a + s.from;
        const to = Math.min(a + s.to, h);
        const p = segs[k];
        p.style.strokeDasharray = to > from ? `0 ${from.toFixed(2)} ${(to - from).toFixed(2)} ${TOTAL}` : `0 ${TOTAL}`;
        p.style.strokeWidth = (SW * S.swell * S.widths[k]).toFixed(2);
      });
      grain.style.strokeDasharray = `0 ${a.toFixed(2)} ${(h - a).toFixed(2)} ${TOTAL}`;
      grain.style.strokeWidth = (SW * S.swell).toFixed(2);
      // round ends: a dot at the tail, and at the head in the colour of the segment it's in
      const capR = (SW * S.swell) / 2;
      const [tx, ty] = at(a);
      const [hx, hy] = at(h);
      tailCap.setAttribute('cx', tx); tailCap.setAttribute('cy', ty); tailCap.setAttribute('r', capR);
      headCap.setAttribute('cx', hx); headCap.setAttribute('cy', hy); headCap.setAttribute('r', capR);
      const headSeg = SEGMENTS.find((s) => h - a <= s.to + 0.5) || SEGMENTS[SEGMENTS.length - 1];
      headCap.style.fill = headSeg.color;
      // the glow where the ends meet
      glow.style.opacity = (Math.sin(Math.PI * seg(q, 0.74, 0.93)) * 0.95).toFixed(3);

      // world point → screen (with the turn and the camera)
      const rad = (-turn * Math.PI) / 180;
      const screen = ([x, y]) => {
        const rx = x * Math.cos(rad) - y * Math.sin(rad);
        const ry = x * Math.sin(rad) + y * Math.cos(rad);
        return [O[0] + scale * (rx - T[0]), O[1] + scale * (ry - T[1])];
      };

      // Lumi rides just behind the head, and stays upright
      const [lx, ly] = screen(at(h - 46));
      const size = 112 * scale;
      rider.style.width = (size * 0.84).toFixed(1) + 'px';
      rider.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
      rider.style.opacity = seg(pb, 0.55, 0.9).toFixed(3);
      rider.classList.toggle('is-flip', lx > W * 0.6); // her tag hangs on the side with room
      sticky.style.setProperty('--tag', S.labels.toFixed(3));

      // the labels round the outside (desktop); under the ring on phones
      labelList.style.opacity = S.labels.toFixed(3);
      if (!phone.matches) {
        SEGMENTS.forEach((s, k) => {
          const t = (s.from + s.to) / 2 / R;
          const rr = R + (SW * S.swell) / 2 + 54;
          const [x, y] = screen([rr * Math.sin(t), rr * Math.cos(t)]);
          labels[k].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        });
      } else {
        labels.forEach((li) => (li.style.transform = ''));
      }

      // the words
      sticky.style.setProperty('--head', seg(q, 0.36, 0.46).toFixed(3));
      sticky.style.setProperty('--l1', seg(q, 0.48, 0.56).toFixed(3));
      sticky.style.setProperty('--l2', seg(q, 0.76, 0.84).toFixed(3));
    }

    // ---------- Turn and breathe (once the loop closes) ----------
    let breathe = null;
    function close() {
      if (S.closed) return;
      S.closed = true;
      sticky.classList.add('is-closed');
      if (breathe) breathe.kill();
      breathe = gsap
        .timeline()
        .to(S, { swell: 1.3, duration: 0.45, ease: 'power2.out' })
        .to(S, { swell: 1, duration: 0.9, ease: 'power2.inOut' })
        .to(S, { labels: 1, duration: 0.7, ease: 'power1.out' }, 0.2);
    }
    function open() {
      if (!S.closed) return;
      S.closed = false;
      sticky.classList.remove('is-closed', 'is-said');
      if (breathe) breathe.kill();
      S.hover = S.picked = -1;
      showCard(-1);
      breathe = gsap
        .timeline()
        .to(S, { swell: 1, labels: 0, duration: 0.3 })
        .to(S, { spin: Math.round(S.spin / 360) * 360, fast: Math.round(S.fast / 360) * 360, duration: 0.5, ease: 'power2.out' }, 0);
    }

    function tick(time, deltaMs) {
      if (S.closed && hot() < 0 && !reduced()) S.spin += (deltaMs / 1000) * (360 / TURN_SECONDS);
      render();
    }

    // ---------- The stops' cards ----------
    function showCard(k) {
      if (k < 0) {
        card.innerHTML = `<p class="s9-card-hint">${HINT}</p>`;
        card.style.removeProperty('--c');
      } else {
        const s = SEGMENTS[k];
        card.innerHTML = `<h3 class="s9-card-title">${esc(s.name)}</h3><p>${esc(s.text)}</p>`;
        card.style.setProperty('--c', s.color);
      }
      labelButtons.forEach((b, n) => b.classList.toggle('is-hot', n === k));
    }
    const setHover = (k) => {
      if (!S.closed) return;
      S.hover = k;
      showCard(hot());
      if (!scrub) render(); // reduced motion: no ticker running
    };
    const pick = (k) => {
      if (!S.closed) return;
      S.picked = S.picked === k ? -1 : k;
      showCard(hot());
      if (!scrub) render();
    };
    segs.forEach((p, k) => {
      p.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && setHover(k));
      p.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && setHover(-1));
      p.addEventListener('click', () => pick(k));
    });
    labelButtons.forEach((b, k) => {
      b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && setHover(k));
      b.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && setHover(-1));
      b.addEventListener('focus', () => setHover(k));
      b.addEventListener('blur', () => setHover(-1));
      b.addEventListener('click', () => pick(k));
    });

    // ---------- Pull her chain: one fast turn, then her closing line ----------
    pull.addEventListener('click', () => {
      big.el.classList.remove('is-pulled');
      void big.el.getBoundingClientRect();
      big.el.classList.add('is-pulled');
      setTimeout(() => big.el.classList.remove('is-pulled'), 450);
      const say = () => sticky.classList.add('is-said');
      if (reduced() || !S.closed) return say();
      gsap.to(S, { fast: S.fast + 360, duration: 1.4, ease: 'power3.inOut', onComplete: say });
    });

    // ---------- Scroll: GSAP ScrollTrigger scrubs steps 1–4 and pins the section ----------
    let scrub = null;
    function setup() {
      measure();
      if (reduced() || !window.gsap || !window.ScrollTrigger) {
        // the closed ring straight away: no zoom, no turning, labels showing
        S.q = 1;
        S.spin = S.fast = 0;
        S.swell = 1;
        S.labels = 1;
        S.closed = true;
        sticky.classList.add('is-closed');
        render();
        return;
      }
      gsap.registerPlugin(ScrollTrigger);
      S.q = 0;
      scrub = gsap.to(S, {
        q: 1,
        ease: 'none',
        onUpdate: () => (S.q >= 0.85 ? close() : open()),
        scrollTrigger: {
          trigger: loop,
          start: 'top top',
          end: () => '+=' + Math.round(window.innerHeight * 3.2),
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onRefresh: measure,
        },
      });
      gsap.ticker.add(tick);
    }
    function teardown() {
      if (scrub) {
        scrub.scrollTrigger.kill(true);
        scrub.kill();
        scrub = null;
      }
      if (window.gsap) gsap.ticker.remove(tick);
      if (breathe) breathe.kill();
      S.closed = false;
      sticky.classList.remove('is-closed', 'is-said');
    }

    showCard(-1);
    setup();
    window.addEventListener('resize', () => {
      measure();
      render();
    });
    phone.addEventListener('change', () => {
      measure();
      render();
    });
    window.addEventListener('load', () => window.ScrollTrigger && ScrollTrigger.refresh());
    new MutationObserver(() => {
      teardown();
      setup();
    }).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();

/* ===== assets/js/scenes/scene9-ways.js ===== */
/*
  Scene 9, after the loop: Three ways the loop closes.
  Each card is one Life's Principles family (Biomimicry 3.8); its sub-principles
  are chips (solid lime: strong already; dashed: what we're strengthening), each
  with one line on how Handover does it. The words are in index.html; this file
  draws the three pictures and plays the entrances.

  Pictures (flat airbrush shapes, colours from tokens.css):
    01  a chain of hands of different skin tones passing Lumi along
    02  a small sprout growing out of the drop-off desk's iPad (Scene 8)
    03  the small cobalt car on one short, looping road (it drives round; CSS)

  Motion (GSAP ScrollTrigger, plays once as each part comes into view):
    Card 01 first: the four "Who's in the loop" rows slide in one by one, then
    their dots join into a small ring by the label. Then cards 02 and 03 together.
    In every card the chips pop in one by one (back.out, 0.08 s apart): solid
    first, then dashed, whose outlines draw themselves round the chip; then the
    "how" lines fade in.
  Reduced motion: everything shows at once, and the car stays parked.
*/
(function () {
  const TL = (window.TL = window.TL || {});
  const mix = (a, b, p) => `color-mix(in srgb, ${a}, ${b} ${p}%)`;

  // ---------- 01 · hands passing Lumi along ----------
  const SKIN = [
    mix('var(--brown)', 'var(--burnt-orange)', 38),
    mix('var(--glow)', 'var(--mint-light)', 52),
    mix('var(--burnt-orange)', 'var(--brown)', 22),
    mix('var(--glow)', 'var(--burnt-orange)', 45),
  ];
  const SLEEVE = ['var(--cobalt)', 'var(--lime)', 'var(--haze-deep)', 'var(--coral)'];
  // x, wrist height, tilt (degrees): palms up, each one reaching towards the next
  const HANDS = [[92, 238, 14], [232, 206, 8], [372, 196, -6], [512, 228, -14]];
  const hand = ([x, y, r], i) => `
      <g transform="translate(${x} ${y}) rotate(${r})">
        <rect x="-27" y="4" width="54" height="220" rx="24" style="fill:${SLEEVE[i]}"/>
        <rect x="-21" y="-12" width="42" height="30" rx="15" style="fill:${SKIN[i]}"/>
        <path style="fill:${SKIN[i]}" d="M-60 -12 C-58 22 58 22 60 -12 C36 -2 -36 -2 -60 -12 Z"/>
        <ellipse cx="58" cy="-18" rx="11" ry="15" style="fill:${SKIN[i]}"/>
        <ellipse cx="-54" cy="-20" rx="10" ry="13" style="fill:${SKIN[i]}"/>
      </g>`;
  const HANDS_ART = `<svg viewBox="0 0 600 340" aria-hidden="true">
      <path d="M150 170 C190 110 260 100 310 130" style="fill:none;stroke:var(--haze-deep)" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
      <path d="M440 140 C480 120 520 140 540 180" style="fill:none;stroke:var(--haze-deep)" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round" opacity=".6"/>
      <g filter="url(#lumi-tl-soft)">${HANDS.map(hand).join('')}</g>
    </svg>`;

  // ---------- 02 · a sprout from the iPad ----------
  const SPROUT_ART = `<svg viewBox="0 0 400 300" aria-hidden="true">
      <g filter="url(#lumi-tl-soft)">
        <rect x="80" y="128" width="240" height="160" rx="20" style="fill:var(--brown)"/>
        <rect x="93" y="141" width="214" height="134" rx="9" style="fill:var(--paper-warm)"/>
        <rect x="108" y="156" width="60" height="104" rx="6" style="fill:${mix('var(--lime)', 'var(--paper-warm)', 55)}"/>
        <rect x="182" y="160" width="106" height="10" rx="5" style="fill:${mix('var(--brown)', 'var(--paper-warm)', 70)}"/>
        <rect x="182" y="180" width="80" height="8" rx="4" style="fill:${mix('var(--brown)', 'var(--paper-warm)', 82)}"/>
        <rect x="182" y="232" width="106" height="24" rx="12" style="fill:var(--brown)"/>
      </g>
      <g class="s9-sprout" filter="url(#lumi-tl-soft)">
        <path d="M200 146 C200 110 196 86 204 52" style="fill:none;stroke:${mix('var(--lime)', 'black', 30)}" stroke-width="9" stroke-linecap="round"/>
        <path style="fill:var(--lime)" d="M202 92 C170 98 140 80 132 52 C166 46 194 62 202 92 Z"/>
        <path style="fill:${mix('var(--lime)', 'black', 18)}" d="M204 66 C214 36 246 20 274 26 C268 58 238 72 204 66 Z"/>
        <ellipse cx="200" cy="146" rx="22" ry="6" style="fill:${mix('var(--burnt-orange)', 'var(--brown)', 40)}"/>
      </g>
    </svg>`;

  // ---------- 03 · the car on a short loop ----------
  const ROAD = mix('var(--brown)', 'var(--mint)', 58);
  const ROAD_ART = `<svg viewBox="0 0 400 300" aria-hidden="true">
      <g filter="url(#lumi-tl-soft)">
        <circle cx="200" cy="150" r="104" style="fill:none;stroke:${ROAD}" stroke-width="46"/>
        <circle cx="200" cy="150" r="78" style="fill:${mix('var(--lime)', 'var(--mint)', 45)}"/>
        <rect x="146" y="128" width="40" height="40" rx="4" style="fill:var(--coral)"/>
        <path style="fill:var(--deep-red)" d="M140 132 L166 108 L192 132 Z"/>
        <rect x="216" y="122" width="44" height="46" rx="6" style="fill:var(--cyan)"/>
        <rect x="230" y="138" width="16" height="30" rx="8" style="fill:var(--mint-light)"/>
      </g>
      <circle cx="200" cy="150" r="104" style="fill:none;stroke:var(--mint-light)" stroke-width="3" stroke-dasharray="12 12" opacity=".8"/>
      <g class="s9-car-orbit">
        <g transform="translate(200 46)" filter="url(#lumi-tl-soft)">
          <path style="fill:var(--cobalt)" d="M-34 6 C-34 -4 -28 -8 -18 -9 L-12 -20 C-9 -25 -4 -27 2 -27 L14 -27 C20 -27 24 -24 27 -18 L31 -9 C36 -8 36 -2 36 6 C36 10 33 12 29 12 L-30 12 C-33 12 -34 10 -34 6 Z"/>
          <path style="fill:var(--cyan-light)" d="M-8 -11 L-4 -21 L10 -21 L13 -11 Z M17 -11 L14 -21 L20 -21 L25 -11 Z"/>
          <circle cx="-18" cy="12" r="8" style="fill:var(--brown)"/>
          <circle cx="20" cy="12" r="8" style="fill:var(--brown)"/>
        </g>
      </g>
    </svg>`;

  // the four coloured dots, joining into a ring (the dots sit on the ring's circle, one per quarter)
  const RING_COLORS = ['var(--coral)', 'var(--cobalt)', 'var(--magenta)', 'var(--lime)'];
  const RING = `<svg viewBox="-20 -20 40 40" aria-hidden="true">
      ${RING_COLORS.map((c, i) => {
        const a0 = (i * Math.PI) / 2 - Math.PI / 2, a1 = a0 + Math.PI / 2;
        const p = (a) => `${(14 * Math.cos(a)).toFixed(2)} ${(14 * Math.sin(a)).toFixed(2)}`;
        return `<path class="s9-ring-arc" d="M${p(a0)} A14 14 0 0 1 ${p(a1)}" pathLength="1" style="fill:none;stroke:${c}" stroke-width="4" stroke-linecap="round"/>`;
      }).join('')}
      ${RING_COLORS.map((c, i) => {
        const a = (i * Math.PI) / 2 - Math.PI / 2;
        return `<circle class="s9-ring-dot" cx="${(14 * Math.cos(a)).toFixed(2)}" cy="${(14 * Math.sin(a)).toFixed(2)}" r="4.5" style="fill:${c}"/>`;
      }).join('')}
    </svg>`;

  function start() {
    const ways = chapter.querySelector('.s9-ways');
    if (!ways) return;
    const q = (sel, root = ways) => root.querySelector(sel);
    const qa = (sel, root = ways) => [...root.querySelectorAll(sel)];

    q('.s9-way-art--hands').innerHTML = HANDS_ART + '<div class="s9-hands-lumi"></div>';
    q('.s9-hands-lumi').appendChild(TL.createLumi({ mood: 'happy', decorative: true }).el);
    q('.s9-way-art--sprout').innerHTML = SPROUT_ART;
    q('.s9-way-art--road').innerHTML = ROAD_ART;
    q('.s9-who-ring').innerHTML = RING;

    const feature = q('.s9-way--feature');
    const others = qa('.s9-way:not(.s9-way--feature)');
    const reduced = () => chapter.dataset.motion === 'reduced';

    let tls = [];
    function teardown() {
      tls.forEach((t) => {
        if (t.scrollTrigger) t.scrollTrigger.kill();
        t.progress(1).kill();
      });
      tls = [];
      // everything showing, as in reduced motion
      if (window.gsap) gsap.set(qa('.s9-who-list li, .s9-ring-dot, .s9-ring-arc, .s9-pc-chip, .s9-pc-how, .s9-sprout, .s9-way, .s9-way-says'), { clearProps: 'all' });
    }

    // the chips of one card: solid first, then dashed (their outline draws round), then the how lines
    function chips(tl, card, at) {
      const strong = qa('.s9-pc--strong .s9-pc-chip', card);
      const grow = qa('.s9-pc--grow .s9-pc-chip', card);
      const order = [...strong, ...grow];
      tl.fromTo(order, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.45, ease: 'back.out(2.2)', stagger: 0.08 }, at);
      if (grow.length) {
        const growAt = at + strong.length * 0.08;
        tl.fromTo(grow, { '--draw': '0deg' }, { '--draw': '360deg', duration: 0.6, ease: 'power1.inOut', stagger: 0.08 }, growAt + 0.1);
      }
      tl.fromTo(qa('.s9-pc-how', card), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out', stagger: 0.05 }, at + order.length * 0.08 + 0.55);
      return tl;
    }

    function setup() {
      if (reduced() || !window.gsap || !window.ScrollTrigger) return;
      gsap.registerPlugin(ScrollTrigger);

      // 01: the card, the rows one by one, the dots joining into a ring, the chips
      const t1 = gsap.timeline({ scrollTrigger: { trigger: feature, start: 'top 75%', once: true } });
      t1.fromTo(feature, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .fromTo(q('.s9-way-says', feature), { scale: 0.8, autoAlpha: 0, transformOrigin: '0% 100%' }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' }, 0.5)
        .fromTo(qa('.s9-who-list li', feature), { x: -24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', stagger: 0.15 }, 0.4);
      const dots = qa('.s9-ring-dot', feature);
      // the dots start stacked in a column, like the list's dots, then take their places on the ring
      t1.fromTo(dots, { x: (k) => -Number(dots[k].getAttribute('cx')), y: (k) => -14 + k * 9.3 - Number(dots[k].getAttribute('cy')), autoAlpha: 0 },
        { x: 0, y: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.inOut', stagger: 0.05 }, 1.1)
        .fromTo(qa('.s9-ring-arc', feature), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.4, ease: 'power1.inOut' }, 1.6);
      chips(t1, feature, 1.5);
      tls.push(t1);

      // 02 and 03 together
      const t2 = gsap.timeline({ scrollTrigger: { trigger: others[0], start: 'top 80%', once: true } });
      t2.fromTo(others, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .fromTo(qa('.s9-sprout', others[0]), { scaleY: 0.1, scaleX: 0.6, transformOrigin: '50% 100%', autoAlpha: 0 }, { scaleY: 1, scaleX: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
      others.forEach((card) => chips(t2, card, 0.6));
      tls.push(t2);
    }

    setup();
    new MutationObserver(() => {
      teardown();
      setup();
    }).observe(chapter, { attributes: true, attributeFilter: ['data-motion'] });
  }

  (TL.scenes = TL.scenes || []).push(start);
})();


/* ===== main.js ===== */
/*
  Starts the page: draws Lumi and the objects, then runs each scene's script.
  Each scene file in assets/js/scenes/ adds its start function to TL.scenes.
*/
(function () {
  const TL = window.TL;
  TL.mountLumis();
  TL.mountObjects();
  (TL.scenes || []).forEach((start) => start());
})();


/* ===== Combined page: pin positions ===== */
(function () {
  // The Handover sits above Lumi: measure the pins again once fonts and images are in.
  const loaded = document.readyState === 'complete' ? Promise.resolve()
    : new Promise((r) => window.addEventListener('load', r, { once: true }));
  Promise.all([document.fonts ? document.fonts.ready : null, loaded]).then(() => window.ScrollTrigger && ScrollTrigger.refresh());

})();
})();
