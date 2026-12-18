/*
 * SQL Visual Studio — screen runtime.
 * Renders the compiled screens in js/pages.js with Preact (vendor/preact.min.js).
 * A screen is { css, tpl, logic }: tpl is a JSON tree made by tools/build-pages.js,
 * logic returns a class with renderVals() that supplies the template's {{holes}}.
 */
(function (root) {
  'use strict';
  const preact = root.preact;
  const h = preact.h;
  const Pages = root.SVSPages || {};

  /* ---------------- theme: dark is the design; light is derived per colour ---------------- */
  const theme = { dark: true };
  const colorCache = new Map();

  function parseColor(s) {
    let m = /^#([0-9a-f]{3,8})$/i.exec(s);
    if (m) {
      let x = m[1];
      if (x.length === 3 || x.length === 4) x = x.split('').map(c => c + c).join('');
      const n = parseInt(x.slice(0, 6), 16);
      return [n >> 16, (n >> 8) & 255, n & 255, x.length === 8 ? parseInt(x.slice(6), 16) / 255 : 1];
    }
    m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
    if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
    return null;
  }
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [hh * 60, s, l];
  }
  function fromHsl(hh, s, l) {
    hh /= 360;
    const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    if (!s) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [Math.round(f(p, q, hh + 1 / 3) * 255), Math.round(f(p, q, hh) * 255), Math.round(f(p, q, hh - 1 / 3) * 255)];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // role: 'bg' surfaces, 'fg' text, 'bd' borders and lines
  function lightColor(str, role) {
    const key = role + str;
    if (colorCache.has(key)) return colorCache.get(key);
    const c = parseColor(str);
    let out = str;
    if (c && c[3] >= 0.5) {
      const [hh, s, l] = toHsl(c[0], c[1], c[2]);
      const neutral = s < 0.45 || l < 0.18;
      let s2 = s, l2 = l;
      if (neutral) {
        if (role === 'bg') { l2 = clamp(0.93 + l * 0.6, 0.9, 1); s2 = s * 0.5; }
        else if (role === 'bd') { l2 = clamp(1 - l * 0.68, 0.72, 0.92); s2 = s * 0.6; }
        else { l2 = clamp(1.05 - l, 0.1, 0.55); }
      } else {
        if (role === 'fg' && l > 0.55) l2 = 0.4;
        else if (role === 'bd' && l > 0.72) l2 = 0.55;
        else if (role === 'bg' && l > 0.8) l2 = 0.9;
      }
      const rgb = fromHsl(hh, s2, l2);
      out = c[3] < 1 ? 'rgba(' + rgb.join(',') + ',' + c[3] + ')' : '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    }
    colorCache.set(key, out);
    return out;
  }
  const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;
  const COLOR_TEST = /#[0-9a-fA-F]{3,8}\b|rgba?\(/;
  function roleOf(prop) {
    if (/^background/.test(prop)) return 'bg';
    if (prop === 'color' || prop === 'caret-color' || prop === '-webkit-text-fill-color') return 'fg';
    if (/shadow/.test(prop)) return null;
    if (/^(border|outline|fill|stroke|stop-color|text-decoration|column-rule)/.test(prop)) return 'bd';
    if (/^--/.test(prop)) return null;
    return null;
  }
  // A surface that is already light or a solid accent keeps its own colours (and so do its children).
  function solidSurface(decls) {
    for (const d of decls) {
      if (!/^background/.test(d[0])) continue;
      const cols = d[1].match(COLOR_RE) || [];
      for (const cs of cols) {
        const c = parseColor(cs); if (!c || c[3] < 0.6) continue;
        const [, s, l] = toHsl(c[0], c[1], c[2]);
        if (l > 0.8 || (s >= 0.45 && l >= 0.3 && l <= 0.72)) return true;
      }
    }
    return false;
  }
  function splitDecls(str) {
    const out = []; let depth = 0, cur = '';
    for (const ch of str) {
      if (ch === '(') depth++; else if (ch === ')') depth--;
      if (ch === ';' && !depth) { out.push(cur); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out.map(d => { const i = d.indexOf(':'); return i < 0 ? null : [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1)]; }).filter(Boolean);
  }
  const styleCache = new Map();
  // returns [mappedStyle, keepChildren]
  function mapStyle(str) {
    if (styleCache.has(str)) return styleCache.get(str);
    const decls = splitDecls(str);
    const keep = solidSurface(decls);
    let res;
    if (keep) res = [str, true];
    else res = [decls.map(([p, v]) => { const r = roleOf(p); return p + ':' + (r ? v.replace(COLOR_RE, m => lightColor(m, r)) : v); }).join(';'), false];
    styleCache.set(str, res);
    return res;
  }
  function mapCss(css) {
    return css.replace(/\{([^{}]*)\}/g, (m, body) => {
      if (!/:/.test(body)) return m;
      const decls = splitDecls(body);
      if (solidSurface(decls)) return m;
      return '{' + decls.map(([p, v]) => { const r = roleOf(p); return p + ':' + (r ? v.replace(COLOR_RE, x => lightColor(x, r)) : v); }).join(';') + '}';
    });
  }

  /* ---------------- page CSS injection (re-generated when the theme flips) ---------------- */
  const styleEls = {};
  function ensureCss(name) {
    const def = Pages[name];
    if (!def) return;
    let el = styleEls[name];
    if (!el) { el = document.createElement('style'); el.setAttribute('data-page', name); document.head.appendChild(el); styleEls[name] = el; }
    const want = theme.dark ? 'dark' : 'light';
    if (el.getAttribute('data-theme') === want) return;
    el.textContent = theme.dark ? def.css : mapCss(def.css);
    el.setAttribute('data-theme', want);
  }

  /* ---------------- DCLogic base class ---------------- */
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(update, cb) {
      const next = typeof update === 'function' ? update(this.state, this.props) : update;
      if (next) Object.assign(this.state, next);
      if (this.__host) this.__host.__rerender(cb); else if (cb) cb();
    }
  }

  const logicCache = {};
  function logicFor(name) {
    if (!logicCache[name]) logicCache[name] = Pages[name].logic(DCLogic);
    return logicCache[name];
  }

  /* ---------------- template -> vnodes ---------------- */
  function lookup(path, ctx) {
    const parts = path.split('.');
    let cur;
    const head = parts[0];
    if (ctx.scope && head in ctx.scope) cur = ctx.scope[head];
    else cur = ctx.vals[head];
    for (let i = 1; i < parts.length && cur != null; i++) cur = cur[parts[i]];
    return cur;
  }
  function value(v, ctx) {
    if (typeof v === 'string') return v;
    if (v == null) return v;
    if (v.h !== undefined) return lookup(v.h, ctx);
    if (v.v !== undefined) return v.v;
    if (v.p) return v.p.map(x => { const r = typeof x === 'string' ? x : value(x, ctx); return r == null ? '' : r; }).join('');
    return v;
  }
  const TEXT_INPUT = /^(text|search|email|url|tel|password|number|)$/i;
  function propsFor(node, ctx) {
    const props = {};
    const a = node.a;
    let keep = ctx.keep;
    for (const k in a) {
      let v = value(a[k], ctx);
      if (k.length > 2 && k[0] === 'o' && k[1] === 'n' && k[2] >= 'A' && k[2] <= 'Z') {
        if (typeof v !== 'function') continue;
        let ev = k;
        if (k === 'onChange' && (node.e === 'textarea' || (node.e === 'input' && TEXT_INPUT.test(String(value(a.type, ctx) || ''))))) ev = 'onInput';
        else if (k === 'onDoubleClick') ev = 'onDblClick';
        props[ev] = v;
        continue;
      }
      if (k === 'data-nomap') { keep = true; continue; }
      if (k === 'style' && typeof v === 'string' && !theme.dark && !keep) {
        const r = mapStyle(v); v = r[0]; if (r[1]) keep = true;
      }
      if (!theme.dark && !keep && typeof v === 'string' && (k === 'fill' || k === 'stroke' || k === 'stop-color' || k === 'color') && COLOR_TEST.test(v)) {
        const role = k === 'fill' && (node.e === 'text' || node.e === 'tspan') ? 'fg' : (k === 'fill' ? 'bg' : 'bd');
        v = v.replace(COLOR_RE, m => lightColor(m, role));
      }
      if (k === 'class') { props['class'] = v; continue; }
      if (v === undefined) continue;
      props[k] = v;
    }
    return [props, keep];
  }
  function renderList(nodes, ctx, out) {
    for (const n of nodes) {
      if (n.t !== undefined) {
        const v = value(n.t, ctx);
        if (v != null && v !== '' && typeof v !== 'boolean') out.push(typeof v === 'object' ? String(v) : v);
        else if (v === '') continue;
        continue;
      }
      if (n.f !== undefined) {
        const list = lookup(n.f, ctx);
        if (!list || typeof list.length !== 'number') continue;
        for (let i = 0; i < list.length; i++) {
          const scope = Object.create(ctx.scope || null);
          scope[n.as] = list[i];
          renderList(n.k, { vals: ctx.vals, scope, keep: ctx.keep }, out);
        }
        continue;
      }
      if (n.i !== undefined) {
        if (value(n.i, ctx)) renderList(n.k, ctx, out);
        continue;
      }
      if (n.c !== undefined) {
        const props = { __name: n.c };
        for (const k in n.a) props[k] = value(n.a[k], ctx);
        out.push(h(Host, props));
        continue;
      }
      const [props, keep] = propsFor(n, ctx);
      const kids = [];
      renderList(n.k, keep === ctx.keep ? ctx : { vals: ctx.vals, scope: ctx.scope, keep }, kids);
      out.push(h(n.e, props, kids.length ? kids : undefined));
    }
    return out;
  }

  /* ---------------- host component: one per screen / child ---------------- */
  const hosts = new Set();
  function cleanProps(p) { const o = {}; for (const k in p) if (k !== '__name' && k !== 'children') o[k] = p[k]; return o; }
  class Host extends preact.Component {
    constructor(props) {
      super(props);
      this.name = props.__name;
      ensureCss(this.name);
      const L = logicFor(this.name);
      this.logic = new L(cleanProps(props));
      this.logic.__host = this;
    }
    __rerender(cb) { if (!this.__gone) this.forceUpdate(cb); }
    componentDidMount() { hosts.add(this); if (this.logic.componentDidMount) this.logic.componentDidMount(); }
    componentWillUnmount() { this.__gone = true; hosts.delete(this); if (this.logic.componentWillUnmount) this.logic.componentWillUnmount(); }
    componentDidCatch(err) { this.__err = err; console.error(err); this.forceUpdate(); }
    render(props) {
      ensureCss(this.name);
      if (this.__err) return h('div', { class: 'svs-crash', role: 'alert' }, 'Something went wrong on this screen: ' + (this.__err.message || this.__err) + '. Reload the page to try again.');
      this.logic.props = cleanProps(props);
      let vals;
      try { vals = this.logic.renderVals() || {}; }
      catch (e) { console.error(e); return h('div', { class: 'svs-crash', role: 'alert' }, 'Something went wrong on this screen: ' + (e.message || e) + '. Reload the page to try again.'); }
      vals.$isDark = theme.dark; vals.$isLight = !theme.dark;
      vals.$themeLabel = theme.dark ? 'Switch to the light theme' : 'Switch to the dark theme';
      vals.$toggleTheme = () => SVS.setTheme(theme.dark ? 'light' : 'dark');
      // SQLiey, the scroll robot (js/ui/sqliey.js): its header button reflects whether it is on
      const bot = root.SQLiey;
      vals.$hasBot = !!bot; vals.$botOn = bot ? bot.isOn() : false;
      vals.$botTitle = vals.$botOn ? 'Hide SQLiey, the scroll robot' : 'Show SQLiey, the scroll robot';
      const kids = renderList(Pages[this.name].tpl, { vals, scope: null, keep: false }, []);
      return h('div', { class: 'pg-' + this.name + (this.name === 'ErDiagram' ? ' pg-child' : ' pg-root') }, kids);
    }
  }

  const SVS = {
    DCLogic,
    Host,
    theme,
    setTheme(t, silent) {
      theme.dark = t !== 'light';
      document.documentElement.dataset.theme = theme.dark ? 'dark' : 'light';
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme.dark ? '#0b0f19' : '#f4f6fb');
      if (!silent) { try { localStorage.setItem('sqlve.theme', JSON.stringify(theme.dark ? 'dark' : 'light')); } catch (e) { /* private mode */ } }
      Object.keys(styleEls).forEach(ensureCss);
      hosts.forEach(x => x.forceUpdate());
    },
    activeLogic() { let top = null; hosts.forEach(x => { if (x.name !== 'ErDiagram') top = x.logic; }); return top; },
    mount(name, el) { preact.render(h(Host, { __name: name, key: name }), el); },
    lightColor,
    mapStyle
  };
  root.SVS = SVS;
  if (root.addEventListener) root.addEventListener('sqliey:change', () => hosts.forEach(x => x.forceUpdate()));
})(typeof window !== 'undefined' ? window : this);
