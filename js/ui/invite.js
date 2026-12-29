/* The owl and the letter: how people find The Query Spellbook (/sql-game).
 * An owl waits in the corner with a glowing sealed letter. Clicking it unfolds the letter; its button opens the game.
 * It waits until the tour or any dialog is closed and nobody is typing. It stays on every page until the visitor
 * has opened the game or sent the owl away (localStorage svs-game-invite = done).
 * All drawings and words are our own and belong to the game's story (Tablewick Tower, the Moon Lantern).
 * Loaded by index.html, sql-explainer.html and the pages made by tools/build-guides.js. */
(function () {
  'use strict';
  const KEY = 'svs-game-invite';
  let ls; try { ls = window.localStorage; if (ls.getItem(KEY) === 'done') return; } catch (e) { return; }
  if (/\/(privacy|terms|contact|interview)(\.html)?$/.test(location.pathname) || document.documentElement.hasAttribute('data-lost')) return;
  const done = () => { try { ls.setItem(KEY, 'done'); } catch (e) { /* storage is full or blocked */ } };
  const here = document.currentScript, base = here && here.src ? here.src.replace(/js\/ui\/invite\.js.*$/, '') : '/', GAME = base + 'sql-game';
  const font = (n, w, f) => '@font-face{font-family:' + n + ';font-weight:' + w + ';font-display:swap;src:url(' + base + 'vendor/fonts/' + f + '.woff2) format("woff2")}';

  const css = font('Gotisch', 600, 'grenze-gotisch-latin-600-normal') + font('Grenze', 400, 'grenze-latin-400-normal') + font('Grenze', 600, 'grenze-latin-600-normal') + `
.gl{position:fixed;left:22px;bottom:14px;z-index:65;width:164px;animation:gl-in 1.1s cubic-bezier(.2,.9,.25,1.1)}
.gl .open-it{position:relative;display:block;width:100%;padding:0;border:0;background:none;cursor:pointer;text-align:center;border-radius:14px}
.gl .open-it::before{content:"";position:absolute;left:-30px;right:-30px;top:-10px;bottom:0;border-radius:50%;background:radial-gradient(closest-side,rgba(255,196,84,.8),rgba(255,170,54,.3) 55%,transparent);animation:gl-glow 2.8s ease-in-out infinite;pointer-events:none}
.gl svg{position:relative;display:block;width:100%;height:auto;overflow:visible;transition:transform .25s}
.gl .open-it:hover svg{transform:translateY(-4px) rotate(-1.5deg)}
.gl .cap{position:relative;display:inline-block;margin-top:2px;padding:5px 12px 7px;border-radius:9px;background:#10152a;border:1px solid #f6bf4f99;color:#f6d488;font:600 19px/1 Gotisch,Georgia,serif;white-space:nowrap}
.gl .cap small{display:block;margin-top:4px;color:#e9edf7;font:500 12.5px/1.2 Inter,"Segoe UI",system-ui,sans-serif}
.gl .away{position:absolute;right:-12px;top:22px;width:32px;height:32px;border-radius:50%;border:1px solid #f6bf4f99;background:#10152a;color:#e9edf7;font:400 18px/1 system-ui,sans-serif;padding:0;cursor:pointer}
.gl .away:hover{background:#2a3355}.gl :focus-visible{outline:3px solid #f6bf4f;outline-offset:3px}
.gl .lids{opacity:0;animation:gl-blink 5s infinite}
@keyframes gl-blink{0%,94%{opacity:0}95%,98%{opacity:1}99%{opacity:0}}
@keyframes gl-in{0%{opacity:0;transform:translate(-120px,-160px) rotate(-16deg)}40%{opacity:1}}
@keyframes gl-glow{50%{opacity:.5;transform:scale(.92)}}
@media (min-width:761px) and (max-height:720px){.gl{width:76px;bottom:4px;left:42px}.gl .cap{font-size:0;padding:4px 7px 5px;margin:0 -30px}.gl .cap small{margin:0;font-size:12px}.gl .away{top:0;right:-22px}}
@media (max-width:760px){.gl{left:24px;width:98px;bottom:calc(64px + env(safe-area-inset-bottom))}.gl .cap{font-size:15.5px;padding:3px 6px 5px;margin:2px -14px 0}.gl .cap small{margin-top:2px;font-size:11.5px}.gl .away{top:6px}}
@media (max-width:760px) and (max-height:700px){.gl{width:60px;left:auto;right:38px}.gl .cap{display:none}.gl .away{right:auto;left:-26px;top:-4px}}

.gm{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:16px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,rgba(43,33,58,.93),rgba(8,10,24,.97));animation:gm-dim .4s}
.gm .candle{position:absolute;width:26px;animation:gm-float 5s ease-in-out infinite alternate;pointer-events:none}
.gm .candle::before{content:"";position:absolute;left:-52px;top:-58px;width:130px;height:130px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,190,80,.42),transparent)}
.gm .candle svg{position:relative;display:block;width:100%}
.gm .sheet{position:relative;width:min(560px,100%);max-height:calc(100vh - 32px);display:flex;filter:drop-shadow(0 24px 40px rgba(0,0,0,.6));animation:gm-unfold .9s cubic-bezier(.2,.8,.2,1);transform-origin:50% 42%}
.gm .skin{position:absolute;inset:0;border-radius:4px;filter:url(#gm-torn);background:linear-gradient(transparent 32.7%,rgba(110,70,20,.13) 33%,rgba(255,250,225,.3) 33.4%,transparent 34.500%,transparent 65.700%,rgba(110,70,20,.13) 66%,rgba(255,250,225,.3) 66.400%,transparent 67.500%),radial-gradient(circle at 12% 88%,rgba(120,72,20,.35),transparent 24%),radial-gradient(circle at 90% 8%,rgba(120,72,20,.3),transparent 20%),radial-gradient(ellipse at center,#f6e6bd 45%,#e3c488 82%,#a87436 100%)}
.gm .words{position:relative;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#a87436 transparent;width:100%;padding:34px 46px 30px;color:#2b1c10;font:400 20px/1.36 Grenze,Georgia,serif;text-align:left}
.gm .crest{display:block;width:58px;margin:0 auto 4px}
.gm h2{margin:0;text-align:center;font:600 38px/1 Gotisch,Georgia,serif;color:#2b1c10;letter-spacing:0}
.gm .motto{margin:4px 0 16px;text-align:center;font-size:17px;color:#5b3d1c;max-width:none}
.gm p{margin:0 0 11px;max-width:none;color:inherit}
.gm .sign{margin:4px 0 16px;font:600 27px/1.05 Gotisch,Georgia,serif;color:#1d3b4f}
.gm .sign small{display:block;font:400 17px/1.2 Grenze,Georgia,serif;color:#5b3d1c}
.gm .acts{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
.gm .acts a{display:inline-flex;align-items:center;min-height:50px;padding:0 24px 3px;border-radius:10px;background:#8d1c2b;color:#ffeec4;text-decoration:none;font:600 25px/1 Gotisch,Georgia,serif;box-shadow:inset 0 0 0 2px #c9545f55,0 4px 0 #550d18}
.gm .acts a:hover{background:#a32436;color:#fff6dc}.gm .acts a:active{transform:translateY(2px)}
.gm .acts button{min-height:48px;padding:0 10px;border:0;background:none;color:#5b3d1c;font:400 19px/1 Grenze,Georgia,serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.gm :focus-visible{outline:3px solid #1d3b4f;outline-offset:3px;border-radius:8px}
@keyframes gm-dim{from{opacity:0}}
@keyframes gm-unfold{0%{opacity:0;transform:translateY(180px) scale(.3,.06) rotate(-10deg)}45%{opacity:1;transform:scale(.96,.33)}}
@keyframes gm-float{to{transform:translateY(-16px)}}
@media (max-width:760px),(max-height:700px){.gm .words{padding:22px 28px 20px;font-size:18px;line-height:1.3}.gm h2{font-size:31px}.gm .crest{width:42px}.gm .motto{margin-bottom:10px;font-size:16px}.gm p{margin-bottom:8px}.gm .sign{font-size:23px;margin-bottom:12px}.gm .candle{opacity:.55}}
@media (prefers-reduced-motion:reduce){.gl,.gl *,.gl .open-it::before,.gm,.gm *{animation:none!important;transition:none!important}}
@media print{.gl,.gm{display:none}}`;

  const moon = '<path d="M73 105.500a8 8 0 100 15 9.500 9.500 0 010-15z" fill="#f6cf74"/><path d="M75.500 109.500l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z" fill="#f6cf74"/>';
  const owl = `<svg viewBox="0 0 140 158" aria-hidden="true"><defs><filter id="gl-worn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
<radialGradient id="gl-old" cx=".5" cy=".45" r=".72"><stop offset=".45" stop-color="#f1dcaa"/><stop offset=".85" stop-color="#d9b573"/><stop offset="1" stop-color="#9c6a31"/></radialGradient></defs>
<g><path d="M43 74C26 58 30 26 45 18q-4-9-1-15 9 3 15 9 11-4 22 0 6-6 15-9 3 6-1 15c15 8 19 40 2 56z" fill="#6d4a2c"/><path d="M50 78c-9-16-3-34 20-35 23 1 29 19 20 35z" fill="#d8b98a"/>
<path d="M58 54l4 5 4-5M74 54l4 5 4-5M66 62l4 5 4-5M54 65l4 5 4-5M78 65l4 5 4-5" fill="none" stroke="#8a633a" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M43 74C28 62 29 38 40 28c1 16 3 32 14 46zM97 74c15-12 14-36 3-46-1 16-3 32-14 46z" fill="#4d321c"/>
<circle cx="57" cy="29" r="13" fill="#ecd9b4"/><circle cx="83" cy="29" r="13" fill="#ecd9b4"/><circle cx="58" cy="30" r="8.500" fill="#f6b52e"/><circle cx="82" cy="30" r="8.500" fill="#f6b52e"/><circle cx="59" cy="31" r="5" fill="#1a1020"/><circle cx="81" cy="31" r="5" fill="#1a1020"/><circle cx="61" cy="29" r="1.700" fill="#fff"/><circle cx="83" cy="29" r="1.700" fill="#fff"/>
<g class="lids"><circle cx="58" cy="30" r="9" fill="#b08a5c"/><circle cx="82" cy="30" r="9" fill="#b08a5c"/><path d="M50 32q8 5 16 0M74 32q8 5 16 0" fill="none" stroke="#4d321c" stroke-width="2"/></g><path d="M66 35h8l-4 9z" fill="#d98a1f"/></g>
<g filter="url(#gl-worn)"><path d="M8 72h124v74H8z" fill="url(#gl-old)"/><path d="M8 72l54 42L8 146zM132 72l-54 42 54 32z" fill="#7a4a18" opacity=".13"/><path d="M8 146l55-38q7-5 14 0l55 38" fill="none" stroke="#8d5f2b" stroke-width="1.600"/><path d="M8 72h124l-55 41q-7 5-14 0z" fill="#ecd29b" stroke="#8d5f2b" stroke-width="1.600"/></g>
<path d="M51 77v-6M55 77v-6M59 77v-6M81 77v-6M85 77v-6M89 77v-6" stroke="#d98a1f" stroke-width="3.400" stroke-linecap="round"/>
<path d="M70 95c6-2 9 2 13 5s7 6 6 11 1 9-3 13c-2 2-1 7-2 11-1 3-4 3-4 0l-1-6c-5 3-12 3-17 1-2 2-1 5-3 5s-3-3-2-7c-4-3-6-7-5-13s3-11 8-14 6-5 10-6z" fill="#8d1c2b"/><circle cx="70" cy="113" r="12.500" fill="#a8283a" stroke="#6b0f1c" stroke-width="1.400"/>${moon}</svg>`;
  const candle = '<svg viewBox="0 0 26 88" aria-hidden="true"><path d="M13 0c6 9 7 14 5 19a5.400 5.400 0 01-10 0C6 14 8 8 13 0z" fill="#ffc65a"/><path d="M13 9c3 5 3 8 2 10a2.300 2.300 0 01-4 0c-1-2 0-6 2-10z" fill="#fff6d8"/><path d="M13 22v7" stroke="#2b1c10" stroke-width="1.600"/><path d="M4 30q9-5 18 0v52q-9 5-18 0z" fill="#efe0bd"/><path d="M4 30q9-5 18 0 0 5-3 6 0 9-3 9t-3-7q-3 1-5 0 0 7-2 7t-2-9z" fill="#fff6dd"/></svg>';
  const crest = '<svg class="crest" viewBox="0 0 80 74" aria-hidden="true"><path d="M31 72V34h18v38M27 34h26L40 10z" fill="#5b3d1c"/><path d="M40 10V3l8 3-8 3" fill="#8d1c2b"/><g fill="#f6cf74"><path d="M36.500 47v-5a3.500 3.500 0 017 0v5z"/><path d="M35 72v-9a5 5 0 0110 0v9z"/></g><path d="M17 20a9 9 0 100 15 10.500 10.500 0 010-15z" fill="#8d1c2b"/><path d="M65 20l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z" fill="#8d1c2b"/><path d="M8 58q10-8 18-1M72 58q-10-8-18-1M12 66q8-6 14-1M68 66q-8-6-14-1" fill="none" stroke="#5b3d1c" stroke-width="2" stroke-linecap="round"/></svg>';

  let corner, letter;
  function openLetter() {
    letter = document.createElement('div'); letter.className = 'gm';
    letter.setAttribute('role', 'dialog'); letter.setAttribute('aria-modal', 'true'); letter.setAttribute('aria-labelledby', 'gm-h');
    letter.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="gm-torn" x="-4%" y="-4%" width="108%" height="108%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="9"/><feDisplacementMap in="SourceGraphic" scale="13"/></filter></svg>' +
      [[6, 16, 0], [17, 52, -2], [79, 60, -1], [90, 20, -3], [30, 6, -4], [68, 4, -1.5]].map(c => '<div class="candle" style="left:' + c[0] + '%;top:' + c[1] + '%;animation-delay:' + c[2] + 's">' + candle + '</div>').join('') +
      '<div class="sheet"><div class="skin"></div><div class="words">' + crest + '<h2 id="gm-h">Tablewick Tower</h2><p class="motto">To the one reading by the light of a screen</p>' +
      '<p>Dear apprentice,</p><p>Last night the Moon Lantern went out. Somebody took it, and every clue is locked inside the tower\'s tables. They answer only to one old language: SQL.</p>' +
      '<p>There is a place for you here. Climb our six rooms and write one real spell in each. You do not need to know any magic yet. We will teach you.</p>' +
      '<p class="sign">The Night Porter<small>who has left the gate open for you</small></p>' +
      '<div class="acts"><a href="' + GAME + '">Enter the tower</a><button type="button">Fold the letter</button></div></div></div>';
    const a = letter.querySelector('a'), b = letter.querySelector('button');
    a.addEventListener('click', done);
    b.addEventListener('click', fold);
    letter.addEventListener('click', e => { if (e.target === letter) fold(); });
    letter.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') fold();
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === a ? b : a).focus(); }
    });
    document.body.appendChild(letter); a.focus({ preventScroll: true });
  }
  function fold() { letter.remove(); corner.querySelector('.open-it').focus({ preventScroll: true }); }

  function show() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    corner = document.createElement('aside');
    corner.className = 'gl'; corner.setAttribute('aria-label', 'A letter for you');
    corner.innerHTML = '<button type="button" class="open-it" aria-label="An owl brought you a letter. Open it to play the SQL game">' + owl + '<span class="cap">A letter for you<small>Learn SQL in a game</small></span></button><button type="button" class="away" aria-label="Send the owl away" title="Send the owl away">&#215;</button>';
    corner.querySelector('.open-it').addEventListener('click', openLetter);
    corner.querySelector('.away').addEventListener('click', () => { done(); corner.remove(); });
    window.addEventListener('pageshow', e => { if (e.persisted) { corner.remove(); if (letter) letter.remove(); } });   // back from the game
    document.body.appendChild(corner);
  }
  /* wait for a quiet moment */
  let calm = 0;
  const busy = () => document.hidden || document.querySelector('[role="dialog"],[aria-modal="true"],.tour-tip,.tour-on,.ui-menu') || /^(input|textarea|select)$/i.test((document.activeElement || {}).tagName || '');
  const timer = setInterval(() => { calm = busy() ? 0 : calm + 1; if (calm >= 3) { clearInterval(timer); show(); } }, 600);
})();
