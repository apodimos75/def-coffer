() => {
  const num = (s) => {
    const t = String(s || '').replace(/[^0-9.\-]/g, '');
    const n = parseFloat(t);
    return isNaN(n) ? 0 : n;
  };
  const table = document.querySelector('table');
  if (!table) throw new Error('coffer table not found');
  const headRow = table.querySelector('thead tr');
  const heads = Array.from(headRow.children).map((c, i) => {
    const tipEl = c.querySelector('[data-vl-tip],[title]');
    const img = c.querySelector('img[src*="chest-portrait"]');
    return {
      i: i,
      label: String(c.textContent || '').replace(/[▸◂]/g, '').trim(),
      tip: tipEl ? (tipEl.getAttribute('data-vl-tip') || tipEl.getAttribute('title') || '') : '',
      leaf: c.classList.contains('cf-leaf'),
      icon: img ? img.getAttribute('src').split('?')[0] : ''
    };
  });
  const find = (name) => { const h = heads.filter((x) => !x.leaf && x.label.toLowerCase() === name); return h.length ? h[0].i : -1; };
  const idx = { total: find('total'), crypts: find('crypts'), epic: find('epic monsters'), dark: find('dark omens'), trials: find('trials of olympus'), rag: find('ragnarok'), other: find('other') };
  const leaves = heads.filter((x) => x.leaf);
  const rows = [];
  Array.from(table.querySelectorAll('tbody tr')).forEach((tr) => {
    const cells = Array.from(tr.children);
    if (cells.length < 8) return;
    const rk = String(cells[0].innerText || '').trim();
    if (!/^\d+$/.test(rk)) return;
    const lines = String(cells[1].innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!lines.length) return;
    const val = (ci) => {
      if (ci < 0 || !cells[ci]) return 0;
      const d = cells[ci].querySelector('div');
      return d ? num(d.textContent) : 0;
    };
    // the small grey number under the crypt points is how many crypts were done
    const val2 = (ci) => {
      if (ci < 0 || !cells[ci]) return 0;
      const ds = cells[ci].querySelectorAll('div');
      return ds.length > 1 ? num(ds[1].textContent) : 0;
    };
    rows.push({
      r: parseInt(rk, 10),
      n: lines[0],
      left: lines.slice(1).some((l) => /^left/i.test(l)),
      tot: val(idx.total), cry: val(idx.crypts), cn: val2(idx.crypts), epic: val(idx.epic),
      dark: val(idx.dark), tri: val(idx.trials), rag: val(idx.rag), oth: val(idx.other),
      ev: leaves.map((l) => val(l.i))
    });
  });
  const m = String(document.body.innerText || '').match(/(This cycle|Last cycle|Cycle \d+)[^\n]*/);
  return {
    at: new Date().toISOString(),
    period: m ? m[0].trim() : '',
    events: leaves.map((l) => ({ name: (l.tip || '').replace(/\s*Chest$/i, '').trim(), tip: l.tip, icon: l.icon })),
    rows: rows
  };
}
