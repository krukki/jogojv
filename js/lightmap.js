/* Onde cada superfície mora no mapa de luz. O navegador e o tools/bake usam a mesma conta. */
export const ATLAS = 1024, DENS = 16, PROBE_STEP = .5, PROBE_Y = [.15, .8, 1.6, 2.6];
export function layoutCharts(quads, size = ATLAS){
  for (let den = DENS; den > 4; den *= .97){
    const list = quads.map((q, i) => ({ i, w:Math.max(2, Math.round(q.w*den) + 1), h:Math.max(2, Math.round(q.h*den) + 1) }))
      .sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
    let x = 0, y = 0, row = 0, ok = true; const charts = new Array(quads.length);
    for (const c of list){
      const W = c.w + 2, H = c.h + 2;
      if (x + W > size){ x = 0; y += row; row = 0; }
      if (W > size || y + H > size){ ok = false; break; }
      charts[c.i] = { x:x + 1, y:y + 1, w:c.w, h:c.h }; x += W; row = Math.max(row, H);
    }
    if (ok) return { charts, size, den };
  }
  throw new Error('mapa de luz não coube');
}
// coordenada (0..1 dentro do quad) → UV no atlas
export const chartUV = (c, s, t, size) => [(c.x + .5 + s*(c.w - 1))/size, (c.y + .5 + t*(c.h - 1))/size];
export const probeDims = F => ({ nx:F.W/PROBE_STEP, nz:F.H/PROBE_STEP, ny:PROBE_Y.length });
