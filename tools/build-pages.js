#!/usr/bin/env node
/*
 * Compiles the screen sources in src/pages/*.dc.html into js/pages.js.
 *
 * Each source file holds three parts:
 *   <helmet><style>…</style></helmet>   page CSS (scoped here to .pg-<Name>)
 *   <x-dc>…</x-dc>                      the template ({{holes}}, <sc-for>, <sc-if>, <dc-import>)
 *   <script type="text/x-dc">…</script> the page logic (class Component extends DCLogic)
 *
 * The template is parsed once here into a small JSON tree, so the browser never
 * parses HTML strings at runtime. Run:  node tools/build-pages.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src', 'pages');
const OUT = path.join(ROOT, 'js', 'pages.js');

// Order matters only for readability of the output.
const PAGES = ['ErDiagram', 'Main', 'Learn', 'Practice', 'Build', 'Data'];
const ROUTES = { 'Main.dc.html': '#/visualize', 'Learn.dc.html': '#/learn', 'Practice.dc.html': '#/practice', 'Build.dc.html': '#/build', 'Data.dc.html': '#/data' };
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', rarr: '→', larr: '←', times: '×', hellip: '…', mdash: '—', ndash: '–' };

function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return Object.prototype.hasOwnProperty.call(ENT, e) ? ENT[e] : m;
  });
}

/* ---------- a small, strict HTML tokenizer (templates are well formed) ---------- */
function parseHtml(src, file) {
  const root = { tag: '#root', attrs: [], kids: [] };
  const stack = [root];
  let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < src.length) {
    if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i); i = e < 0 ? src.length : e + 3; continue; }
    if (src[i] === '<' && src[i + 1] === '/') {
      const e = src.indexOf('>', i); const name = src.slice(i + 2, e).trim();
      const open = top();
      if (open.tag !== name) throw new Error(file + ': closing </' + name + '> but <' + open.tag + '> is open (at ' + i + ')');
      stack.pop(); i = e + 1; continue;
    }
    if (src[i] === '<' && /[A-Za-z]/.test(src[i + 1])) {
      let j = i + 1; while (j < src.length && /[A-Za-z0-9:_-]/.test(src[j])) j++;
      const tag = src.slice(i + 1, j);
      const attrs = [];
      for (;;) {
        while (/\s/.test(src[j])) j++;
        if (src[j] === '>' || (src[j] === '/' && src[j + 1] === '>')) break;
        let k = j; while (k < src.length && !/[\s=>/]/.test(src[k])) k++;
        const name = src.slice(j, k); j = k;
        while (/\s/.test(src[j])) j++;
        let val = '';
        if (src[j] === '=') {
          j++; while (/\s/.test(src[j])) j++;
          const q = src[j];
          if (q === '"' || q === "'") { const e = src.indexOf(q, j + 1); val = src.slice(j + 1, e); j = e + 1; }
          else { let e = j; while (e < src.length && !/[\s>]/.test(src[e])) e++; val = src.slice(j, e); j = e; }
        }
        if (!name) throw new Error(file + ': bad attribute near ' + src.slice(j, j + 40));
        attrs.push([name, decode(val)]);
      }
      const selfClose = src[j] === '/';
      j = src.indexOf('>', j) + 1;
      const el = { tag, attrs, kids: [] };
      top().kids.push(el);
      if (!selfClose && !VOID.has(tag.toLowerCase())) stack.push(el);
      i = j; continue;
    }
    let e = src.indexOf('<', i + 1); if (e < 0) e = src.length;
    top().kids.push({ text: decode(src.slice(i, e)) });
    i = e;
  }
  if (stack.length !== 1) throw new Error(file + ': unclosed <' + top().tag + '>');
  return root.kids;
}

/* ---------- holes ---------- */
// "{{a.b}}" -> {h:'a.b'};  "x {{a}} y" -> {p:['x ', {h:'a'}, ' y']};  plain -> string
function holes(str) {
  const re = /\{\{\s*([^}]+?)\s*\}\}/g;
  const parts = []; let last = 0, m;
  while ((m = re.exec(str))) {
    if (m.index > last) parts.push(str.slice(last, m.index));
    const expr = m[1];
    if (expr === 'true') parts.push({ v: true });
    else if (expr === 'false') parts.push({ v: false });
    else if (/^-?\d+(\.\d+)?$/.test(expr)) parts.push({ v: Number(expr) });
    else parts.push({ h: expr });
    last = re.lastIndex;
  }
  if (last < str.length) parts.push(str.slice(last));
  if (!parts.length) return '';
  if (parts.length === 1) return typeof parts[0] === 'string' ? parts[0] : parts[0];
  return { p: parts };
}

