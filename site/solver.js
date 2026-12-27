// All lengths are integer millimetres. Width is parallel to stock grain.
export const example = {
  kerf: 3, rotate: false,
  stock: { w: 2440, h: 1220, price: 84 },
  scraps: [{ w: 1320, h: 450 }, { w: 1250, h: 405 }],
  parts: [
    { name: 'Top & base', w: 1850, h: 410, q: 2 },
    { name: 'Sides', w: 640, h: 410, q: 2 },
    { name: 'Dividers', w: 604, h: 390, q: 2 },
    { name: 'Shelves', w: 580, h: 360, q: 2 },
    { name: 'Back rails', w: 1814, h: 110, q: 2 }
  ]
};

const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const dimensions = r => r && int(r.w, 1, 5000) && int(r.h, 1, 5000);
const area = r => r.w * r.h;
const id = i => String.fromCharCode(65 + i);

export function validate(j) {
  if (!dimensions(j.stock) || !Number.isFinite(j.stock.price) ||
      j.stock.price < 0 || j.stock.price > 9999 ||
      Math.abs(j.stock.price * 100 - Math.round(j.stock.price * 100)) > 1e-7)
    throw Error('Use a 1–5000 mm sheet and a price between $0 and $9999, to the cent.');
  if (!int(j.kerf, 0, 20) || typeof j.rotate !== 'boolean')
    throw Error('Use a whole kerf between 0 and 20 mm and a grain setting.');
  if (!Array.isArray(j.scraps) || j.scraps.length > 8 || !j.scraps.every(dimensions))
    throw Error('Use up to eight offcuts with whole dimensions of 1–5000 mm.');
  if (!Array.isArray(j.parts) || !int(j.parts.length, 1, 16) ||
      !j.parts.every(p => dimensions(p) && int(p.q, 1, 32) && typeof p.name === 'string' &&
        p.name.trim() && p.name.length <= 30) ||
      j.parts.reduce((n,p) => n + p.q, 0) > 64)
    throw Error('Enter 1–16 named rows, 1–5000 mm whole dimensions and 1–32 per row, up to 64 pieces.');
}

function expand(j) {
  return j.parts.flatMap((p, row) => Array.from({length:p.q}, (_, i) =>
    ({ row, w:p.w, h:p.h, code:id(row) + (i+1) })));
}

function sheet(r, label, remnant) {
  return { label, w:r.w, h:r.h, remnant, parts:[], cuts:[],
    free:[{x:0, y:0, w:r.w, h:r.h}] };
}

// Give each new panel the upper-left corner of a free rectangle. Slice its parent
// first, then the strip containing the panel. Each cut runs all the way across.
function place(b, index, p, first, kerf) {
  const r = b.free.splice(index, 1)[0];
  for (const axis of [first, first === 'w' ? 'h' : 'w']) {
    if (r[axis] === p[axis]) continue;
    const along = axis === 'w' ? 'x' : 'y';
    b.cuts.push({parent:{...r}, axis, keep:p[axis], code:p.code});
    const spare = {...r};
    spare[axis] -= p[axis] + kerf;
    spare[along] += p[axis] + kerf;
    if (spare[axis] > 0) b.free.push(spare);
    r[axis] = p[axis];
  }
  b.parts.push({...p, x:r.x, y:r.y});
}

function attempt(j, order, scraps, split, preferScrap) {
  const boards = scraps.map((r,i) => sheet(r, 'Offcut ' + (i+1), true));
  let bought = 0;
  for (const p of order) {
    const fresh = sheet(j.stock, 'Sheet ' + (bought+1), false);
    let best;
    const options = [p];
    if (j.rotate && p.w !== p.h) options.push({...p, w:p.h, h:p.w, rotated:true});
    // Fresh stock is only opened when no existing rectangle can take this panel.
    for (const b of [...boards, fresh]) {
      if (b === fresh && best) break;
      for (const [i, r] of b.free.entries()) for (const part of options) {
        const dx = r.w - part.w, dy = r.h - part.h;
        if ((dx !== 0 && dx < j.kerf) || (dy !== 0 && dy < j.kerf)) continue;
        const score = area(r) - area(part) + (preferScrap && !b.remnant ? 3e7 : 0);
        if (!best || score < best.score) {
          const first = split || (dx*r.h >= dy*r.w ? 'w' : 'h');
          best = {b, i, part, first, score};
        }
      }
    }
    if (!best) return null;
    if (best.b === fresh) { boards.push(fresh); bought++; }
    place(best.b, best.i, best.part, best.first, j.kerf);
  }
  const used = boards.filter(b => b.parts.length).sort((a,b) => Number(a.remnant)-Number(b.remnant));
  const total = used.reduce((n,b) => n+area(b), 0);
  return { boards:used, bought, reused:used.length-bought, total,
    price:bought * Math.round(j.stock.price*100) / 100,
    yield:Math.round(order.reduce((n,p) => n+area(p),0)*1000 / total)/10,
    cuts:used.reduce((n,b) => n+b.cuts.length,0) };
}

