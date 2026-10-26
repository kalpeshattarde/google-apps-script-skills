/* ==========================================================================
   Kit Charts — dependency-free SVG charts for HTML Service and mockups.
   Line/area, column/bar (grouped or stacked), donut, scatter, funnel, sparkline.

   Design rules (from the validated chart spec):
   2px lines · bars ≤24px with 4px rounded data-ends, square at the baseline ·
   2px surface gaps between touching fills · hairline solid gridlines ·
   one y-axis only · legend whenever there are 2+ series · every chart has a
   table view (the data is never color-only or hover-only) · labels inserted
   with textContent · colors come from CSS tokens so themes switch live.

   In production you can swap these for Google Charts (must be loaded from
   gstatic.com — its terms forbid self-hosting) or an inlined library.
   ========================================================================== */
(function (global) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const SERIES = 8;

  function svg(tag, attrs, style) {
    const el = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (style) Object.assign(el.style, style);
    return el;
  }
  function color(i) { return 'var(--series-' + ((i % SERIES) + 1) + ')'; }
  function text(x, y, value, cls, anchor) {
    const t = svg('text', { x: x, y: y, class: cls || 'axis-label', 'text-anchor': anchor || 'middle' });
    t.textContent = value;
    return t;
  }
  function niceStep(range, count) {
    const raw = range / Math.max(count, 1);
    const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
    const n = raw / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  }
  function ticks(min, max, count) {
    if (min === max) { max = min + 1; }
    const step = niceStep(max - min, count || 4);
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const out = [];
    for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v / step) * step);
    return out;
  }
  function compact(v) {
    const a = Math.abs(v);
    if (a >= 1e7) return (v / 1e7).toFixed(a >= 1e8 ? 0 : 1).replace(/\.0$/, '') + 'Cr';
    if (a >= 1e5) return (v / 1e5).toFixed(a >= 1e6 ? 0 : 1).replace(/\.0$/, '') + 'L';
    if (a >= 1e3) return (v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
    return String(Math.round(v * 100) / 100);
  }
  /** Column top with 4px rounded data-end, square at the baseline. */
  function barPath(x, y, w, h, radius, dir) {
    const r = Math.max(0, Math.min(radius, w / 2, Math.abs(h)));
    if (dir === 'right') { // horizontal bar from x to x+w, height h
      return 'M' + x + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) +
        'V' + (y + h - r) + 'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w - r) + ',' + (y + h) + 'H' + x + 'Z';
    }
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
      'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }

  /** Builds the shared frame: toolbar (table toggle), plot, tooltip, legend, table. */
  function frame(el, opts, renderTable) {
    el.classList.add('chart');
    while (el.firstChild) el.removeChild(el.firstChild);
    const toolbar = document.createElement('div');
    toolbar.className = 'chart-toolbar';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn btn-ghost btn-sm';
    toggle.textContent = 'Table view';
    toggle.setAttribute('aria-pressed', 'false');
    toolbar.appendChild(toggle);
    const plot = document.createElement('div');
    plot.style.position = 'relative';
    const tip = document.createElement('div');
    tip.className = 'chart-tooltip';
    tip.hidden = true;
    const legend = document.createElement('div');
    legend.className = 'chart-legend';
    const tableWrap = document.createElement('div');
    tableWrap.className = 'chart-table table-wrap';
    tableWrap.hidden = true;
    toggle.addEventListener('click', function () {
      const show = tableWrap.hidden;
      tableWrap.hidden = !show;
      plot.hidden = show;
      toggle.setAttribute('aria-pressed', String(show));
      toggle.textContent = show ? 'Chart view' : 'Table view';
      if (show) { while (tableWrap.firstChild) tableWrap.removeChild(tableWrap.firstChild); tableWrap.appendChild(renderTable()); }
    });
    if (opts.showToolbar !== false) el.appendChild(toolbar);
    el.appendChild(plot);
    plot.appendChild(tip);
    el.appendChild(legend);
    el.appendChild(tableWrap);
    return { plot: plot, tip: tip, legend: legend, toggle: toggle };
  }

  function table(headers, rows) {
    const t = document.createElement('table');
    t.className = 'table table-compact';
    const thead = t.createTHead().insertRow();
    headers.forEach(function (h, i) { const th = document.createElement('th'); th.textContent = h; if (i) th.className = 'num'; thead.appendChild(th); });
    const tb = t.createTBody();
    rows.forEach(function (r) { const tr = tb.insertRow(); r.forEach(function (c, i) { const td = tr.insertCell(); td.textContent = c; if (i) td.className = 'num'; }); });
    return t;
  }

  function legendItems(legend, names, kind) {
    while (legend.firstChild) legend.removeChild(legend.firstChild);
    if (names.length < 2) return; // a single series is named by the title
    names.forEach(function (n, i) {
      const k = document.createElement('span');
      k.className = 'key';
      const sw = document.createElement('span');
      sw.className = kind === 'line' ? 'line-key' : 'swatch';
      sw.style.background = color(i);
      k.appendChild(sw);
      k.appendChild(document.createTextNode(n));
      legend.appendChild(k);
    });
  }

  function showTip(tip, plotEl, x, y, title, rows) {
    while (tip.firstChild) tip.removeChild(tip.firstChild);
    const head = document.createElement('div');
    head.className = 'tt-title';
    head.textContent = title;
    tip.appendChild(head);
    rows.forEach(function (r) {
      const row = document.createElement('div');
      row.className = 'tt-row';
      const key = document.createElement('span');
      key.className = 'tt-key';
      key.style.background = r.color;
      const val = document.createElement('strong');
      val.textContent = r.value;
      const name = document.createElement('span');
      name.className = 'muted';
      name.textContent = r.name;
      row.appendChild(key); row.appendChild(val); row.appendChild(name);
      tip.appendChild(row);
    });
    tip.hidden = false;
    const w = plotEl.clientWidth;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(x + 12, w - tw)) + 'px';
    tip.style.top = Math.max(0, y - 10) + 'px';
  }

  /** Removes the previous drawing (an SVG or the "no data" note) before a redraw. */
  function clearPlot(plot) {
    Array.prototype.slice.call(plot.querySelectorAll('svg, .chart-empty')).forEach(function (n) { n.remove(); });
  }
  /** Nothing to draw (e.g. a period without data): one sentence instead of an empty or broken axis. */
  function noData(plot, o) {
    const p = document.createElement('p');
    p.className = 'chart-empty';
    p.textContent = o.emptyText || 'No data for this period.';
    plot.appendChild(p);
  }

  function responsive(el, draw) {
    let last = 0;
    const run = function () {
      const w = el.clientWidth || el.parentNode.clientWidth || 600;
      if (Math.abs(w - last) < 2) return;
      last = w;
      draw(w);
    };
    if (global.ResizeObserver) {
      // Draw in the next frame, not inside the observer's callback: drawing changes the element's height,
      // and a size change while observations are being delivered makes the browser fire "ResizeObserver
      // loop completed with undelivered notifications" on window (MDN ResizeObserver, Observation Errors).
      let frame = 0;
      const next = function () { frame = 0; run(); };
      const ro = new ResizeObserver(function () {
        if (!frame) frame = global.requestAnimationFrame ? global.requestAnimationFrame(next) : global.setTimeout(next, 16);
      });
      ro.observe(el);
      return { redraw: function () { last = 0; run(); }, destroy: function () {
        ro.disconnect();
        if (frame) { if (global.cancelAnimationFrame) global.cancelAnimationFrame(frame); else global.clearTimeout(frame); frame = 0; }
      } };
    }
    global.addEventListener('resize', run);
    run();
    return { redraw: function () { last = 0; run(); }, destroy: function () { global.removeEventListener('resize', run); } };
  }

  // -------------------------------------------------------------- line / area
  function line(el, opts) {
    const o = Object.assign({ height: 240, area: false, format: compact, xFormat: String }, opts);
    const names = o.series.map(function (s) { return s.name; });
    const parts = frame(el, o, function () {
      return table(['', ].concat(names), o.x.map(function (x, i) { return [o.xFormat(x)].concat(o.series.map(function (s) { return s.values[i] === null ? '—' : o.format(s.values[i]); })); }));
    });
    legendItems(parts.legend, names, 'line'); // legend mirrors the mark: lines get line keys

    const r = responsive(parts.plot, function (width) {
      clearPlot(parts.plot);
      const H = o.height;
      const all = [].concat.apply([], o.series.map(function (s) { return s.values.filter(function (v) { return v !== null && v !== undefined; }); }));
      if (!o.x.length || !all.length) return noData(parts.plot, o);
      const yt = ticks(Math.min(0, Math.min.apply(null, all)), Math.max.apply(null, all), 4);
      const labelW = Math.max.apply(null, yt.map(function (t) { return o.format(t).length; })) * 6.5 + 10;
      const pad = { l: labelW, r: 12, t: 10, b: 26 };
      const W = width;
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const n = o.x.length;
      const xs = function (i) { return pad.l + (n === 1 ? pw / 2 : (i * pw) / (n - 1)); };
      const ys = function (v) { return pad.t + ph - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * ph; };
      const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', tabindex: '0', 'aria-label': (o.title || 'Line chart') + '. Use Table view for values; arrow keys move the readout.' });

      yt.forEach(function (t) {
        root.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: ys(t), y2: ys(t), class: t === 0 ? 'baseline' : 'gridline' }));
        root.appendChild(text(pad.l - 8, ys(t) + 4, o.format(t), 'axis-label', 'end'));
      });
      const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(pw / 72))));
      const xIdx = [];
      for (let i = 0; i < n; i += every) xIdx.push(i);
      if (xIdx[xIdx.length - 1] !== n - 1) {
        // Always label the last point, but never let it collide with the previous label.
        if ((n - 1) - xIdx[xIdx.length - 1] < every * 0.7) xIdx[xIdx.length - 1] = n - 1; else xIdx.push(n - 1);
      }
      xIdx.forEach(function (i) { root.appendChild(text(xs(i), H - 8, o.xFormat(o.x[i]), 'axis-label', i === n - 1 && n > 1 ? 'end' : i === 0 && n > 1 ? 'start' : 'middle')); });

      o.series.forEach(function (s, si) {
        const pts = s.values.map(function (v, i) { return v === null || v === undefined ? null : [xs(i), ys(v)]; });
        let d = '';
        pts.forEach(function (p, i) { if (p) d += (d && pts[i - 1] ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); });
        // Area wash only on the primary series: overlapping washes mix into a muddy third color.
        if (o.area && si === 0 && pts[0] && pts[pts.length - 1]) {
          const areaD = d + 'L' + pts[pts.length - 1][0] + ',' + ys(Math.max(0, yt[0])) + 'L' + pts[0][0] + ',' + ys(Math.max(0, yt[0])) + 'Z';
          root.appendChild(svg('path', { d: areaD }, { fill: color(si), opacity: '0.1' }));
        }
        root.appendChild(svg('path', { d: d, fill: 'none', 'stroke-width': '2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, { stroke: color(si) }));
        const lastIdx = s.values.length - 1;
        if (pts[lastIdx]) root.appendChild(svg('circle', { cx: pts[lastIdx][0], cy: pts[lastIdx][1], r: 4, 'stroke-width': 2 }, { fill: color(si), stroke: 'var(--surface)' }));
      });
      if (o.series.length === 1) {
        const s = o.series[0], li = s.values.length - 1;
        if (s.values[li] !== null) root.appendChild(text(Math.min(xs(li), W - pad.r - 4), ys(s.values[li]) - 10, o.format(s.values[li]), 'value-label', 'end'));
      }

      const cross = svg('line', { y1: pad.t, y2: pad.t + ph, class: 'crosshair', visibility: 'hidden' });
      const dots = o.series.map(function (s, si) { return svg('circle', { r: 4, 'stroke-width': 2, visibility: 'hidden' }, { fill: color(si), stroke: 'var(--surface)' }); });
      root.appendChild(cross);
      dots.forEach(function (d) { root.appendChild(d); });
      const hit = svg('rect', { x: pad.l, y: pad.t, width: pw, height: ph, fill: 'transparent' });
      root.appendChild(hit);
      parts.plot.appendChild(root);

      let idx = -1;
      function show(i) {
        idx = Math.max(0, Math.min(n - 1, i));
        const x = xs(idx);
        cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
        o.series.forEach(function (s, si) {
          const v = s.values[idx];
          if (v === null || v === undefined) { dots[si].setAttribute('visibility', 'hidden'); return; }
          dots[si].setAttribute('cx', x); dots[si].setAttribute('cy', ys(v)); dots[si].setAttribute('visibility', 'visible');
        });
        const scale = parts.plot.clientWidth / W;
        showTip(parts.tip, parts.plot, x * scale, pad.t, o.xFormat(o.x[idx]), o.series.map(function (s, si) {
          return { name: s.name, value: s.values[idx] === null ? '—' : o.format(s.values[idx]), color: color(si) };
        }));
      }
      function hide() { cross.setAttribute('visibility', 'hidden'); dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); }); parts.tip.hidden = true; }
      hit.addEventListener('pointermove', function (e) {
        const rect = root.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (W / rect.width);
        show(Math.round(((x - pad.l) / pw) * (n - 1)));
      });
      hit.addEventListener('pointerleave', hide);
      root.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx < 0 ? n - 1 : idx - 1); }
        else if (e.key === 'Escape') hide();
      });
      root.addEventListener('blur', hide);
    });
    return api(el, r, function (next) { return line(el, Object.assign({}, o, next)); });
  }

  // -------------------------------------------------------------- bars
  function bar(el, opts) {
    const o = Object.assign({ height: 240, stacked: false, horizontal: false, format: compact }, opts);
    const names = o.series.map(function (s) { return s.name; });
    const parts = frame(el, o, function () {
      return table([''].concat(names), o.categories.map(function (c, i) { return [c].concat(o.series.map(function (s) { return o.format(s.values[i]); })); }));
    });
    legendItems(parts.legend, names, 'bar');

    const r = responsive(parts.plot, function (width) {
      clearPlot(parts.plot);
      const nC = o.categories.length, nS = o.series.length;
      if (!nC || !nS) return noData(parts.plot, o);
      const totals = o.categories.map(function (_, i) { return o.series.reduce(function (a, s) { return a + (Number(s.values[i]) || 0); }, 0); });
      const maxV = o.stacked ? Math.max.apply(null, totals) : Math.max.apply(null, [].concat.apply([], o.series.map(function (s) { return s.values; })));
      const vt = ticks(0, Math.max(maxV, 0) || 1, 4);
      const vmax = vt[vt.length - 1];
      const W = width;
      const root = svg('svg', { role: 'img', 'aria-label': (o.title || 'Bar chart') + '. Use Table view for values.' });
      const marks = [];

      if (!o.horizontal) {
        const H = o.height;
        const labelW = Math.max.apply(null, vt.map(function (t) { return o.format(t).length; })) * 6.5 + 10;
        const pad = { l: labelW, r: 8, t: 16, b: 26 };
        const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
        const band = pw / nC;
        const ys = function (v) { return pad.t + ph - (v / vmax) * ph; };
        root.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        vt.forEach(function (t) {
          root.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: ys(t), y2: ys(t), class: t === 0 ? 'baseline' : 'gridline' }));
          root.appendChild(text(pad.l - 8, ys(t) + 4, o.format(t), 'axis-label', 'end'));
        });
        const every = Math.max(1, Math.ceil(nC / Math.max(2, Math.floor(pw / 64))));
        o.categories.forEach(function (c, i) {
          const cx = pad.l + band * i + band / 2;
          if (i % every === 0) root.appendChild(text(cx, H - 8, c));
          if (o.stacked) {
            const bw = Math.min(24, band * 0.6);
            let acc = 0;
            o.series.forEach(function (s, si) {
              const v = Number(s.values[i]) || 0;
              if (!v) return;
              const y0 = ys(acc), y1 = ys(acc + v);
              acc += v;
              const isTop = o.series.slice(si + 1).every(function (n) { return !Number(n.values[i]); });
              const h = Math.max(0, (y0 - y1) - (isTop ? 0 : 2)); // 2px surface gap above every non-top segment
              const yTop = y0 - h;
              const d = isTop ? barPath(cx - bw / 2, yTop, bw, h, 4)
                : 'M' + (cx - bw / 2) + ',' + y0 + 'V' + yTop + 'H' + (cx + bw / 2) + 'V' + y0 + 'Z';
              const p = svg('path', { d: d, tabindex: '0' }, { fill: color(si) });
              marks.push({ node: p, x: cx, y: yTop, title: c, rows: o.series.map(function (ss, k) { return { name: ss.name, value: o.format(ss.values[i]), color: color(k) }; }) });
              root.appendChild(p);
            });
          } else {
            const gap = 2;
            const bw = Math.min(24, (band * 0.7 - gap * (nS - 1)) / nS);
            const groupW = bw * nS + gap * (nS - 1);
            o.series.forEach(function (s, si) {
              const v = Number(s.values[i]) || 0;
              const x = cx - groupW / 2 + si * (bw + gap);
              const h = ys(0) - ys(v);
              const p = svg('path', { d: barPath(x, ys(v), bw, h, 4), tabindex: '0' }, { fill: color(si) });
              marks.push({ node: p, x: x + bw / 2, y: ys(v), title: c, rows: [{ name: s.name, value: o.format(v), color: color(si) }] });
              root.appendChild(p);
              if (nS === 1 && bw >= 16 && nC <= 12) root.appendChild(text(x + bw / 2, ys(v) - 5, o.format(v), 'value-label'));
            });
          }
        });
      } else {
        const rowH = 32;
        const H = nC * rowH + 24;
        const labelW = Math.min(160, Math.max.apply(null, o.categories.map(function (c) { return String(c).length; })) * 7 + 12);
        const pad = { l: labelW, r: 56, t: 4, b: 20 };
        const pw = W - pad.l - pad.r;
        const xs = function (v) { return pad.l + (v / vmax) * pw; };
        root.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
        vt.forEach(function (t) { root.appendChild(svg('line', { x1: xs(t), x2: xs(t), y1: pad.t, y2: H - pad.b, class: t === 0 ? 'baseline' : 'gridline' })); });
        o.categories.forEach(function (c, i) {
          const y = pad.t + i * rowH + (rowH - 18) / 2;
          root.appendChild(text(pad.l - 8, y + 13, c, 'axis-label', 'end'));
          const v = Number(o.series[0].values[i]) || 0;
          const p = svg('path', { d: barPath(pad.l, y, xs(v) - pad.l, 18, 4, 'right'), tabindex: '0' }, { fill: color(0) });
          marks.push({ node: p, x: xs(v), y: y, title: c, rows: [{ name: o.series[0].name, value: o.format(v), color: color(0) }] });
          root.appendChild(p);
          root.appendChild(text(xs(v) + 6, y + 13, o.format(v), 'value-label', 'start'));
        });
      }
      parts.plot.appendChild(root);
      marks.forEach(function (m) {
        const on = function () {
          m.node.style.filter = 'brightness(1.12)';
          const scale = parts.plot.clientWidth / W;
          showTip(parts.tip, parts.plot, m.x * scale, m.y * scale - 20, m.title, m.rows);
        };
        const off = function () { m.node.style.filter = ''; parts.tip.hidden = true; };
        m.node.addEventListener('pointerenter', on); m.node.addEventListener('focus', on);
        m.node.addEventListener('pointerleave', off); m.node.addEventListener('blur', off);
        if (o.onSelect) {
          // Drill-down: click or Enter/Space on a mark reports its category index.
          m.node.style.cursor = 'pointer';
          m.node.setAttribute('role', 'button');
          m.node.setAttribute('aria-label', m.title + ': ' + m.rows.map(function (x) { return x.name + ' ' + x.value; }).join(', ') + '. Press Enter for details.');
          m.node.addEventListener('click', function () { o.onSelect(o.categories.indexOf(m.title)); });
          m.node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onSelect(o.categories.indexOf(m.title)); } });
        }
      });
    });
    return api(el, r, function (next) { return bar(el, Object.assign({}, o, next)); });
  }

  // -------------------------------------------------------------- donut
  function donut(el, opts) {
    const o = Object.assign({ height: 220, format: compact }, opts);
    const items = o.items.filter(function (it) { return Number(it.value) > 0; });
    const total = items.reduce(function (a, it) { return a + Number(it.value); }, 0);
    const parts = frame(el, o, function () { return table(['', 'Value', 'Share'], items.map(function (it) { return [it.label, o.format(it.value), Math.round((it.value / total) * 100) + '%']; })); });
    legendItems(parts.legend, items.map(function (it) { return it.label + ' · ' + Math.round((it.value / total) * 100) + '%'; }), 'bar');
    const r = responsive(parts.plot, function (width) {
      clearPlot(parts.plot);
      if (!total) return noData(parts.plot, o);
      const H = o.height, W = width;
      const R = Math.min(H, W) / 2 - 4, r0 = R * 0.62, cx = W / 2, cy = H / 2;
      const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': (o.title || 'Donut chart') + '. Use Table view for values.' });
      let a = -Math.PI / 2;
      items.forEach(function (it, i) {
        const sweep = (it.value / total) * Math.PI * 2;
        const a2 = a + sweep;
        const large = sweep > Math.PI ? 1 : 0;
        const p = function (rad, ang) { return (cx + rad * Math.cos(ang)).toFixed(2) + ',' + (cy + rad * Math.sin(ang)).toFixed(2); };
        const d = items.length === 1
          ? 'M' + (cx - R) + ',' + cy + 'a' + R + ',' + R + ' 0 1,0 ' + 2 * R + ',0a' + R + ',' + R + ' 0 1,0 ' + -2 * R + ',0M' + (cx - r0) + ',' + cy + 'a' + r0 + ',' + r0 + ' 0 1,1 ' + 2 * r0 + ',0a' + r0 + ',' + r0 + ' 0 1,1 ' + -2 * r0 + ',0'
          : 'M' + p(R, a) + 'A' + R + ',' + R + ' 0 ' + large + ',1 ' + p(R, a2) + 'L' + p(r0, a2) + 'A' + r0 + ',' + r0 + ' 0 ' + large + ',0 ' + p(r0, a) + 'Z';
        const seg = svg('path', { d: d, 'stroke-width': 2, tabindex: '0', 'fill-rule': 'evenodd' }, { fill: color(i), stroke: 'var(--surface)' });
        const mid = a + sweep / 2;
        const on = function () {
          seg.style.filter = 'brightness(1.12)';
          const scale = parts.plot.clientWidth / W;
          showTip(parts.tip, parts.plot, (cx + R * 0.8 * Math.cos(mid)) * scale, (cy + R * 0.8 * Math.sin(mid)) * scale, it.label, [{ name: Math.round((it.value / total) * 100) + '%', value: o.format(it.value), color: color(i) }]);
        };
        const off = function () { seg.style.filter = ''; parts.tip.hidden = true; };
        seg.addEventListener('pointerenter', on); seg.addEventListener('focus', on);
        seg.addEventListener('pointerleave', off); seg.addEventListener('blur', off);
        root.appendChild(seg);
        a = a2;
      });
      const t1 = text(cx, cy + 2, o.format(total), 'value-label');
      t1.style.fontSize = '20px'; t1.style.fill = 'var(--text)';
      root.appendChild(t1);
      root.appendChild(text(cx, cy + 20, o.centerLabel || 'Total'));
      parts.plot.appendChild(root);
    });
    return api(el, r, function (next) { return donut(el, Object.assign({}, o, next)); });
  }

  // -------------------------------------------------------------- scatter
  function scatter(el, opts) {
    const o = Object.assign({ height: 260, xFormat: compact, yFormat: compact, xLabel: 'x', yLabel: 'y' }, opts);
    const names = o.series.map(function (s) { return s.name; });
    const parts = frame(el, o, function () {
      return table(['Series', 'Label', o.xLabel, o.yLabel], [].concat.apply([], o.series.map(function (s) { return s.points.map(function (p) { return [s.name, p.label || '', o.xFormat(p.x), o.yFormat(p.y)]; }); })));
    });
    legendItems(parts.legend, names, 'bar');
    const r = responsive(parts.plot, function (width) {
      clearPlot(parts.plot);
      const pts = [].concat.apply([], o.series.map(function (s) { return s.points; }));
      if (!pts.length) return noData(parts.plot, o);
      const xt = ticks(Math.min.apply(null, pts.map(function (p) { return p.x; })), Math.max.apply(null, pts.map(function (p) { return p.x; })), 5);
      const yt = ticks(Math.min(0, Math.min.apply(null, pts.map(function (p) { return p.y; }))), Math.max.apply(null, pts.map(function (p) { return p.y; })), 4);
      const W = width, H = o.height, pad = { l: 44, r: 12, t: 10, b: 36 };
      const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
      const xs = function (v) { return pad.l + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * pw; };
      const ys = function (v) { return pad.t + ph - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * ph; };
      const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': (o.title || 'Scatter chart') + '. Use Table view for values.' });
      yt.forEach(function (t) { root.appendChild(svg('line', { x1: pad.l, x2: W - pad.r, y1: ys(t), y2: ys(t), class: t === yt[0] ? 'baseline' : 'gridline' })); root.appendChild(text(pad.l - 8, ys(t) + 4, o.yFormat(t), 'axis-label', 'end')); });
      xt.forEach(function (t) { root.appendChild(text(xs(t), H - 18, o.xFormat(t))); });
      root.appendChild(text(pad.l + pw / 2, H - 2, o.xLabel));
      o.series.forEach(function (s, si) {
        s.points.forEach(function (p) {
          const g = svg('g', { tabindex: '0' });
          g.appendChild(svg('circle', { cx: xs(p.x), cy: ys(p.y), r: 12, fill: 'transparent' })); // hit target ≥ 24px
          const dot = svg('circle', { cx: xs(p.x), cy: ys(p.y), r: 4, 'stroke-width': 2 }, { fill: color(si), stroke: 'var(--surface)' });
          g.appendChild(dot);
          const on = function () {
            dot.setAttribute('r', 6);
            const scale = parts.plot.clientWidth / W;
            showTip(parts.tip, parts.plot, xs(p.x) * scale, ys(p.y) * scale - 24, p.label || s.name, [{ name: o.xLabel, value: o.xFormat(p.x), color: color(si) }, { name: o.yLabel, value: o.yFormat(p.y), color: color(si) }]);
          };
          const off = function () { dot.setAttribute('r', 4); parts.tip.hidden = true; };
          g.addEventListener('pointerenter', on); g.addEventListener('focus', on);
          g.addEventListener('pointerleave', off); g.addEventListener('blur', off);
          root.appendChild(g);
        });
      });
      parts.plot.appendChild(root);
    });
    return api(el, r, function (next) { return scatter(el, Object.assign({}, o, next)); });
  }

  // -------------------------------------------------------------- funnel
  function funnel(el, opts) {
    const o = Object.assign({ format: compact }, opts);
    // Conversion between stages; '—' when the earlier stage is 0 (real data: a period with no leads yet).
    const ratio = function (a, b) { return b ? Math.round((a / b) * 100) + '%' : '—'; };
    const parts = frame(el, o, function () {
      return table(['Stage', 'Count', 'From previous', 'From first'], o.stages.map(function (s, i) {
        return [s.label, o.format(s.value), i ? ratio(s.value, o.stages[i - 1].value) : '—', ratio(s.value, o.stages[0].value)];
      }));
    });
    const r = responsive(parts.plot, function (width) {
      clearPlot(parts.plot);
      if (!o.stages.length) return noData(parts.plot, o);
      const rowH = 40, W = width, H = o.stages.length * rowH;
      const labelW = Math.min(140, W * 0.3), pad = { l: labelW, r: 96 };
      // Scale to the largest stage: with real data a later stage can exceed the first.
      const max = Math.max.apply(null, o.stages.map(function (s) { return s.value || 0; }).concat([1]));
      const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': (o.title || 'Funnel') + '. Use Table view for values.' });
      o.stages.forEach(function (s, i) {
        const y = i * rowH + 8, w = Math.max(2, ((W - pad.l - pad.r) * s.value) / max);
        root.appendChild(text(pad.l - 10, y + 17, s.label, 'axis-label', 'end'));
        root.appendChild(svg('path', { d: barPath(pad.l, y, w, 24, 4, 'right') }, { fill: color(0), opacity: String(1 - i * 0.12) }));
        const conv = i && o.stages[i - 1].value ? ' · ' + ratio(s.value, o.stages[i - 1].value) : '';
        root.appendChild(text(pad.l + w + 8, y + 17, o.format(s.value) + conv, 'value-label', 'start'));
      });
      parts.plot.appendChild(root);
    });
    return api(el, r, function (next) { return funnel(el, Object.assign({}, o, next)); });
  }

  // -------------------------------------------------------------- sparkline
  function sparkline(el, values, opts) {
    const o = Object.assign({ height: 32, width: 120 }, opts);
    while (el.firstChild) el.removeChild(el.firstChild);
    const W = o.width, H = o.height, n = values.length;
    if (!n) {
      const none = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': o.label ? o.label + ': no data' : 'No data' });
      el.appendChild(none);
      return none;
    }
    const min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    const xs = function (i) { return 2 + (i * (W - 4)) / Math.max(1, n - 1); };
    const ys = function (v) { return H - 3 - ((v - min) / (max - min || 1)) * (H - 6); };
    const root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': o.label || ('Trend from ' + values[0] + ' to ' + values[n - 1]) });
    root.appendChild(svg('path', { d: values.map(function (v, i) { return (i ? 'L' : 'M') + xs(i).toFixed(1) + ',' + ys(v).toFixed(1); }).join(''), fill: 'none', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, { stroke: 'var(--text-3)' }));
    root.appendChild(svg('circle', { cx: xs(n - 1), cy: ys(values[n - 1]), r: 3 }, { fill: 'var(--primary)' }));
    el.appendChild(root);
    return root;
  }

  function api(el, r, rebuild) {
    return {
      update: function (next) { r.destroy(); return rebuild(next); },
      setLoading: function (on) { el.classList.toggle('is-refreshing', !!on); },
      destroy: function () { r.destroy(); while (el.firstChild) el.removeChild(el.firstChild); }
    };
  }

  global.Charts = { line: line, bar: bar, donut: donut, scatter: scatter, funnel: funnel, sparkline: sparkline, compact: compact, ticks: ticks };
})(window);