const camel = s => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());

function convert(nodes, ctx) {
  const out = [];
  for (const n of nodes) {
    if (n.text !== undefined) {
      let t = n.text;
      if (!t.trim()) { if (/\n/.test(t)) t = ' '; if (ctx.pre) t = n.text; }
      out.push({ t: holes(t) });
      continue;
    }
    const tag = n.tag;
    if (tag === 'helmet') continue;
    const attrs = n.attrs.filter(([k]) => !/^hint-/.test(k));
    const get = k => { const a = attrs.find(x => x[0] === k); return a ? a[1] : undefined; };
    if (tag === 'sc-for') {
      const list = /^\{\{\s*([\w$.]+)\s*\}\}$/.exec(get('list') || '');
      if (!list || !get('as')) throw new Error(ctx.file + ': <sc-for> needs list="{{path}}" and as');
      out.push({ f: list[1], as: get('as'), k: convert(n.kids, ctx) });
      continue;
    }
    if (tag === 'sc-if') {
      out.push({ i: holes(get('value') || ''), k: convert(n.kids, ctx) });
      continue;
    }
    if (tag === 'dc-import') {
      const props = {};
      attrs.forEach(([k, v]) => { if (k !== 'name') props[camel(k)] = holes(v); });
      out.push({ c: get('name'), a: props });
      continue;
    }
    const a = {};
    attrs.forEach(([k, v]) => {
      if (k === 'href' && ROUTES[v]) v = ROUTES[v];
      a[k] = holes(v);
    });
    // Keep the brand logo in its own colours in the light theme.
    if (tag === 'svg' && n.kids.some(k => k.tag === 'defs' && JSON.stringify(k).includes('lgA'))) a['data-nomap'] = '1';
    const el = { e: tag, a, k: convert(n.kids, Object.assign({}, ctx, { pre: ctx.pre || tag === 'pre' })) };
    out.push(el);
  }
  return out;
}

/* ---------- header additions shared by every screen ---------- */
const THEME_BTN = '<button type="button" class="ghost svs-theme-btn" onClick="{{$toggleTheme}}" aria-label="{{$themeLabel}}" title="{{$themeLabel}}" style="width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; background: #121829; border: 1px solid #232b45; border-radius: 12px; color: #b4bdd6; cursor: pointer">' +
  '<sc-if value="{{$isDark}}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg></sc-if>' +
  '<sc-if value="{{$isLight}}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"></path></svg></sc-if></button>';

// Hides or shows SQLiey, the scroll robot (js/ui/sqliey.js handles the click through data-sqliey-toggle).
const BOT_BTN = '<sc-if value="{{$hasBot}}"><button type="button" class="ghost svs-bot-btn" data-sqliey-toggle="1" aria-pressed="{{$botOn}}" aria-label="SQLiey, the scroll robot" title="{{$botTitle}}" style="width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; background: #121829; border: 1px solid #232b45; border-radius: 12px; color: #b4bdd6; cursor: pointer">' +
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="sq-face"><path d="M12 3.6V6.5"></path><circle cx="12" cy="2.6" r="1" fill="currentColor" stroke="none"></circle><rect x="4.5" y="6.5" width="15" height="12" rx="3.5"></rect><circle cx="9.3" cy="12" r="1.3" fill="currentColor" stroke="none"></circle><circle cx="14.7" cy="12" r="1.3" fill="currentColor" stroke="none"></circle><path d="M9.6 15.4h4.8M2.5 11v3M21.5 11v3"></path></g><path class="sq-slash" d="M3 3l18 18"></path></svg></button></sc-if>';

