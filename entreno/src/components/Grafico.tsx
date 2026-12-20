import { useState } from 'preact/hooks';

export interface SerieGrafico {
  nombre: string;
  /** Clase CSS con el color: s1 (azul) o s2 (naranja). */
  clase: 's1' | 's2';
  valores: (number | null)[];
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
const W = 320;
const H = 150;
const M = { t: 12, r: 12, b: 22, l: 34 };

function escalaY(series: SerieGrafico[], yMin?: number, yMax?: number) {
  const vs = series.flatMap((s) => s.valores.filter((v): v is number => v != null));
  let lo = yMin ?? Math.min(...vs);
  let hi = yMax ?? Math.max(...vs);
  if (yMin == null) lo = Math.floor(lo * 0.95);
  if (yMax == null) hi = Math.ceil(hi * 1.05);
  if (hi === lo) hi = lo + 1;
  return { lo, hi, y: (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b) };
}

/** Líneas con un solo eje. Tocar o pasar el dedo muestra los valores de ese punto. */
export function Lineas(p: { etiquetas: string[]; series: SerieGrafico[]; unidad: string; yMin?: number; yMax?: number; titulo: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const n = p.etiquetas.length;
  if (!n || p.series.every((s) => s.valores.every((v) => v == null))) return <p class="hint">Aún no hay datos.</p>;
  const { lo, hi, y } = escalaY(p.series, p.yMin, p.yMax);
  const x = (i: number) => (n === 1 ? (M.l + W - M.r) / 2 : M.l + (i / (n - 1)) * (W - M.l - M.r));
  const elegir = (e: PointerEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setSel(Math.max(0, Math.min(n - 1, Math.round(((px - M.l) / (W - M.l - M.r)) * (n - 1)))));
  };
  return (
    <figure class="grafico">
      {p.series.length > 1 && (
        <div class="leyenda">
          {p.series.map((s) => (
            <span key={s.nombre}>
              <i class={`sw ${s.clase}`} />
              {s.nombre}
            </span>
          ))}
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={p.titulo}
        onPointerDown={elegir}
        onPointerMove={(e) => e.buttons || e.pointerType === 'mouse' ? elegir(e) : null}
        onPointerLeave={() => setSel(null)}
      >
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v} class="eje">
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} />
            <text x={M.l - 5} y={y(v) + 3.5} text-anchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        <text class="eje-x" x={M.l} y={H - 5}>
          {p.etiquetas[0]}
        </text>
        {n > 1 && (
          <text class="eje-x" x={W - M.r} y={H - 5} text-anchor="end">
            {p.etiquetas[n - 1]}
          </text>
        )}
        {sel != null && <line class="cruz" x1={x(sel)} x2={x(sel)} y1={M.t} y2={H - M.b} />}
        {p.series.map((s) => {
          const tramos: string[] = [];
          let actual = '';
          s.valores.forEach((v, i) => {
            if (v == null) {
              if (actual) tramos.push(actual);
              actual = '';
            } else actual += `${actual ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
          });
          if (actual) tramos.push(actual);
          return (
            <g key={s.nombre} class={s.clase}>
              {tramos.map((d, i) => (
                <path key={i} d={d} class="linea" />
              ))}
              {s.valores.map((v, i) =>
                v == null ? null : <circle key={i} class="punto" cx={x(i)} cy={y(v)} r={sel === i ? 5 : n > 20 ? 0 : 3.5} />,
              )}
            </g>
          );
        })}
      </svg>
      <figcaption class="lectura" aria-live="polite">
        {sel != null
          ? `${p.etiquetas[sel]} · ${p.series.map((s) => `${p.series.length > 1 ? s.nombre + ': ' : ''}${s.valores[sel] == null ? '—' : fmt(s.valores[sel]!) + ' ' + p.unidad}`).join(' · ')}`
          : 'Toca el gráfico para ver los valores.'}
      </figcaption>
    </figure>
  );
}

/** Barras verticales de una sola serie. */
export function Barras(p: { etiquetas: string[]; valores: number[]; unidad: string; titulo: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const n = p.valores.length;
  const max = Math.max(1, ...p.valores);
  const ancho = (W - M.l - M.r) / n;
  const y = (v: number) => M.t + (1 - v / max) * (H - M.t - M.b);
  return (
    <figure class="grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={p.titulo}>
        {[0, max].map((v) => (
          <g key={v} class="eje">
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} />
            <text x={M.l - 5} y={y(v) + 3.5} text-anchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        {p.valores.map((v, i) => {
          const h = Math.max(0, H - M.b - y(v));
          const bx = M.l + i * ancho + 1;
          return (
            <g key={i} onPointerDown={() => setSel(i)} class="barra-g">
              <rect class="hit" x={bx} y={M.t} width={ancho - 2} height={H - M.t - M.b} />
              {v > 0 && <path class={`barra s1${sel === i ? ' on' : ''}`} d={barra(bx + 2, H - M.b, ancho - 6, h)} />}
              {(i === 0 || i === n - 1 || i === sel) && (
                <text class="eje-x" x={bx + ancho / 2 - 1} y={H - 5} text-anchor="middle">
                  {p.etiquetas[i]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption class="lectura" aria-live="polite">
        {sel != null ? `${p.etiquetas[sel]}: ${fmt(p.valores[sel])} ${p.unidad}` : 'Toca una barra para ver el valor.'}
      </figcaption>
    </figure>
  );
}

/** Barra con las esquinas de arriba redondeadas (4 px) y la base recta. */
function barra(x: number, base: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${base}V${base - h + r}Q${x} ${base - h} ${x + r} ${base - h}H${x + w - r}Q${x + w} ${base - h} ${x + w} ${base - h + r}V${base}Z`;
}
