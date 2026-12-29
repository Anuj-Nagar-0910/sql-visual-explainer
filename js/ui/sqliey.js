/*
 * SQLiey, the scroll robot of SQL Visual Studio (also known as SQL Visual Explainer).
 *
 * A small robot hangs on a rope at the right edge of every page and stands in for the page
 * scrollbar: its height on the rope shows how far down you are. Drag it (desktop) to scroll,
 * click the rope to jump, tap it on a phone to go back to the top. It swings when you scroll,
 * says a short line now and then (which page you are on, a SQL tip when clicked), does a trick
 * when the page has been left alone for a while, and dozes off after that.
 *
 * - Decoration only: aria-hidden, never focusable, never the only place something is said.
 * - Off switch: any button with data-sqliey-toggle. The choice is kept per device in
 *   localStorage "svs-scrollbot" ("0" = hidden). Hidden means the slim themed scrollbar is back.
 * - Reduced motion: no swinging, tricks or blinking; it still shows where you are.
 * - Festive looks for about two weeks around Christmas, Uttarayan, Holi and Diwali (table below).
 *   Preview one with ?sqliey-fest=xmas|kite|holi|diwali (or none).
 * Styles: css/sqliey.css.
 */
(function (root) {
  'use strict';
  if (root.SQLiey || typeof document === 'undefined' || !document.body) return;

  const html = document.documentElement;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  /* ---------------- festive looks ----------------
     Christmas: 18 to 31 December. Uttarayan (Makar Sankranti, 14 and 15 January): 8 to 21 January.
     Holi and Diwali move every year: 7 days before to 6 days after the main day below.
     Holi = Rangwali Holi / Dhulandi; Diwali = Lakshmi Puja day (Drik Panchang, New Delhi).
     Add the next years here before the end of 2031. */
  const FEST_DAYS = {
    holi: ['2027-03-22', '2028-03-11', '2029-03-01', '2030-03-20', '2031-03-09'],
    diwali: ['2027-10-29', '2028-10-17', '2029-11-05', '2030-10-26', '2031-11-14']
  };
  function festOn(d) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const m = day.getMonth(), dd = day.getDate();
    if (m === 11 && dd >= 18) return 'xmas';
    if (m === 0 && dd >= 8 && dd <= 21) return 'kite';
    for (const k of Object.keys(FEST_DAYS)) {
      for (const s of FEST_DAYS[k]) {
        const p = s.split('-').map(Number);
        const from = new Date(p[0], p[1] - 1, p[2] - 7), to = new Date(p[0], p[1] - 1, p[2] + 6);
        if (day >= from && day <= to) return k;
      }
    }
    return '';
  }
  let FEST = festOn(new Date());
  try {
    const q = new URLSearchParams(location.search).get('sqliey-fest');
    if (q) FEST = /^(xmas|kite|holi|diwali)$/.test(q) ? q : '';
  } catch (e) { /* old browser */ }

  /* ---------------- drawing ---------------- */
  const PULLEY = '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="M12 0V4" class="rb-limb thin"/><g class="rb-wheel"><circle cx="12" cy="10" r="6" fill="none" stroke="var(--bot-metal)" stroke-width="2"/><path d="M12 5v10M7 10h10" stroke="var(--bot-metal)" stroke-width="1.2"/><circle cx="12" cy="10" r="1.7" class="rb-metal"/></g></svg>';
  const GROUND = '<svg viewBox="0 0 30 10" aria-hidden="true"><rect x="1" y="2" width="28" height="6" rx="3" fill="none" stroke="var(--bot-metal)" stroke-width="1.6"/><circle cx="7" cy="5" r="1.2" class="rb-metal"/><circle cx="23" cy="5" r="1.2" class="rb-metal"/></svg>';
  // arms come out of the sides of the head and reach up to grip the rope (hands at x≈20)
  const ARMS = '<g class="rb-arm-l"><path d="M9.5 25Q3.5 15 18.3 6.4" class="rb-limb"/><circle cx="18.6" cy="6.2" r="2.8" class="rb-hand"/></g>' +
               '<g class="rb-arm-r"><path d="M30.5 25Q36.5 17 21.7 11.4" class="rb-limb"/><circle cx="21.4" cy="11.2" r="2.8" class="rb-hand"/></g>';
  const XMAS = '<g class="rb-fest rb-fest-xmas"><path d="M9.6 15.4Q10.6 8.6 17.2 9.2Q23.4 9.8 25.8 15.4Z" fill="#dc2626"/><path d="M11.6 11Q6.2 9.4 4.8 13.6" fill="none" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/><circle cx="4.6" cy="14.4" r="2.1" fill="#f8fafc"/><rect x="8.6" y="13.8" width="18.4" height="3.2" rx="1.6" fill="#f8fafc"/></g>';
  const DIWALI = '<g class="rb-fest rb-fest-diwali"><path d="M24.2 11.4H34Q33.2 14.6 29.1 14.6Q25 14.6 24.2 11.4Z" fill="#f59e0b" stroke="#b45309" stroke-width=".7"/>' +
    '<g class="rb-flame"><path d="M29.1 4.4Q31.8 8 30.3 10.2Q29.1 11.3 27.9 10.2Q26.4 8 29.1 4.4Z" fill="#fb923c"/><path d="M29.1 7.1Q30.3 8.8 29.7 9.9Q29.1 10.4 28.5 9.9Q27.9 8.8 29.1 7.1Z" fill="#fef3c7"/></g>' +
    '<path class="rb-spark" d="M3.4 30.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" fill="#fbbf24"/><path class="rb-spark s2" d="M37.4 39.6l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7Z" fill="#fde68a"/></g>';
  const KITE = '<g class="rb-fest rb-fest-kite"><g class="rb-kite"><path d="M3 8Q9 13 16.6 7.4" fill="none" stroke="var(--bot-metal)" stroke-width=".7"/>' +
    '<path d="M3 -6L-2.5 1L3 8Z" fill="#f43f5e"/><path d="M3 -6L8.5 1L3 8Z" fill="#facc15"/><path d="M3 -6V8M-2.5 1H8.5" stroke="rgba(0,0,0,.28)" stroke-width=".6"/><path d="M3 8L1.3 10.8H4.7Z" fill="#22c55e"/></g></g>';
  const HOLI = '<g class="rb-fest rb-fest-holi"><circle cx="10.6" cy="16.6" r="1.5" fill="#ec4899"/><circle cx="29.7" cy="28.3" r="1.3" fill="#22c55e"/><circle cx="13.6" cy="29.2" r="1" fill="#a855f7"/>' +
    '<circle cx="15.4" cy="41.4" r="1.4" fill="#facc15"/><circle cx="24.6" cy="33.8" r="1.2" fill="#38bdf8"/>' +
    '<g class="rb-puffs"><circle class="p1" cx="5" cy="34" r="2.2" fill="#ec4899"/><circle class="p2" cx="35.5" cy="22" r="1.8" fill="#22c55e"/><circle class="p3" cx="4" cy="19" r="1.6" fill="#facc15"/></g></g>';
  const BOT_SVG = '<svg class="rb-svg" viewBox="0 0 40 56" aria-hidden="true"><g class="rb-swing">' + KITE + ARMS +
    '<g class="rb-legs"><path d="M16 44L15 51M24 44L25 51" class="rb-limb"/><rect x="11.5" y="50" width="6.5" height="3" rx="1.5" class="rb-foot"/><rect x="22" y="50" width="6.5" height="3" rx="1.5" class="rb-foot"/></g>' +
    '<g class="rb-antenna"><path d="M27.5 14L29.6 9.6" class="rb-limb thin"/><circle cx="30" cy="8.8" r="2" class="rb-light"/></g>' +
    '<rect x="13" y="31" width="14" height="13" rx="3.5" class="rb-body"/><circle cx="20" cy="37.5" r="1.8" class="rb-core"/>' +
    '<rect x="8.5" y="14" width="23" height="17" rx="5.5" class="rb-head"/><rect x="11.5" y="17" width="17" height="10.5" rx="3.5" class="rb-visor"/>' +
    '<g class="rb-look"><g class="rb-glance"><g class="rb-eyes"><circle cx="16.6" cy="21" r="1.9" class="rb-eye"/><circle cx="23.4" cy="21" r="1.9" class="rb-eye"/></g></g>' +
    '<path class="rb-mouth rb-smile" d="M17.6 24.4Q20 26.2 22.4 24.4"/><ellipse class="rb-mouth rb-o" cx="20" cy="24.8" rx="1.3" ry="1.1"/><path class="rb-mouth rb-flat" d="M18.4 25.1H21.6"/></g>' +
    HOLI + XMAS + DIWALI + '</g></svg>';
  const SWING = { max: 16, imp: 1.2 };   // "Lively"
  const IDLE_S = 45;                      // seconds without scrolling or mouse movement before the trick

  /* ---------------- what SQLiey says ---------------- */
  const LINES = {
    pages: {
      visualize: "You're on Visualize. Write a query, then watch every row move.",
      learn: "Learn: 51 short lessons. Start at the top, I'll hang around.",
      practice: 'Practice time! 260 challenges, from easy to tricky.',
      interview: "Interview practice. Deep breath, you've got this.",
      build: 'Build: click a query together, no typing needed.',
      data: 'Data: peek inside the 5 practice databases.',
      guides: 'Pick a guide. Each one is short and friendly, with real examples.',
      guide: "A guide! Read at your own pace. I'll keep your place on the rope.",
      game: "A magic tower! I'll wait on my rope while you cast.",
      concepts: '51 ideas on one page. I\'ll keep your place on the rope.',
      visuals: '12 pictures of SQL. The lines show where each row goes.',
      learnsql: 'New to SQL? Six steps, and I will hold the rope.',
      lost: 'Hmm, this page is not here. The links will take you back.',
      problems: '260 problems with answers. Try first, then peek!',
      about: 'This page is about the site. Nice to meet you!',
      contact: 'Found a bug or have an idea? This page says how to tell us.',
      privacy: 'Privacy, in plain English.',
      terms: 'The terms of use, in plain English.'
    },
    hello: "Hi! I'm SQLiey. ",
    firstHover: 'Psst… drag me up and down to scroll!',
    bottom: ['Made it to the bottom!', "That's the end of the page. Nice scrolling!"],
    fast: ['Whoa, hold on tight!', 'Wheee!'],
    wake: ["Huh? I'm awake! Totally awake.", 'Oh, hi! I was just resting my circuits.', 'Back! Where were we?'],
    drowsy: ['*yawn*', 'Getting a bit sleepy…'],
    show: { flip: 'Ta-da! Did you see that flip?', slide: 'Oops, slipped! Climbing back up…', spin: "Just checking what's behind me.", yoyo: 'Boing!', wiggle: 'A little rope dance while you think.' },
    tips: [
      'Tip: SQL runs FROM first and SELECT near the end.',
      'Tip: = NULL never matches. Use IS NULL.',
      'Tip: WHERE filters rows, HAVING filters groups.',
      'Tip: COUNT(*) counts rows; COUNT(column) skips NULLs.',
      'Tip: NOT IN with a NULL in the list returns no rows.',
      'Tip: LEFT JOIN keeps every row from the left table.',
      'Tip: add a tie-breaker to ORDER BY for a stable order.',
      'Tip: a CTE (WITH …) is like naming a mini table.',
      'Tip: window functions rank rows without merging them.',
      'Tip: LIMIT without ORDER BY can return any rows.'
    ],
    top: 'Back to the top!',
    run: 'Here we go! Watch the rows move.',
    tourEnd: "You're all set. Happy querying!",
    themeLight: 'Ooh, bright!', themeDark: 'Ahh, easy on the eyes.',
    late: 'Late-night SQL? Respect.',
    back: 'Welcome back!',
    fest: {
      xmas: 'Merry Christmas! I put on my best hat.',
      kite: 'Happy Uttarayan! My kite is up. Kai po che!',
      holi: 'Happy Holi! Someone got me with the colours.',
      diwali: 'Happy Diwali! I brought a little diya.'
    }
  };

  /* which page is this? */
  const APP_KEYS = { '': 'visualize', visualize: 'visualize', visualizer: 'visualize', learn: 'learn', practice: 'practice', challenges: 'practice', build: 'build', builder: 'build', data: 'data', tables: 'data' };
  function pageKey() {
    const p = location.pathname.replace(/\/index\.html?$/, '/').replace(/\.html?$/, '');
    if (/\/interview$/.test(p)) return 'interview';
    if (/\/guides\/?$/.test(p)) return 'guides';
    if (/\/guides\/[^/]+$/.test(p)) return 'guide';
    const own = { 'sql-game': 'game', 'sql-concepts': 'concepts', 'sql-practice-problems': 'problems', 'sql-visuals': 'visuals', 'learn-sql': 'learnsql' }[p.split('/').pop()] || (document.documentElement.hasAttribute('data-lost') ? 'lost' : '');
    if (own) return own;
    const m = /\/(about|contact|privacy|terms)$/.exec(p);
    if (m) return m[1];
    return APP_KEYS[(location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || '').toLowerCase()] || 'visualize';
  }

  /* ---------------- the robot ---------------- */
  const wrap = document.createElement('div');
  wrap.className = 'rb is-hidden' + (FEST ? ' fest-' + FEST : '');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = '<div class="rb-pulley">' + PULLEY + '</div><div class="rb-rope"></div><div class="rb-ground">' + GROUND + '</div>' +
    '<div class="rb-bot">' + BOT_SVG + '<div class="rb-zzz"><span>z</span><span>z</span><span>Z</span></div><div class="rb-say"><span></span></div></div>';
  document.body.appendChild(wrap);
  const rope = wrap.querySelector('.rb-rope'), ground = wrap.querySelector('.rb-ground'),
        bot = wrap.querySelector('.rb-bot'), wheel = wrap.querySelector('.rb-wheel'),
        swingG = wrap.querySelector('.rb-swing'), look = wrap.querySelector('.rb-look'),
        sayEl = wrap.querySelector('.rb-say'), sayTxt = sayEl.firstChild;
  const mqPhone = matchMedia('(max-width:760px)'), mqRM = matchMedia('(prefers-reduced-motion: reduce)');
  const isPhone = () => mqPhone.matches;
  const rm = () => mqRM.matches;
  const has = c => wrap.classList.contains(c);

  let enabled = lsGet('svs-scrollbot') !== '0';
  const M = { top0: 0, travel: 1, max: 0 };
  const ctx = { dlg: false, tour: false };
  let angle = 0, vel = 0, raf = 0, lastT = 0, lastY = window.scrollY;
  let dragging = false, sY = 0, sScroll = 0, downAt = 0, moved = 0, saidWhee = false, waved = false, landed = false, saidBottom = false;
  let nearPointer = false;
  const timers = {};
  const busy = () => has('is-hidden') || has('is-dim') || ctx.tour || dragging;

  function flash(cls, ms) {
    wrap.classList.add(cls); clearTimeout(timers[cls]);
    timers[cls] = setTimeout(() => wrap.classList.remove(cls), ms);
  }
  function replay(cls, ms) { wrap.classList.remove(cls); void bot.offsetWidth; flash(cls, ms); }
  function measure() {
    const h = bot.offsetHeight || 1;
    M.top0 = rope.offsetTop - h * (6.2 / 56) + 5;              // hands just under the pulley
    const ymax = ground.offsetTop + 1 - h * (53 / 56);          // feet on the ground plate
    M.travel = Math.max(1, ymax - M.top0);
    M.max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  const progress = () => M.max > 0 ? clamp(window.scrollY / M.max, 0, 1) : 0;
  function place() {
    const y = M.top0 + progress() * M.travel;
    bot.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';
    wrap.classList.toggle('say-below', y < 110);
    if (wheel && !rm()) wheel.style.transform = 'rotate(' + (window.scrollY / 4).toFixed(1) + 'deg)';
  }
  function frame(t) {
    raf = 0;
    const dt = lastT ? Math.min(0.032, (t - lastT) / 1000) : 0.016; lastT = t;
    place();
    if (rm()) { angle = 0; vel = 0; }
    else {
      vel += (-90 * angle - 11 * vel) * dt;                    // damped spring back to hanging straight
      angle += vel * dt;
      if (angle > SWING.max) { angle = SWING.max; vel *= -0.3; }
      if (angle < -SWING.max) { angle = -SWING.max; vel *= -0.3; }
    }
    if (Math.abs(angle) > 0.05 || Math.abs(vel) > 0.5) { swingG.style.transform = 'rotate(' + angle.toFixed(2) + 'deg)'; kick(); }
    else { angle = 0; vel = 0; lastT = 0; swingG.style.transform = ''; }
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  /* ---------- talking: one short bubble at a time ---------- */
  let lastSay = 0;
  function say(text, o) {
    o = o || {};
    if (!text || !enabled) return false;
    if (!o.user && !o.force && Date.now() - lastSay < 7000) return false;   // at most one bubble every 7 s
    if (has('is-hidden') || has('is-dim')) return false;
    if (ctx.tour && !o.force) return false;
    if (dragging && !o.drag) return false;
    lastSay = Date.now();
    sayTxt.textContent = text;
    sayEl.classList.remove('on'); void sayEl.offsetWidth; sayEl.classList.add('on');
    clearTimeout(timers.say);
    timers.say = setTimeout(() => sayEl.classList.remove('on'), Math.min(6500, 1500 + text.length * 45));
    return true;
  }
  function hush() { clearTimeout(timers.say); sayEl.classList.remove('on'); }

  /* ---------- idle ladder: look around, swing legs, a trick, drowsy, asleep ---------- */
  const IDLE_CLASSES = ['is-lookaround', 'is-fidget', 'is-drowsy', 'is-sleep'];
  const SHOWS = ['flip', 'slide', 'spin', 'yoyo', 'wiggle'];
  const SHOW_MS = { flip: 1300, slide: 2800, spin: 1200, yoyo: 1600, wiggle: 1400 };
  let lastAct = Date.now(), stage = 0, showI = 0, justWoke = 0, graceUntil = 0;
  const idleMs = () => IDLE_S * 1000;
  function show(name) {
    if (has('is-hidden') || rm()) return;
    if (!name) {
      name = SHOWS[showI++ % SHOWS.length];
      if ((name === 'slide' || name === 'yoyo') && progress() > 0.85) name = 'flip';   // no room to drop near the ground
    }
    replay('is-' + name, SHOW_MS[name] + 50);
    clearTimeout(timers.showSay);
    timers.showSay = setTimeout(() => say(LINES.show[name], { force: true }), SHOW_MS[name] - 200);
  }
  function sleepNow(deep) {
    wrap.classList.remove('is-lookaround', 'is-fidget');
    wrap.classList.toggle('is-drowsy', !deep);
    wrap.classList.toggle('is-sleep', !!deep);
    stage = deep ? 5 : 4;
    if (!deep) say(pick(LINES.drowsy), { force: true });
    else hush();
  }
  function activity(e) {
    if (e && e.type === 'pointermove' && Date.now() < graceUntil) return;
    lastAct = Date.now();
    if (!stage) return;
    const wasAsleep = stage >= 4;
    IDLE_CLASSES.forEach(c => wrap.classList.remove(c));
    stage = 0;
    if (wasAsleep && !has('is-hidden')) {
      justWoke = Date.now();
      if (!rm()) replay('is-startle', 650);
      say(pick(LINES.wake), { force: true });
    }
  }
  setInterval(() => {
    if (document.hidden || busy() || !enabled) { if (busy()) lastAct = Math.max(lastAct, Date.now() - 5000); return; }
    const d = Date.now() - lastAct, I = idleMs();
    if (stage === 0 && d >= I * 0.27) { stage = 1; if (!rm()) replay('is-lookaround', 2450); }
    else if (stage === 1 && d >= I * 0.55) { stage = 2; if (!rm()) replay('is-fidget', 1650); }
    else if (stage === 2 && d >= I) { stage = 3; show(); }
    else if (stage === 3 && d >= I * 1.2) sleepNow(false);
    else if (stage === 4 && d >= I * 1.6) sleepNow(true);
  }, 1000);
  ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => document.addEventListener(t, activity, { passive: true, capture: true }));
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 60000) say(LINES.back);
    activity();
  });

  function checkEnds() {
    const y = window.scrollY;
    if (y <= 0) {
      if (!waved && !timers.top) timers.top = setTimeout(() => {
        timers.top = 0;
        if (window.scrollY <= 0 && !waved && !has('is-hidden')) { waved = true; if (!rm()) replay('is-wave', 1000); }
      }, 1000);
    } else { clearTimeout(timers.top); timers.top = 0; if (y > 40) waved = false; }
    if (M.max > 4 && y >= M.max - 1) {
      if (!landed) { landed = true; if (!rm()) replay('is-land', 340); if (!saidBottom && say(pick(LINES.bottom))) saidBottom = true; }
    } else if (y < M.max - 40) landed = false;
  }
  function onScroll() {
    const y = window.scrollY, dy = y - lastY; lastY = y;
    activity();
    if (!rm()) {
      vel += clamp(dy, -90, 90) * SWING.imp * (dragging ? 0.6 : 1);
      if (!nearPointer) {
        look.style.transform = 'translate(0px,' + (dy > 0 ? 1 : dy < 0 ? -1 : 0) + 'px)';
        clearTimeout(timers.look); timers.look = setTimeout(() => { if (!nearPointer) look.style.transform = ''; }, 450);
      }
      if (Math.abs(dy) > 140) flash('is-fast', 320);
    }
    if (dragging && !saidWhee && Math.abs(dy) > 60) saidWhee = say('Wheee!', { drag: true, force: true });
    else if (!dragging && Math.abs(dy) > 260 && Math.random() < 0.25) say(pick(LINES.fast));
    checkEnds(); kick();
  }
  function update() {
    measure();
    const ae = document.activeElement;
    const typing = isPhone() && ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
    const hasScroll = M.max > 4;
    html.classList.toggle('rb-on', enabled && hasScroll);
    wrap.classList.toggle('is-hidden', !enabled || !hasScroll || typing || (isPhone() && (ctx.dlg || ctx.tour)));
    wrap.classList.toggle('is-dim', ctx.dlg && !isPhone());
    wrap.classList.toggle('is-point', ctx.tour && !isPhone());
    if (has('is-hidden') || has('is-dim')) hush();
    place(); checkEnds();
  }

  /* drag the robot (desktop); a click without movement makes it share a tip */
  bot.addEventListener('pointerdown', e => {
    if (isPhone() || e.button !== 0) return;
    e.preventDefault(); measure();
    dragging = true; bot.setPointerCapture(e.pointerId);
    sY = e.clientY; sScroll = window.scrollY; downAt = Date.now(); moved = 0; saidWhee = false;
    wrap.classList.add('is-drag'); html.classList.add('rb-dragging');
  });
  bot.addEventListener('pointermove', e => {
    if (!dragging) return;
    moved = Math.max(moved, Math.abs(e.clientY - sY));
    window.scrollTo({ top: sScroll + (e.clientY - sY) * (M.max / M.travel), behavior: 'instant' });
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false; wrap.classList.remove('is-drag'); html.classList.remove('rb-dragging');
    if (moved < 4 && Date.now() - downAt < 450) {                  // a click, not a drag
      if (Date.now() - justWoke > 800) { if (!rm()) replay('is-hop', 460); say(pick(LINES.tips), { user: true }); }
    } else if (!rm()) replay('is-bounce', 320);
  }
  bot.addEventListener('pointerup', endDrag);
  bot.addEventListener('pointercancel', endDrag);
  bot.addEventListener('lostpointercapture', endDrag);
  /* phone: tap the robot to go back to the top */
  bot.addEventListener('click', () => {
    if (!isPhone()) return;
    if (!rm()) replay('is-hop', 460);
    if (window.scrollY > 0) say(LINES.top, { user: true }); else say(pick(LINES.tips), { user: true });
    window.scrollTo({ top: 0, behavior: rm() ? 'instant' : 'smooth' });
  });
  /* click the rope (desktop): slide there */
  rope.addEventListener('pointerdown', e => {
    if (isPhone() || e.button !== 0) return;
    e.preventDefault(); measure();
    const r = wrap.getBoundingClientRect();
    const p = clamp((e.clientY - r.top - bot.offsetHeight / 2 - M.top0) / M.travel, 0, 1);
    window.scrollTo({ top: p * M.max, behavior: rm() ? 'instant' : 'smooth' });
  });
  /* hover: the rope lights up; the very first hover gets a hint */
  bot.addEventListener('pointerenter', () => {
    wrap.classList.add('is-hover');
    if (ssGet('svs-bot-hover') !== '1') { ssSet('svs-bot-hover', '1'); say(LINES.firstHover, { force: true }); }
  });
  bot.addEventListener('pointerleave', () => wrap.classList.remove('is-hover'));
  rope.addEventListener('pointerenter', () => wrap.classList.add('is-hover'));
  rope.addEventListener('pointerleave', () => wrap.classList.remove('is-hover'));
  /* eyes follow a nearby pointer (desktop) */
  let pmRaf = 0, pmE = null;
  document.addEventListener('pointermove', e => {
    if (isPhone() || e.pointerType === 'touch') return;
    pmE = e; if (pmRaf) return;
    pmRaf = requestAnimationFrame(() => {
      pmRaf = 0; if (rm() || !enabled) return;
      const r = bot.getBoundingClientRect();
      const dx = pmE.clientX - (r.left + r.width / 2), dy = pmE.clientY - (r.top + r.height * 0.4);
      const d = Math.hypot(dx, dy) || 1;
      if (d < 240) { nearPointer = true; look.style.transform = 'translate(' + (dx / d * 1.3).toFixed(2) + 'px,' + (dy / d * 1.1).toFixed(2) + 'px)'; }
      else if (nearPointer) { nearPointer = false; look.style.transform = ''; }
    });
  }, { passive: true });
  /* blink now and then (not while asleep) */
  (function blink() {
    setTimeout(() => { if (!rm() && stage < 4 && !has('is-hidden')) flash('is-blink', 140); blink(); }, 3000 + Math.random() * 3000);
  })();

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', update);
  mqPhone.addEventListener('change', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', () => setTimeout(update, 0));
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(document.body);

  /* ---------- watch the page: dialogs, the guided tour, sections that come into view ---------- */
  const hinted = new Set();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(en => {
    const t = en.target.getAttribute('data-say');
    if (!en.isIntersecting || window.scrollY < 40 || !t || hinted.has(t)) return;
    if (say(t)) { hinted.add(t); io.unobserve(en.target); }
  }), { threshold: 0.55 }) : null;
  const watched = new WeakSet();
  let scanQ = 0, tourSeen = false;
  function scan() {
    scanQ = 0;
    const dlg = !!document.querySelector('[role="dialog"]');
    const tour = !!document.querySelector('.tour-on');
    if (tour) { tourSeen = true; clearTimeout(timers.tourEnd); timers.tourEnd = 0; }
    else if (tourSeen && !timers.tourEnd) {
      // a tour step can vanish for a moment between steps: only call it finished after a pause
      timers.tourEnd = setTimeout(() => {
        timers.tourEnd = 0;
        if (document.querySelector('.tour-on')) return;
        tourSeen = false; greeted = true;
        setTimeout(() => say(LINES.tourEnd, { force: true }), 400);
      }, 1200);
    }
    if (dlg !== ctx.dlg || tour !== ctx.tour) { ctx.dlg = dlg; ctx.tour = tour; update(); }
    if (io) document.querySelectorAll('[data-say]').forEach(el => { if (!watched.has(el)) { watched.add(el); io.observe(el); } });
  }
  const queueScan = () => { if (!scanQ) scanQ = requestAnimationFrame(scan); };
  let lastTheme = html.getAttribute('data-theme'), lastInput = 0;
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
  if ('MutationObserver' in window) {
    new MutationObserver(queueScan).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'role'] });
    // the visitor switched the theme (not the page restoring a saved theme): a short reaction
    new MutationObserver(() => {
      const t = html.getAttribute('data-theme');
      if (t === lastTheme) return;
      lastTheme = t;
      if (Date.now() - lastInput < 2000) say(t === 'light' ? LINES.themeLight : LINES.themeDark, { force: true });
    }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ---------- the off switch ---------- */
  function syncButtons() {
    document.querySelectorAll('[data-sqliey-toggle]').forEach(b => {
      b.setAttribute('aria-pressed', String(enabled));
      b.setAttribute('title', enabled ? 'Hide SQLiey, the scroll robot' : 'Show SQLiey, the scroll robot');
    });
  }
  function setOn(on) {
    enabled = !!on;
    lsSet('svs-scrollbot', enabled ? '1' : '0');
    if (!enabled) { hush(); IDLE_CLASSES.forEach(c => wrap.classList.remove(c)); stage = 0; }
    update(); syncButtons();
    try { root.dispatchEvent(new Event('sqliey:change')); } catch (e) { /* old browser */ }
    if (enabled) setTimeout(() => say(LINES.hello + (isPhone() ? 'Tap me to jump back to the top.' : 'Drag me to scroll.'), { force: true }), 250);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-sqliey-toggle]');
    if (b) setOn(!enabled);
  });

  /* ---------- greeting, page lines, festive hello ---------- */
  let greeted = false;
  function seenKinds() { try { return JSON.parse(ssGet('svs-bot-pages') || '[]'); } catch (e) { return []; } }
  function markKind(k) { const s = seenKinds(); if (s.indexOf(k) < 0) { s.push(k); ssSet('svs-bot-pages', JSON.stringify(s)); } }
  function greet(tries) {
    if (greeted || !enabled) return;
    if (busy() || document.hidden) { if (tries < 40) timers.greet = setTimeout(() => greet(tries + 1), 1000); return; }
    const k = pageKey();
    const first = ssGet('svs-bot-hello') !== '1';
    const line = first ? LINES.hello + LINES.pages[k] : (seenKinds().indexOf(k) < 0 ? LINES.pages[k] : '');
    greeted = true;
    if (line && say(line, { force: true })) { ssSet('svs-bot-hello', '1'); markKind(k); }
    // extras, once per visit: the festive hello, then a late-night nod
    if (FEST && ssGet('svs-bot-fest') !== FEST) timers.fest = setTimeout(() => { if (say(LINES.fest[FEST], { force: true })) ssSet('svs-bot-fest', FEST); }, line ? 8000 : 1500);
    const h = new Date().getHours();
    if ((h >= 22 || h < 5) && ssGet('svs-bot-late') !== '1') timers.late = setTimeout(() => { if (say(LINES.late)) ssSet('svs-bot-late', '1'); }, FEST ? 17000 : 9000);
  }
  // in the app, switching tabs makes it say what the new page is for
  let lastKey = pageKey();
  window.addEventListener('hashchange', () => {
    const k = pageKey();
    if (k === lastKey) return;
    lastKey = k; saidBottom = false; landed = false; hinted.clear();
    setTimeout(() => { update(); if (say(LINES.pages[k], { force: true })) markKind(k); }, 350);
  });

  root.SQLiey = {
    isOn: () => enabled,
    setOn,
    toggle() { setOn(!enabled); },
    say: (t, o) => say(t, o),
    show, hush,
    sleep(deep) { graceUntil = Date.now() + 2500; lastAct = Date.now() - idleMs() * (deep ? 1.6 : 1.2); sleepNow(!!deep); },
    stage: () => stage,
    event(name) { if (name === 'run') say(LINES.run, { force: !ctx.tour }); },
    fest: () => FEST,
    festOn,
    update
  };

  syncButtons();
  update();
  queueScan();
  timers.greet = setTimeout(() => greet(0), 1300);
  window.addEventListener('load', () => { update(); });
})(typeof window !== 'undefined' ? window : this);