function injectHeader(tpl, name) {
  if (name === 'ErDiagram') return tpl;
  const m = /<button[^>]*aria-label="(Show tips for this page|Take the tour)"/.exec(tpl);
  if (!m) throw new Error(name + ': could not find the help button to place the theme toggle');
  if (m[1] === 'Take the tour') return tpl.slice(0, m.index) + BOT_BTN + '\n    ' + THEME_BTN + '\n    ' + tpl.slice(m.index);   // already in a button row
  // the help button sits straight in the header: keep the three buttons together in one row
  const end = tpl.indexOf('</button>', m.index) + '</button>'.length;
  return tpl.slice(0, m.index) + '<div style="display: flex; align-items: center; gap: 8px">' + BOT_BTN + '\n    ' + THEME_BTN + '\n    ' + tpl.slice(m.index, end) + '</div>' + tpl.slice(end);
}

/* ---------- CSS: scope every rule to the page, rename keyframes per page ---------- */
function scopeCss(css, name) {
  const scope = '.pg-' + name;
  const frames = new Set(); let m; const fre = /@keyframes\s+([\w-]+)/g;
  while ((m = fre.exec(css))) frames.add(m[1]);
  const ren = n => frames.has(n) ? name + '-' + n : n;
  css = css.replace(/@keyframes\s+([\w-]+)/g, (x, n) => '@keyframes ' + ren(n));
  css = css.replace(/animation(-name)?\s*:\s*([^;}]+)/g, (x, nm, v) => 'animation' + (nm || '') + ':' + v.replace(/[\w-]+/g, w => ren(w)));
  let out = '', i = 0;
  function block(level) {
    let res = '';
    while (i < css.length) {
      const c = css[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '}') { i++; return res; }
      const brace = css.indexOf('{', i);
      const head = css.slice(i, brace).trim();
      i = brace + 1;
      if (head.startsWith('@media') || head.startsWith('@supports')) { res += head + '{' + block(level + 1) + '}'; continue; }
      // find matching close for a plain block or keyframes
      let depth = 1, j = i;
      while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
      const body = css.slice(i, j - 1);
      i = j;
      if (head.startsWith('@keyframes') || head.startsWith('@font-face')) { res += head + '{' + body + '}'; continue; }
      const sels = head.split(',').map(s => s.trim()).filter(s => !/^(html|body)\b/.test(s));
      if (!sels.length) continue;
      res += sels.map(s => scope + ' ' + s).join(',') + '{' + body + '}';
    }
    return res;
  }
  out = block(0);
  return out;
}

function compile(name) {
  const file = path.join(SRC, name + '.dc.html');
  const src = fs.readFileSync(file, 'utf8');
  const helmet = /<helmet>([\s\S]*?)<\/helmet>/.exec(src);
  const css = helmet ? [...helmet[1].matchAll(/<style>([\s\S]*?)<\/style>/g)].map(x => x[1]).join('\n') : '';
  const body = /<x-dc>([\s\S]*?)<\/x-dc>/.exec(src);
  if (!body) throw new Error(name + ': no <x-dc> template');
  const tplSrc = injectHeader(body[1].replace(/<helmet>[\s\S]*?<\/helmet>/, ''), name);
  const script = /<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(src);
  if (!script) throw new Error(name + ': no logic script');
  const tpl = convert(parseHtml(tplSrc.trim(), name), { file: name });
  return { css: scopeCss(css, name), tpl, logic: script[1].trim() };
}

function main() {
  let out = '/* Generated by tools/build-pages.js from src/pages/*.dc.html. Do not edit by hand. */\n';
  out += '(function (root) {\n  var P = root.SVSPages = root.SVSPages || {};\n';
  for (const name of PAGES) {
    const c = compile(name);
    out += '\n  P.' + name + ' = {\n    css: ' + JSON.stringify(c.css) + ',\n    tpl: ' + JSON.stringify(c.tpl) + ',\n' +
      '    logic: function (DCLogic) {\n' + c.logic + '\n    return Component;\n    }\n  };\n';
  }
  out += '})(typeof window !== \'undefined\' ? window : this);\n';
  fs.writeFileSync(OUT, out);
  console.log('Wrote ' + path.relative(ROOT, OUT) + ' (' + Math.round(out.length / 1024) + ' KB, ' + PAGES.length + ' screens)');
}

main();