export function solve(j, reuse, baseline) {
  validate(j);
  const pieces = expand(j);
  let best = reuse ? (baseline === undefined ? solve(j, false) : baseline) : null;
  if (reuse && !j.scraps.length) return best;
  for (const metric of [area, p=>p.w, p=>p.h, p=>Math.max(p.w,p.h)]) {
    const order = [...pieces].sort((a,b) => metric(b)-metric(a));
    for (const split of [null,'h','w']) for (const preferred of (reuse?[true,false]:[false])) {
      const layout = attempt(j, order, reuse ? j.scraps : [], split, preferred);
      if (!layout) continue;
      if (!best || layout.bought < best.bought || (layout.bought === best.bought &&
          (layout.total < best.total || (layout.total === best.total && layout.cuts < best.cuts)))) best = layout;
    }
  }
  return best;
}

// Independent certificate: replay each cut against live rectangles. Match every
// terminal rectangle to exactly one requested part or declared leftover.
export function verify(j, plan) {
  validate(j);
  if (!plan) throw Error('No layout found. Check dimensions, grain and saw width.');
  const need = new Map(expand(j).map(p => [p.code,p]));
  const sources = new Set();
  let purchased = 0, removed = 0, products = 0, spare = 0, stock = 0, steps = 0;
  const same = (a,b) => ['x','y','w','h'].every(k => a[k] === b[k]);
  for (const b of plan.boards) {
    const src = b.remnant ? j.scraps.find((r,i) => 'Offcut '+(i+1) === b.label) : j.stock;
    if (!src || src.w !== b.w || src.h !== b.h || sources.has(b.label)) throw Error('Invalid stock.');
    sources.add(b.label);
    if (!b.remnant && b.label!=='Sheet '+(++purchased)) throw Error('Unexpected new sheet label.');
    stock += area(src);
    const live = [{x:0, y:0, w:b.w, h:b.h}];
    function take(r) {
      const i = live.findIndex(v => same(v,r));
      if (i < 0) throw Error('Rectangle cannot be recovered from these cuts.');
      live.splice(i,1);
    }
    for (const {parent, axis, keep, code} of b.cuts) {
      take(parent);
      if (!['w','h'].includes(axis) || !int(keep,1,parent[axis]-1) ||
          keep+j.kerf>parent[axis]) throw Error('Invalid saw clearance.');
      const target = b.parts.find(p=>p.code===code);
      if (!target || target.x!==parent.x || target.y!==parent.y || target[axis]!==keep)
        throw Error('Cut label does not match the panel.');
      const along = axis === 'w' ? 'x' : 'y';
      const rest = {...parent};
      rest[axis] -= keep + j.kerf;
      rest[along] += keep + j.kerf;
      removed += j.kerf * parent[axis==='w'?'h':'w'];
      live.push({...parent, [axis]:keep});
      if (rest[axis]) live.push(rest);
      steps++;
    }
    for (const p of b.parts) {
      take(p);
      const req = need.get(p.code);
      if (!req || p.row !== req.row || (p.rotated ? !j.rotate || req.w!==p.h || req.h!==p.w :
          req.w!==p.w || req.h!==p.h)) throw Error('Part or grain mismatch.');
      products += area(p);
      need.delete(p.code);
    }
    for (const r of b.free) { take(r); spare += area(r); }
    if (live.length) throw Error('Unaccounted remainder.');
  }
  if (need.size || products+removed+spare !== stock || purchased !== plan.bought ||
      plan.reused !== sources.size-purchased || stock !== plan.total || steps !== plan.cuts ||
      plan.yield !== Math.round(products*1000/stock)/10 ||
      plan.price !== purchased*Math.round(j.stock.price*100)/100) throw Error('Invalid packing totals.');
  return { parts:expand(j).length, cuts:steps, stock, products, kerfLoss:removed, spare };
}

export function compare(j) {
  const fresh = solve(j, false);
  const reuse = solve(j, true, fresh);
  const brief = p => p && ({ newSheets:p.bought, offcuts:p.reused, priceUSD:p.price,
    yieldPercent:p.yield, cuts:p.cuts, sources:p.boards.map(b=>b.label) });
  return { fresh:brief(fresh), reuse:brief(reuse),
    savedUSD:fresh && reuse ? Math.round((fresh.price-reuse.price)*100)/100 : null };
}
