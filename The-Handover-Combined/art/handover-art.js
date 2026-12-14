/*
  The Handover's illustrations, redrawn in Lumi's style (see the Lumi style guide, section 3):
  - each object is 2 to 5 flat, rounded, slightly wobbly shapes, no outlines
  - light comes from inside the shape as a soft gradient, never a drop shadow
  - colours only from the tokens in story.css :root (the same values as Lumi's tokens.css)
  - grain and soft edges from Lumi's SVG filters (lumi-tl-soft, lumi-tl-clay)

  The page keeps the original <img> art as a fallback. When this script runs it swaps
  each illustration for its drawing, with the same aspect ratio, class and description,
  so layout and scroll motion in story.css stay the same.
  The interview portraits are photos of real people and are not redrawn.
*/
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const v = (n) => `var(--${n})`;
  const mix = (a, b, pct) => `color-mix(in srgb, ${a}, ${b} ${pct}%)`;
  const lighter = (c, pct = 35) => mix(c, 'white', pct);
  const darker = (c, pct = 20) => mix(c, 'black', pct);
  const KRAFT = mix(v('burnt-orange'), v('mint-light'), 45);
  const SKIN = [mix(v('glow'), v('burnt-orange'), 45), mix(v('brown'), v('burnt-orange'), 38), mix(v('glow'), v('mint-light'), 52)];
  const JUMPER = v('cyan');
  const CHECK = v('cyan-light');
  const RIB = v('cobalt');
  const SOFT = 'url(#lumi-tl-soft)';
  const CLAY = 'url(#lumi-tl-clay)';
  const s = (c) => `style="fill:${c}"`;
  let count = 0;

  // soft light from inside: lighter where the light is, deeper on the far side
  const light = (id, color, { dir = 'diagonal', from = 35, to = 15 } = {}) => {
    const d = { diagonal: 'x1="0.2" y1="0" x2="0.8" y2="1"', vertical: 'x1="0" y1="0" x2="0" y2="1"' }[dir];
    return `<linearGradient id="${id}" ${d}>
      <stop offset="0" style="stop-color:${lighter(color, from)}"/>
      <stop offset="0.55" style="stop-color:${color}"/>
      <stop offset="1" style="stop-color:${darker(color, to)}"/></linearGradient>`;
  };
  // the jumper's checks: soft rounded squares, tilted
  const checks = (id, size = 24, rot = -14) => `<pattern id="${id}" width="${size * 2}" height="${size * 2}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})">
      <rect width="${size * 2}" height="${size * 2}" ${s(JUMPER)}/>
      <rect width="${size}" height="${size}" rx="2" ${s(CHECK)}/>
      <rect x="${size}" y="${size}" width="${size}" height="${size}" rx="2" ${s(CHECK)}/></pattern>`;
  // a big soft hand on its sleeve. Local axes: the wrist at 0,0, the fingers point left (-x),
  // the sleeve runs right (+x). Place it with translate + rotate.
  const arm = (skin, sleeve) => `
      <rect x="18" y="-25" width="300" height="50" rx="24" ${s(sleeve)}/>
      <rect x="-8" y="-17" width="40" height="34" rx="15" ${s(skin)}/>
      <path ${s(skin)} d="M2 -18 C-28 -25 -64 -21 -86 -11 C-95 -5 -95 6 -86 11 C-64 19 -28 21 2 18 Z"/>
      <ellipse cx="-26" cy="-20" rx="17" ry="8" transform="rotate(-28 -26 -20)" ${s(skin)}/>`;
  // a fist round a handle
  const fist = (skin, sleeve) => `
      <rect x="10" y="-24" width="300" height="48" rx="23" ${s(sleeve)}/>
      <ellipse cx="0" cy="0" rx="26" ry="21" ${s(skin)}/>
      <ellipse cx="-14" cy="10" rx="10" ry="12" ${s(skin)}/>`;

  const ART = {
    // the jumper drops into an open donation box
    'jumper-to-donate': {
      box: '0 0 400 400',
      draw: (id) => `
        <defs>${light(id + 'k', KRAFT, { dir: 'vertical', from: 22 })}${checks(id + 'c')}</defs>
        <g filter="${SOFT}">
          <g transform="translate(286 92) rotate(-40)">${arm(SKIN[0], v('haze-deep'))}</g>
        </g>
        <g filter="${CLAY}">
          <path ${s(lighter(KRAFT, 25))} d="M84 272 L46 236 L152 232 L176 272 Z"/>
          <path ${s(darker(KRAFT, 14))} d="M316 272 L358 240 L246 232 L224 272 Z"/>
        </g>
        <g filter="${SOFT}" transform="rotate(-9 200 182)">
          <rect x="112" y="122" width="176" height="112" rx="28" fill="url(#${id}c)"/>
          <rect x="112" y="206" width="176" height="28" rx="13" ${s(RIB)}/>
          <ellipse cx="200" cy="124" rx="46" ry="15" ${s(RIB)}/>
          <ellipse cx="200" cy="122" rx="30" ry="8" ${s(mix(JUMPER, v('brown'), 45))}/>
        </g>
        <g filter="${SOFT}">
          <ellipse cx="96" cy="150" rx="6" ry="5.5" ${s(v('lime'))}/>
          <ellipse cx="318" cy="200" rx="5" ry="4.6" ${s(v('lime'))}/>
          <ellipse cx="330" cy="176" rx="3.4" ry="3" ${s(v('lime'))}/>
        </g>
        <g filter="${CLAY}">
          <path fill="url(#${id}k)" d="M82 268 L318 268 L308 386 L92 388 Z"/>
          <path ${s(lighter(KRAFT, 12))} d="M82 268 L36 306 L126 312 L166 270 Z"/>
          <path ${s(darker(KRAFT, 6))} d="M318 268 L364 304 L276 312 L236 270 Z"/>
          <rect x="146" y="324" width="108" height="34" rx="7" ${s(v('mint-light'))}/>
        </g>
        <text x="200" y="348" text-anchor="middle" style="fill:${v('brown')};font:700 21px ${v('font-hand')};letter-spacing:1px">DONATION</text>`,
    },

    // a donor's hand holds the bag out; a worker's open hand waits across the counter
    'handover-counter': {
      box: '0 0 500 240',
      draw: (id) => `
        <defs>${light(id + 't', mix(KRAFT, v('mint-light'), 30), { dir: 'vertical', from: 20, to: 10 })}${light(id + 'b', v('mint-light'), { from: 10, to: 12 })}${checks(id + 'c', 18)}</defs>
        <g filter="${CLAY}">
          <path fill="url(#${id}t)" d="M-6 176 C120 168 380 154 506 150 L506 246 L-6 246 Z"/>
          <path ${s(v('vermilion'))} d="M384 190 L446 182 L454 206 L392 214 Z"/>
        </g>
        <g filter="${SOFT}">
          <path ${s(darker(v('mint-light'), 14))} d="M182 96 C178 26 262 22 260 96 L246 96 C248 44 196 44 196 96 Z"/>
          <path fill="url(#${id}c)" d="M162 104 C170 70 284 66 294 104 Z"/>
          <ellipse cx="226" cy="84" rx="34" ry="9" ${s(RIB)}/>
          <path fill="url(#${id}b)" d="M150 96 C144 140 150 178 164 198 L292 198 C306 178 312 140 304 96 C268 108 190 108 150 96 Z"/>
          <g transform="translate(220 30) rotate(196)">${fist(SKIN[0], v('haze-deep'))}</g>
          <g transform="translate(412 112) rotate(-10)">${arm(SKIN[1], RIB)}</g>
        </g>`,
    },

    // the jumper on a hanger with a price tag, travelling through the shop
    'jumper-at-the-shop': {
      box: '0 0 423 300',
      draw: (id) => `
        <defs>${checks(id + 'c', 22)}</defs>
        <g filter="${SOFT}">
          <path d="M210 64 C210 50 222 46 222 34 C222 18 198 18 197 34" style="fill:none;stroke:${KRAFT};stroke-width:7;stroke-linecap:round"/>
          <path ${s(KRAFT)} d="M118 96 L210 58 L304 96 L296 106 L210 72 L126 106 Z"/>
          <path fill="url(#${id}c)" d="M140 94 C98 112 80 176 70 240 L110 248 C118 192 130 152 152 130 Z"/>
          <path fill="url(#${id}c)" d="M282 94 C324 112 342 176 352 240 L312 248 C304 192 292 152 270 130 Z"/>
          <path fill="url(#${id}c)" d="M140 92 C178 80 244 80 282 92 L294 248 C250 260 172 260 128 248 Z"/>
          <path ${s(RIB)} d="M128 238 C170 250 252 250 294 238 L296 262 C252 274 170 274 126 262 Z"/>
          <path ${s(RIB)} d="M178 86 C194 102 228 102 244 86 C232 80 190 80 178 86 Z"/>
          <ellipse cx="90" cy="246" rx="22" ry="11" ${s(RIB)}/>
          <ellipse cx="332" cy="246" rx="22" ry="11" ${s(RIB)}/>
        </g>
        <g filter="${CLAY}">
          <path ${s(v('vermilion'))} d="M332 136 L384 146 L376 232 L322 224 Z"/>
          <ellipse cx="352" cy="154" rx="5" ry="5.4" ${s(v('mint-light'))}/>
        </g>`,
    },

    // the reef's cleaning station: a cleaner wrasse at a big fish's mouth, three fish waiting
    'cleaning-station': {
      box: '0 0 400 200',
      draw: (id) => {
        const fish = (x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})">
            <path ${s(v('lime'))} d="M-15 0 C-6 -9 9 -9 15 0 C9 9 -6 9 -15 0 Z"/>
            <path ${s(darker(v('lime'), 18))} d="M-12 0 L-23 -8 L-22 8 Z"/>
            <ellipse cx="8" cy="-1.5" rx="2" ry="2.2" ${s(v('brown'))}/></g>`;
        return `
        <defs>${light(id + 'f', v('vermilion'), { from: 30, to: 10 })}</defs>
        <g filter="${SOFT}">
          <ellipse cx="200" cy="214" rx="240" ry="20" ${s(mix(KRAFT, v('mint-light'), 35))}/>
          <path ${s(mix(v('lime'), v('cobalt'), 45))} d="M16 200 C8 150 34 112 18 58 C42 100 38 150 44 200 Z"/>
          <path ${s(v('lime'))} d="M44 200 C40 168 54 140 46 108 C62 138 60 172 60 200 Z"/>
          <path ${s(mix(v('lime'), v('cobalt'), 45))} d="M378 200 C370 162 392 130 380 88 C400 124 402 170 398 200 Z"/>
          <path ${s(v('vermilion'))} d="M66 200 C62 178 76 172 74 156 C86 160 84 176 92 176 C92 162 104 156 110 166 C104 180 100 190 106 200 Z"/>
          <path ${s(v('haze-deep'))} d="M318 200 C314 180 328 172 324 158 C336 160 336 176 344 176 C344 164 356 160 360 170 C354 182 352 194 356 200 Z"/>
          <g transform="translate(290 112) scale(1.22) translate(-290 -112)">
          <path ${s(v('cobalt'))} d="M240 68 C258 34 302 34 320 72 Z"/>
          <path ${s(v('haze-deep'))} d="M346 110 L392 70 C382 100 382 124 392 152 Z"/>
          <path fill="url(#${id}f)" d="M196 118 C210 70 272 52 322 74 C342 84 352 100 356 110 C352 124 342 136 322 146 C272 168 212 158 196 118 Z"/>
          <path ${s(v('haze-deep'))} d="M262 124 C276 112 298 116 306 134 C288 138 272 136 262 124 Z"/>
          <ellipse cx="224" cy="106" rx="7.5" ry="8" ${s(v('mint-light'))}/>
          <ellipse cx="222" cy="106" rx="3.6" ry="3.8" ${s(v('brown'))}/>
          <g transform="translate(212 138) rotate(-14)">
            <path ${s(v('cyan'))} d="M-30 0 C-18 -9 18 -9 30 0 C18 9 -18 9 -30 0 Z"/>
            <path ${s(v('brown'))} d="M-26 -0.5 C-10 -3 12 -3 28 -0.5 L28 2.5 C12 1 -10 1 -26 3 Z"/>
            <path ${s(v('cyan'))} d="M27 0 L40 -8 L39 8 Z"/>
          </g>
          </g>
          ${fish(86, 92, 1.35)}${fish(128, 112, 1.2)}${fish(90, 130, 1.3)}
          <ellipse cx="168" cy="62" rx="5" ry="5.4" ${s(v('mint-light'))} opacity=".85"/>
          <ellipse cx="176" cy="44" rx="3.8" ry="4" ${s(v('mint-light'))} opacity=".75"/>
          <ellipse cx="164" cy="30" rx="3" ry="3.2" ${s(v('mint-light'))} opacity=".6"/>
        </g>`;
      },
    },

    // hands stitch a patch onto the jumper; Isola's handmade tag rests on it
    'jumper-at-the-workshop': {
      box: '0 0 400 221',
      draw: (id) => `
        <defs>${checks(id + 'c', 20, -20)}</defs>
        <g filter="${SOFT}">
          <path ${s(mix(v('lavender'), v('haze-deep'), 45))} d="M-6 130 C90 104 300 96 406 112 L406 226 L-6 226 Z"/>
          <path fill="url(#${id}c)" d="M118 156 C138 74 262 30 366 40 C404 82 404 160 384 204 C300 216 176 214 118 156 Z"/>
          <path ${s(RIB)} d="M314 44 C330 64 366 66 382 52 C370 38 330 34 314 44 Z"/>
          <path ${s(RIB)} d="M118 156 C176 214 300 216 384 204 L382 220 C296 232 168 230 108 170 Z"/>
        </g>
        <g filter="${CLAY}">
          <path ${s(v('vermilion'))} d="M156 128 L218 118 L226 172 L164 182 Z"/>
          <path ${s(v('mint-light'))} d="M298 112 L338 104 L350 140 L310 148 L294 130 Z"/>
          <ellipse cx="303" cy="128" rx="3.4" ry="3.6" ${s(mix(v('lavender'), v('haze-deep'), 45))}/>
        </g>
        <path d="M160 132 L220 122 L226 168" style="fill:none;stroke:${v('mint-light')};stroke-width:2.6;stroke-dasharray:3 6;stroke-linecap:round"/>
        <path d="M148 104 C172 70 220 80 214 120" style="fill:none;stroke:${v('vermilion')};stroke-width:2.4;stroke-linecap:round"/>
        <g filter="${SOFT}">
          <rect x="132" y="70" width="4" height="40" rx="2" transform="rotate(-32 134 90)" ${s(v('dim'))}/>
          <g transform="translate(118 70) rotate(200)">${fist(SKIN[2], v('lime'))}</g>
          <g transform="translate(124 178) rotate(165)">${fist(SKIN[2], v('lime'))}</g>
          <rect x="282" y="176" width="34" height="30" rx="7" ${s(v('vermilion'))}/>
          <rect x="277" y="171" width="44" height="8" rx="3.5" ${s(KRAFT)}/>
          <rect x="277" y="203" width="44" height="8" rx="3.5" ${s(KRAFT)}/>
        </g>`,
    },
  };

  function draw(img) {
    const name = (img.getAttribute('src') || '').replace(/^.*\//, '').replace(/\.\w+$/, '');
    const art = ART[name];
    if (!art) return;
    const id = 'ha' + ++count + '-';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', art.box);
    svg.setAttribute('width', img.getAttribute('width'));
    svg.setAttribute('height', img.getAttribute('height'));
    svg.setAttribute('class', ('ha-art ha-art--' + name + ' ' + (img.getAttribute('class') || '')).trim());
    svg.setAttribute('focusable', 'false');
    // keep each picture's own description; the jumper is now blue
    const label = (img.getAttribute('alt') || '').replace(/\bgreen checked\b/g, 'blue checked');
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = art.draw(id);
    img.replaceWith(svg);
  }

  // the filters live in Lumi's chapter (lumi/inline.js); without them, keep the original art
  if (!document.getElementById('lumi-tl-soft')) return;
  document.querySelectorAll('main > :not(#lumi) img[src^="art/"]').forEach(draw);
})();
