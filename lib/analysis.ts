import { Sorteo, numerosArray } from './types';

export const TOTAL_BOLAS = 46; // Quini 6 oficial: 00 a 45 (46 bolillas)
export const MAX_NUMERO = 45;

export type GrupoBolillero = 'SALE_REV' | 'TRAD_2DA';
export type ModoGenerador = 'AMBOS' | 'SALE' | 'REV' | 'TRAD' | '2DA';
export type EstrategiaGenerador = 'EQUILIBRADO' | 'ANTI_POZO' | 'COBERTURA';

export interface EstadisticaNumero {
  numero: number;
  frecuencia: number;
  frecSALE: number;
  frecREV: number;
  frecTRAD: number;
  frec2DA: number;
  ultimaVez: string;
  ausencia: number;
  puntaje: number;
  cicloMedio: number;
  maxGap: number;
  ratio: number;
  estado: 'CALIENTE' | 'NORMAL' | 'ATRASADO' | 'VENCIDO';
}

export interface AnalisisCompleto {
  stats: EstadisticaNumero[];
  paridadDist: number[];
  consecutivosDist: number[];
  sumaDist: { rango: string; desde: number; hasta: number; count: number; pct: number }[];
  decenasDist: { decena: string; color: string; count: number; pct: number; avgPorSorteo: number }[];
  paresFrecuentes: { par: [number, number]; veces: number }[];
  tripletasFrecuentes: { tripla: [number, number, number]; veces: number }[];
  sesgoSaleRev: { numero: number; salePct: number; revPct: number; delta: number }[];
  repeticionDiaria: { compartidos: number; count: number; pct: number }[];
  tendenciaVentana: { numero: number; ultimos30: number; media30: number; delta: number }[];
  allSorteos: Sorteo[];
}

export interface ResumenUniformidad {
  totalSorteos: number;
  esperadaPorBola: number;
  chi2: number;
  gl: number;
  pValor: number;
  esUniforme: boolean;
  mediaSuma: number;
  desvSuma: number;
  mediaSumaTeorica: number;
  desvSumaTeorica: number;
  pctParidad2a4: number;
  pctParidad2a4Teorica: number;
  pctSumaOptima: number;
  pctRepeticionMismoDia: number;
  pctRepeticionTeorica: number;
  promedioSolapamientoMismoDia: number;
  promedioSolapamientoTeorico: number;
}

export interface ConfigTarjeta {
  modo: ModoGenerador;
  estrategia?: EstrategiaGenerador;
  incluirVencidos: boolean;
  respetoDecenas: boolean;
  filtroParidad: [number, number];
  filtroSuma: [number, number];
  penalizarConsecutivos: boolean;
  usarParesFrecuentes: boolean;
  usarTripletas: boolean;
  evitarRepeticionReciente: boolean;
  evitarHistoricas?: boolean;
}

export interface ComparacionHistorica {
  aciertosUltimo: number;
  fechaUltimo: string;
  tipoUltimo: string;
  maxAciertosHistorico: number;
  veces3: number;
  veces4: number;
  veces5: number;
  veces6: number;
  salioExacta: boolean;
}

export interface TarjetaGenerada {
  numeros: number[];
  suma: number;
  pares: number;
  consecutivos: number;
  vencidosIncluidos: number[];
  decenasUsadas: number[];
  mayores31: number;
  antipopularidad: number;
  confianza: number;
  score: number;
  cumpleFiltros: boolean;
  razones: string[];
  historico?: ComparacionHistorica;
}

export interface ResultadoLote {
  tarjetas: TarjetaGenerada[];
  numerosCubiertos: number;
  solapamientoPromedio: number;
  cumplenFiltros: number;
}

export interface ResultadoBacktest {
  sorteosEvaluados: number;
  tarjetasPorSorteo: number;
  totalTarjetas: number;
  estrategia: {
    promedioAciertos: number;
    aciertos2Mas: number;
    aciertos3Mas: number;
    aciertos4Mas: number;
    aciertos5Mas: number;
    aciertos6: number;
  };
  azarUniforme: {
    promedioAciertos: number;
    aciertos2Mas: number;
    aciertos3Mas: number;
    aciertos4Mas: number;
    aciertos5Mas: number;
    aciertos6: number;
  };
}

export const DEFAULT_CONFIG_TARJETA: ConfigTarjeta = {
  modo: 'AMBOS',
  estrategia: 'EQUILIBRADO',
  incluirVencidos: true,
  respetoDecenas: true,
  filtroParidad: [2, 4],
  filtroSuma: [111, 180],
  penalizarConsecutivos: true,
  usarParesFrecuentes: true,
  usarTripletas: true,
  evitarRepeticionReciente: false,
  evitarHistoricas: true,
};

export function detectarGrupoBolillero(sorteos: Sorteo[]): GrupoBolillero {
  const tieneTrad2da = sorteos.some(s => s.tipo === 'TRAD' || s.tipo === '2DA');
  return tieneTrad2da ? 'TRAD_2DA' : 'SALE_REV';
}

// ── Helpers matemáticos ─────────────────────────────────────────────────────

function erfApprox(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function chiSquarePValue(chi2: number, df: number): number {
  if (df <= 0 || chi2 <= 0) return 1;
  // Aproximación Wilson-Hilferty (muy precisa para df >= 10)
  const k = df;
  const term = 2 / (9 * k);
  const z = (Math.cbrt(chi2 / k) - (1 - term)) / Math.sqrt(term);
  const p = 0.5 * (1 - erfApprox(z / Math.SQRT2));
  return Math.max(0, Math.min(1, p));
}

function contarConsecutivos(ordenados: number[]): number {
  let consec = 0;
  for (let i = 1; i < ordenados.length; i++) {
    if (ordenados[i] - ordenados[i - 1] === 1) consec++;
  }
  return consec;
}

function tieneProgresionAritmetica(ordenados: number[], minLargo = 4): boolean {
  for (let i = 0; i < ordenados.length; i++) {
    for (let j = i + 1; j < ordenados.length; j++) {
      const diff = ordenados[j] - ordenados[i];
      if (diff <= 0) continue;
      let count = 2;
      let expected = ordenados[j] + diff;
      for (let k = j + 1; k < ordenados.length; k++) {
        if (ordenados[k] === expected) {
          count++;
          expected += diff;
        }
      }
      if (count >= minLargo) return true;
    }
  }
  return false;
}

export function calcularAntipopularidad(numeros: number[]): number {
  const ordenados = [...numeros].sort((a, b) => a - b);
  let score = 45;

  // 1. Presencia de bolillas > 31 (fuera del rango de cumpleaños 01-31)
  const mayores31 = ordenados.filter(n => n >= 32).length;
  if (mayores31 >= 3) score += 28;
  else if (mayores31 === 2) score += 20;
  else if (mayores31 === 1) score += 8;
  else score -= 22; // todos <= 31 (muy popular por fechas)

  // 2. Inclusión del 00 (poco elegido manualmente)
  if (ordenados.includes(0)) score += 6;

  // 3. Pocos números 1-12 (meses)
  const meses = ordenados.filter(n => n >= 1 && n <= 12).length;
  if (meses >= 4) score -= 16;
  else if (meses === 3) score -= 7;
  else if (meses <= 1) score += 8;

  // 4. Múltiplos de 5 (muy populares entre apostadores)
  const mult5 = ordenados.filter(n => n > 0 && n % 5 === 0).length;
  if (mult5 >= 3) score -= 14;
  else if (mult5 === 2) score -= 5;
  else if (mult5 === 0) score += 6;

  // 5. Consecutivos y progresiones aritméticas
  const consec = contarConsecutivos(ordenados);
  if (consec >= 2) score -= 12;
  else if (consec === 0) score += 6;

  if (tieneProgresionAritmetica(ordenados, 4)) score -= 18;

  // 6. Terminaciones repetidas (ej. muchos terminados en 7)
  const terminaciones = new Map<number, number>();
  ordenados.forEach(n => terminaciones.set(n % 10, (terminaciones.get(n % 10) || 0) + 1));
  const maxTerm = Math.max(...Array.from(terminaciones.values()), 0);
  if (maxTerm >= 4) score -= 12;
  else if (maxTerm <= 2) score += 5;

  return Math.max(0, Math.min(100, Math.round(score)));
}

// ── Basic stats (00..45) ────────────────────────────────────────────────────

export function calcularEstadisticas(sorteos: Sorteo[]): EstadisticaNumero[] {
  const totalSorteos = sorteos.length;
  const stats: EstadisticaNumero[] = Array.from({ length: TOTAL_BOLAS }, (_, i) => ({
    numero: i,
    frecuencia: 0,
    frecSALE: 0,
    frecREV: 0,
    frecTRAD: 0,
    frec2DA: 0,
    ultimaVez: '',
    ausencia: totalSorteos,
    puntaje: 0,
    cicloMedio: 0,
    maxGap: 0,
    ratio: 0,
    estado: 'NORMAL',
  }));

  if (totalSorteos === 0) return stats;

  const appearances: number[][] = Array.from({ length: TOTAL_BOLAS }, () => []);

  sorteos.forEach((s, idx) => {
    numerosArray(s).forEach(n => {
      if (n < 0 || n > MAX_NUMERO) return;
      stats[n].frecuencia++;
      if (s.tipo === 'SALE') stats[n].frecSALE++;
      else if (s.tipo === 'REV') stats[n].frecREV++;
      else if (s.tipo === 'TRAD') stats[n].frecTRAD++;
      else if (s.tipo === '2DA') stats[n].frec2DA++;
      if (!stats[n].ultimaVez) {
        stats[n].ultimaVez = s.fecha;
        stats[n].ausencia = idx;
      }
      appearances[n].push(idx);
    });
  });

  stats.forEach((s, n) => {
    const apps = appearances[n].sort((a, b) => a - b);
    if (apps.length > 1) {
      const gaps = apps.slice(1).map((app, i) => app - apps[i]);
      s.cicloMedio = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      s.maxGap = Math.max(...gaps);
    } else if (apps.length === 1) {
      s.cicloMedio = totalSorteos;
      s.maxGap = totalSorteos;
    } else {
      s.cicloMedio = totalSorteos;
      s.maxGap = totalSorteos;
    }

    if (s.cicloMedio > 0) {
      s.ratio = s.ausencia / s.cicloMedio;
    } else {
      s.ratio = s.frecuencia === 0 ? 999 : 0;
    }

    if (s.ausencia === 0) s.estado = 'CALIENTE';
    else if (s.ratio >= 1.5) s.estado = 'VENCIDO';
    else if (s.ratio >= 1.0) s.estado = 'ATRASADO';
    else s.estado = 'NORMAL';
  });

  const maxFrec = Math.max(...stats.map(s => s.frecuencia), 1);
  const maxAus = Math.max(...stats.map(s => s.ausencia), 1);
  stats.forEach(s => {
    s.puntaje = (s.frecuencia / maxFrec) * 0.4 + (s.ausencia / maxAus) * 0.6;
  });

  return stats;
}

// ── Paridad ─────────────────────────────────────────────────────────────────

export function calcularParidad(sorteos: Sorteo[]): number[] {
  const dist = new Array(7).fill(0);
  sorteos.forEach(s => {
    const nums = numerosArray(s);
    const pares = nums.filter(n => n % 2 === 0).length;
    if (pares >= 0 && pares <= 6) dist[pares]++;
  });
  return dist;
}

// ── Consecutivos ────────────────────────────────────────────────────────────

export function calcularConsecutivos(sorteos: Sorteo[]): number[] {
  const dist = new Array(4).fill(0);
  sorteos.forEach(s => {
    const nums = numerosArray(s).sort((a, b) => a - b);
    const consec = contarConsecutivos(nums);
    const idx = consec >= 3 ? 3 : consec;
    dist[idx]++;
  });
  return dist;
}

// ── Suma ────────────────────────────────────────────────────────────────────

export function calcularSuma(
  sorteos: Sorteo[],
): { rango: string; desde: number; hasta: number; count: number; pct: number }[] {
  const buckets = [
    { rango: '0-90', desde: 0, hasta: 90, count: 0 },
    { rango: '91-110', desde: 91, hasta: 110, count: 0 },
    { rango: '111-130', desde: 111, hasta: 130, count: 0 },
    { rango: '131-150', desde: 131, hasta: 150, count: 0 },
    { rango: '151-180', desde: 151, hasta: 180, count: 0 },
    { rango: '181+', desde: 181, hasta: 999, count: 0 },
  ];
  sorteos.forEach(s => {
    const sum = numerosArray(s).reduce((a, b) => a + b, 0);
    const bucket = buckets.find(b => sum >= b.desde && sum <= b.hasta);
    if (bucket) bucket.count++;
  });
  const total = sorteos.length;
  return buckets.map(b => ({
    ...b,
    pct: total > 0 ? Math.round((b.count / total) * 100) : 0,
  }));
}

// ── Decenas (0-9, 10-19, 20-29, 30-39, 40-45) ───────────────────────────────

export function calcularDecenas(
  sorteos: Sorteo[],
): { decena: string; color: string; count: number; pct: number; avgPorSorteo: number }[] {
  const groups = [
    { decena: '0-9', min: 0, max: 9, color: '#006100' },
    { decena: '10-19', min: 10, max: 19, color: '#9C6500' },
    { decena: '20-29', min: 20, max: 29, color: '#9C0006' },
    { decena: '30-39', min: 30, max: 39, color: '#0070C0' },
    { decena: '40-45', min: 40, max: 45, color: '#1a1a1a' },
  ];
  const counts = new Array(5).fill(0);
  sorteos.forEach(s => {
    numerosArray(s).forEach(n => {
      for (let i = 0; i < groups.length; i++) {
        if (n >= groups[i].min && n <= groups[i].max) {
          counts[i]++;
          break;
        }
      }
    });
  });
  const total = counts.reduce((a, b) => a + b, 0);
  return groups.map((g, i) => ({
    ...g,
    count: counts[i],
    pct: total > 0 ? Math.round((counts[i] / total) * 100) : 0,
    avgPorSorteo: sorteos.length > 0 ? parseFloat((counts[i] / sorteos.length).toFixed(2)) : 0,
  }));
}

// ── Pares frecuentes ─────────────────────────────────────────────────────────

export function calcularParesFrecuentes(
  sorteos: Sorteo[],
): { par: [number, number]; veces: number }[] {
  const map = new Map<string, number>();
  sorteos.forEach(s => {
    const nums = numerosArray(s)
      .filter(n => n >= 0 && n <= MAX_NUMERO)
      .sort((a, b) => a - b);
    for (let i = 0; i < nums.length - 1; i++) {
      for (let j = i + 1; j < nums.length; j++) {
        const key = `${nums[i]}-${nums[j]}`;
        map.set(key, (map.get(key) || 0) + 1);
      }
    }
  });
  return Array.from(map.entries())
    .map(([k, v]) => {
      const [a, b] = k.split('-').map(Number);
      return { par: [a, b] as [number, number], veces: v };
    })
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 30);
}

// ── Tripletas frecuentes ───────────────────────────────────────────────────

export function calcularTripletasFrecuentes(
  sorteos: Sorteo[],
): { tripla: [number, number, number]; veces: number }[] {
  const map = new Map<string, number>();
  sorteos.forEach(s => {
    const nums = numerosArray(s)
      .filter(n => n >= 0 && n <= MAX_NUMERO)
      .sort((a, b) => a - b);
    for (let i = 0; i < nums.length - 2; i++) {
      for (let j = i + 1; j < nums.length - 1; j++) {
        for (let k = j + 1; k < nums.length; k++) {
          const key = `${nums[i]}-${nums[j]}-${nums[k]}`;
          map.set(key, (map.get(key) || 0) + 1);
        }
      }
    }
  });
  return Array.from(map.entries())
    .map(([k, v]) => {
      const [a, b, c] = k.split('-').map(Number);
      return { tripla: [a, b, c] as [number, number, number], veces: v };
    })
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 20);
}

// ── Sesgo entre modalidades del bolillero (SALE/REV o TRAD/2DA) ─────────────

export function calcularSesgoSaleRev(
  sorteos: Sorteo[],
): { numero: number; salePct: number; revPct: number; delta: number }[] {
  const grupo = detectarGrupoBolillero(sorteos);
  const tipoA = grupo === 'TRAD_2DA' ? 'TRAD' : 'SALE';
  const tipoB = grupo === 'TRAD_2DA' ? '2DA' : 'REV';

  const countA = new Array(TOTAL_BOLAS).fill(0);
  const countB = new Array(TOTAL_BOLAS).fill(0);
  let totalA = 0;
  let totalB = 0;

  sorteos.forEach(s => {
    const nums = numerosArray(s).filter(n => n >= 0 && n <= MAX_NUMERO);
    if (s.tipo === tipoA) {
      totalA++;
      nums.forEach(n => countA[n]++);
    } else if (s.tipo === tipoB) {
      totalB++;
      nums.forEach(n => countB[n]++);
    }
  });

  return Array.from({ length: TOTAL_BOLAS }, (_, i) => {
    const pctA = totalA > 0 ? parseFloat(((countA[i] / totalA) * 100).toFixed(1)) : 0;
    const pctB = totalB > 0 ? parseFloat(((countB[i] / totalB) * 100).toFixed(1)) : 0;
    return {
      numero: i,
      salePct: pctA,
      revPct: pctB,
      delta: parseFloat((pctA - pctB).toFixed(1)),
    };
  });
}

// ── Repetición diaria entre modalidades del mismo bolillero ─────────────────

export function calcularRepeticionDiaria(
  sorteos: Sorteo[],
): { compartidos: number; count: number; pct: number }[] {
  const grupo = detectarGrupoBolillero(sorteos);
  const tipoA = grupo === 'TRAD_2DA' ? 'TRAD' : 'SALE';
  const tipoB = grupo === 'TRAD_2DA' ? '2DA' : 'REV';

  const map = new Map<number, number>();
  const porFecha: Record<string, Sorteo[]> = {};
  sorteos.forEach(s => {
    if (!porFecha[s.fecha]) porFecha[s.fecha] = [];
    porFecha[s.fecha].push(s);
  });

  Object.values(porFecha).forEach(grupoDia => {
    const primero = grupoDia.find(s => s.tipo === tipoA);
    const segundo = grupoDia.find(s => s.tipo === tipoB);
    if (primero && segundo) {
      const numsA = new Set(numerosArray(primero));
      const numsB = new Set(numerosArray(segundo));
      const shared = Array.from(numsA).filter(n => numsB.has(n)).length;
      map.set(shared, (map.get(shared) || 0) + 1);
    }
  });

  const dist = new Map<number, number>([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ]);
  map.forEach((v, k) => dist.set(k, v));

  const entries = Array.from(dist.entries()).sort((a, b) => a[0] - b[0]);
  const total = entries.reduce((acc, [, v]) => acc + v, 0);

  return entries.map(([k, v]) => ({
    compartidos: k,
    count: v,
    pct: total > 0 ? Math.round((v / total) * 100) : 0,
  }));
}

// ── Tendencia ventana (corregida: compara ventana vs media histórica real) ──

export function calcularTendencias(
  sorteos: Sorteo[],
  ventana = 30,
): { numero: number; ultimos30: number; media30: number; delta: number }[] {
  const totalHist = sorteos.length;
  const effectiveWindow = Math.min(ventana, totalHist);
  const recientes = sorteos.slice(0, effectiveWindow);

  const freqTotal = new Array(TOTAL_BOLAS).fill(0);
  const freqRecientes = new Array(TOTAL_BOLAS).fill(0);

  sorteos.forEach(s =>
    numerosArray(s).forEach(n => {
      if (n >= 0 && n <= MAX_NUMERO) freqTotal[n]++;
    }),
  );
  recientes.forEach(s =>
    numerosArray(s).forEach(n => {
      if (n >= 0 && n <= MAX_NUMERO) freqRecientes[n]++;
    }),
  );

  return Array.from({ length: TOTAL_BOLAS }, (_, i) => {
    const media30 =
      totalHist > 0 ? parseFloat(((freqTotal[i] / totalHist) * effectiveWindow).toFixed(1)) : 0;
    const ultimos30 = freqRecientes[i];
    return {
      numero: i,
      ultimos30,
      media30,
      delta: parseFloat((ultimos30 - media30).toFixed(1)),
    };
  });
}

// ── Resumen estadístico y test de uniformidad (Chi-cuadrado) ────────────────

export function calcularResumenUniformidad(sorteos: Sorteo[]): ResumenUniformidad {
  const n = sorteos.length;
  const esperadaPorBola = (n * 6) / TOTAL_BOLAS;
  const freq = new Array(TOTAL_BOLAS).fill(0);
  const sums: number[] = [];

  sorteos.forEach(s => {
    const nums = numerosArray(s).filter(x => x >= 0 && x <= MAX_NUMERO);
    nums.forEach(x => freq[x]++);
    if (nums.length === 6) sums.push(nums.reduce((a, b) => a + b, 0));
  });

  const chi2 =
    esperadaPorBola > 0
      ? freq.reduce((acc, f) => acc + Math.pow(f - esperadaPorBola, 2) / esperadaPorBola, 0)
      : 0;
  const gl = TOTAL_BOLAS - 1;
  const pValor = n > 0 ? chiSquarePValue(chi2, gl) : 1;

  const mediaSuma = sums.length > 0 ? sums.reduce((a, b) => a + b, 0) / sums.length : 0;
  const desvSuma =
    sums.length > 0
      ? Math.sqrt(sums.reduce((a, s) => a + Math.pow(s - mediaSuma, 2), 0) / sums.length)
      : 0;

  const paridadDist = calcularParidad(sorteos);
  const pctParidad2a4 =
    n > 0 ? parseFloat((((paridadDist[2] + paridadDist[3] + paridadDist[4]) / n) * 100).toFixed(1)) : 0;

  const enSumaOptima = sums.filter(s => s >= 111 && s <= 180).length;
  const pctSumaOptima =
    sums.length > 0 ? parseFloat(((enSumaOptima / sums.length) * 100).toFixed(1)) : 0;

  const rep = calcularRepeticionDiaria(sorteos);
  const totalDias = rep.reduce((a, r) => a + r.count, 0);
  const diasConRep = rep.filter(r => r.compartidos >= 1).reduce((a, r) => a + r.count, 0);
  const sumaCompartidos = rep.reduce((a, r) => a + r.compartidos * r.count, 0);

  return {
    totalSorteos: n,
    esperadaPorBola: parseFloat(esperadaPorBola.toFixed(1)),
    chi2: parseFloat(chi2.toFixed(2)),
    gl,
    pValor: parseFloat(pValor.toFixed(3)),
    esUniforme: pValor >= 0.05,
    mediaSuma: parseFloat(mediaSuma.toFixed(1)),
    desvSuma: parseFloat(desvSuma.toFixed(1)),
    mediaSumaTeorica: 135.0,
    desvSumaTeorica: 30.7,
    pctParidad2a4,
    pctParidad2a4Teorica: 81.3,
    pctSumaOptima,
    pctRepeticionMismoDia:
      totalDias > 0 ? parseFloat(((diasConRep / totalDias) * 100).toFixed(1)) : 0,
    pctRepeticionTeorica: 59.0,
    promedioSolapamientoMismoDia:
      totalDias > 0 ? parseFloat((sumaCompartidos / totalDias).toFixed(2)) : 0,
    promedioSolapamientoTeorico: parseFloat(((6 * 6) / TOTAL_BOLAS).toFixed(2)),
  };
}

// ── Comparación contra histórico ────────────────────────────────────────────

export function compararConHistorico(
  numeros: number[],
  sorteos: Sorteo[],
): ComparacionHistorica | undefined {
  if (sorteos.length === 0) return undefined;
  const set = new Set(numeros);
  let maxAciertos = 0;
  let veces3 = 0;
  let veces4 = 0;
  let veces5 = 0;
  let veces6 = 0;

  sorteos.forEach(s => {
    const hits = numerosArray(s).filter(n => set.has(n)).length;
    if (hits > maxAciertos) maxAciertos = hits;
    if (hits === 3) veces3++;
    else if (hits === 4) veces4++;
    else if (hits === 5) veces5++;
    else if (hits === 6) veces6++;
  });

  const ultimo = sorteos[0];
  const aciertosUltimo = numerosArray(ultimo).filter(n => set.has(n)).length;

  return {
    aciertosUltimo,
    fechaUltimo: ultimo.fecha_display || ultimo.fecha,
    tipoUltimo: ultimo.tipo,
    maxAciertosHistorico: maxAciertos,
    veces3,
    veces4,
    veces5,
    veces6,
    salioExacta: veces6 > 0,
  };
}

// ── Score compuesto multi-señal ─────────────────────────────────────────────

interface PesoBola {
  numero: number;
  score: number;
  razones: string[];
}

function getFrecModo(s: EstadisticaNumero, modo: ModoGenerador): number {
  if (modo === 'SALE') return s.frecSALE;
  if (modo === 'REV') return s.frecREV;
  if (modo === 'TRAD') return s.frecTRAD;
  if (modo === '2DA') return s.frec2DA;
  return s.frecuencia;
}

function computeBaseScores(
  stats: EstadisticaNumero[],
  config: ConfigTarjeta,
  paresFrecuentes: { par: [number, number]; veces: number }[],
  tripletasFrecuentes: { tripla: [number, number, number]; veces: number }[],
  recientesNumeros: Set<number>,
): PesoBola[] {
  const estrategia = config.estrategia ?? 'EQUILIBRADO';
  const maxModoFrec = Math.max(...stats.map(s => getFrecModo(s, config.modo)), 1);
  const maxPairVeces = paresFrecuentes[0]?.veces ?? 1;
  const maxTriplaVeces = tripletasFrecuentes[0]?.veces ?? 1;

  return stats.slice(0, TOTAL_BOLAS).map(s => {
    const n = s.numero;
    // Compresión suave alrededor de 1.0 para que los pesos inclinen sin clonar las mismas 5 bolillas
    let peso = 0.75 + s.puntaje * 0.5;
    const razones: string[] = [];

    // 1. Sesgo por modalidad del bolillero (SALE / REV / TRAD / 2DA)
    if (config.modo !== 'AMBOS') {
      const frecModo = getFrecModo(s, config.modo);
      const norm = frecModo / maxModoFrec;
      peso += norm * 0.2;
      if (norm >= 0.72) razones.push(`Frec. ${config.modo}`);
    }

    // 2. Semáforo — vencidos/atrasados con boost moderado para no concentrar el lote
    if (config.incluirVencidos) {
      if (s.estado === 'VENCIDO') {
        peso *= 1.25;
        razones.push('Vencido');
      } else if (s.estado === 'ATRASADO') {
        peso *= 1.12;
        razones.push('Atrasado');
      } else if (s.estado === 'CALIENTE') {
        peso *= 0.9;
      }
    }

    // 3. Pares frecuentes (bonus base moderado; afinidad dinámica al armar la tarjeta)
    if (config.usarParesFrecuentes && paresFrecuentes.length > 0) {
      const topPair = paresFrecuentes.find(p => p.par[0] === n || p.par[1] === n);
      if (topPair) {
        peso *= 1 + 0.12 * (topPair.veces / maxPairVeces);
        razones.push('Par frecuente');
      }
    }

    // 4. Tripletas frecuentes (bonus base moderado)
    if (config.usarTripletas && tripletasFrecuentes.length > 0) {
      const topTripla = tripletasFrecuentes.find(t => t.tripla.includes(n));
      if (topTripla) {
        peso *= 1 + 0.1 * (topTripla.veces / maxTriplaVeces);
        razones.push('Tripleta');
      }
    }

    // 5. Evitar números del último sorteo (solo si el usuario lo activa explícitamente)
    if (config.evitarRepeticionReciente && recientesNumeros.has(n)) {
      peso *= 0.35;
    }

    // 6. Estrategia Anti-Pozo Compartido (reduce sesgo humano de fechas 01-31 y múltiplos de 5)
    if (estrategia === 'ANTI_POZO') {
      if (n >= 32) {
        peso *= 1.55;
        razones.push('Anti-pozo (≥32)');
      } else if (n === 0) {
        peso *= 1.25;
        razones.push('Anti-pozo (00)');
      } else if (n <= 12) {
        peso *= 0.7;
      }
      if (n > 0 && n % 5 === 0) {
        peso *= 0.85;
      }
    }

    return { numero: n, score: Math.max(peso, 0.05), razones };
  });
}

// ── Muestreo ponderado y evaluación de candidatos ───────────────────────────

function buildPairLookup(
  paresFrecuentes: { par: [number, number]; veces: number }[],
): Map<string, number> {
  const map = new Map<string, number>();
  const maxV = paresFrecuentes[0]?.veces ?? 1;
  paresFrecuentes.forEach(({ par, veces }) => {
    const key = par[0] < par[1] ? `${par[0]}-${par[1]}` : `${par[1]}-${par[0]}`;
    map.set(key, veces / maxV);
  });
  return map;
}

function buildTripletLookup(
  tripletasFrecuentes: { tripla: [number, number, number]; veces: number }[],
): { tripla: [number, number, number]; peso: number }[] {
  const maxV = tripletasFrecuentes[0]?.veces ?? 1;
  return tripletasFrecuentes.map(t => ({ tripla: t.tripla, peso: t.veces / maxV }));
}

function contarPorDecena(numeros: number[]): number[] {
  const counts = [0, 0, 0, 0, 0];
  for (const n of numeros) {
    counts[Math.min(4, Math.floor(n / 10))]++;
  }
  return counts;
}

function elegirPonderado(
  pool: PesoBola[],
  elegidos: number[],
  config: ConfigTarjeta,
  pairMap: Map<string, number>,
  triplets: { tripla: [number, number, number]; peso: number }[],
  usoPrevio?: Map<number, number>,
  usoFactor = 0,
): number {
  const consecActuales =
    config.penalizarConsecutivos && elegidos.length >= 2
      ? contarConsecutivos([...elegidos].sort((a, b) => a - b))
      : 0;
  const elegidosSet = new Set(elegidos);

  const weights = pool.map(item => {
    let w = item.score;

    // Permitir libremente 0 o 1 par consecutivo (~87% de los sorteos reales);
    // penalizar fuerte solo si intentara crear un 2.º consecutivo o trío seguido
    if (config.penalizarConsecutivos && elegidos.length > 0) {
      const adyacentes =
        (elegidosSet.has(item.numero - 1) ? 1 : 0) + (elegidosSet.has(item.numero + 1) ? 1 : 0);
      if (adyacentes > 0 && consecActuales + adyacentes > 1) {
        w *= 0.08;
      }
    }

    // Afinidad real con pares frecuentes ya presentes en la tarjeta
    if (config.usarParesFrecuentes && elegidos.length > 0 && pairMap.size > 0) {
      let pairBonus = 0;
      for (const e of elegidos) {
        const key = e < item.numero ? `${e}-${item.numero}` : `${item.numero}-${e}`;
        const strength = pairMap.get(key);
        if (strength) pairBonus += strength * 0.3;
      }
      if (pairBonus > 0) w *= 1 + Math.min(pairBonus, 0.8);
    }

    // Afinidad real con tripletas frecuentes
    if (config.usarTripletas && elegidos.length >= 1 && triplets.length > 0) {
      let triplaBonus = 0;
      for (const t of triplets) {
        if (!t.tripla.includes(item.numero)) continue;
        const matches = elegidos.filter(e => t.tripla.includes(e)).length;
        if (matches === 2) triplaBonus += t.peso * 0.6;
        else if (matches === 1) triplaBonus += t.peso * 0.18;
      }
      if (triplaBonus > 0) w *= 1 + Math.min(triplaBonus, 0.8);
    }

    // Alternancia / diversificación en lotes múltiples (suave en Equilibrado/Anti-Pozo, fuerte en Cobertura)
    if (usoPrevio && usoFactor > 0) {
      const usos = usoPrevio.get(item.numero) ?? 0;
      if (usos > 0) w *= 1 / (1 + usos * usoFactor);
    }

    return Math.max(w, 0.0001);
  });

  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i].numero;
  }
  return pool[pool.length - 1].numero;
}

function muestrearCandidata(
  scored: PesoBola[],
  config: ConfigTarjeta,
  pairMap: Map<string, number>,
  triplets: { tripla: [number, number, number]; peso: number }[],
  usoPrevio?: Map<number, number>,
  usoFactor = 0,
): number[] {
  // Muestreo libre sobre las 46 bolillas (00-45): no fuerza 1 por cada decena 0-39,
  // permitiendo patrones reales donde 1 o 2 decenas (incluida 00-09) queden vacías o con 2-3 bolas.
  const elegida: number[] = [];
  const agregados = new Set<number>();

  while (elegida.length < 6) {
    const pool = scored.filter(s => !agregados.has(s.numero));
    if (!pool.length) break;
    const n = elegirPonderado(pool, elegida, config, pairMap, triplets, usoPrevio, usoFactor);
    if (!agregados.has(n)) {
      agregados.add(n);
      elegida.push(n);
    }
  }

  return elegida.sort((a, b) => a - b);
}

function evaluarViolacionFiltros(
  numeros: number[],
  config: ConfigTarjeta,
  historicasSet: Set<string>,
  tarjetasPreviasSet: Set<string>,
): { cumple: boolean; penalizacion: number } {
  const key = numeros.join('-');
  const suma = numeros.reduce((a, b) => a + b, 0);
  const pares = numeros.filter(n => n % 2 === 0).length;
  const consecutivos = contarConsecutivos(numeros);
  const estrategia = config.estrategia ?? 'EQUILIBRADO';

  const [minPares, maxPares] = [
    Math.min(config.filtroParidad[0], config.filtroParidad[1]),
    Math.max(config.filtroParidad[0], config.filtroParidad[1]),
  ];
  const [minSuma, maxSuma] = [
    Math.min(config.filtroSuma[0], config.filtroSuma[1]),
    Math.max(config.filtroSuma[0], config.filtroSuma[1]),
  ];

  let penalizacion = 0;

  if (tarjetasPreviasSet.has(key)) penalizacion += 1000;
  if (config.evitarHistoricas !== false && historicasSet.has(key)) penalizacion += 500;

  if (suma < minSuma) penalizacion += (minSuma - suma) * 2;
  else if (suma > maxSuma) penalizacion += (suma - maxSuma) * 2;

  if (pares < minPares) penalizacion += (minPares - pares) * 40;
  else if (pares > maxPares) penalizacion += (pares - maxPares) * 40;

  if (config.penalizarConsecutivos && consecutivos > 1) {
    penalizacion += (consecutivos - 1) * 50;
  }

  // Balance realista de decenas (~97% de los sorteos reales):
  // entre 3 y 5 decenas distintas cualesquiera, y como máximo 3 bolillas en una misma decena
  if (config.respetoDecenas) {
    const counts = contarPorDecena(numeros);
    const distintas = counts.filter(c => c > 0).length;
    const maxEnUna = Math.max(...counts);
    if (distintas < 3) penalizacion += (3 - distintas) * 45;
    if (maxEnUna > 3) penalizacion += (maxEnUna - 3) * 40;
  }

  if (estrategia === 'ANTI_POZO') {
    const mayores31 = numeros.filter(n => n >= 32).length;
    if (mayores31 < 2) penalizacion += (2 - mayores31) * 35;
    if (tieneProgresionAritmetica(numeros, 4)) penalizacion += 45;
  }

  return { cumple: penalizacion === 0, penalizacion };
}

function construirTarjeta(
  numeros: number[],
  stats: EstadisticaNumero[],
  scoredMap: Map<number, PesoBola>,
  config: ConfigTarjeta,
  _recientesNumeros: Set<number>,
  pairMap: Map<string, number>,
  cumpleFiltros: boolean,
  allSorteos: Sorteo[],
): TarjetaGenerada {
  const ordenados = [...numeros].sort((a, b) => a - b);
  const suma = ordenados.reduce((a, b) => a + b, 0);
  const pares = ordenados.filter(n => n % 2 === 0).length;
  const consecutivos = contarConsecutivos(ordenados);
  const vencidosIncluidos = ordenados.filter(n => {
    const s = stats[n];
    return s && (s.estado === 'VENCIDO' || s.estado === 'ATRASADO');
  });
  const decenaCounts = contarPorDecena(ordenados);
  const decenasUsadas = decenaCounts
    .map((c, idx) => (c > 0 ? idx : -1))
    .filter(idx => idx >= 0);
  const maxPorDecena = Math.max(...decenaCounts);
  const mayores31 = ordenados.filter(n => n >= 32).length;
  const antipopularidad = calcularAntipopularidad(ordenados);

  const [minPares, maxPares] = [
    Math.min(config.filtroParidad[0], config.filtroParidad[1]),
    Math.max(config.filtroParidad[0], config.filtroParidad[1]),
  ];
  const [minSuma, maxSuma] = [
    Math.min(config.filtroSuma[0], config.filtroSuma[1]),
    Math.max(config.filtroSuma[0], config.filtroSuma[1]),
  ];

  // Score compuesto real (promedio normalizado de los 6 pesos)
  const rawScore =
    ordenados.reduce((acc, n) => acc + (scoredMap.get(n)?.score ?? 0), 0) / ordenados.length;
  const score = parseFloat(rawScore.toFixed(2));

  // Razones explicativas reales
  const razones: string[] = [];
  const formaDecenas = [...decenaCounts]
    .filter(c => c > 0)
    .sort((a, b) => b - a)
    .join('-');
  razones.push(`${decenasUsadas.length} dec. (${formaDecenas})`);
  if (consecutivos === 0) razones.push('0 consec.');
  else if (consecutivos === 1) razones.push('1 par consec.');
  if (vencidosIncluidos.length > 0) {
    razones.push(`${vencidosIncluidos.length} venc./atr.`);
  }
  if (mayores31 >= 2) razones.push(`${mayores31} nros ≥32`);

  // Detectar pares frecuentes reales incluidos en la tarjeta
  if (config.usarParesFrecuentes && pairMap.size > 0) {
    const paresEnTarjeta: string[] = [];
    for (let i = 0; i < ordenados.length - 1; i++) {
      for (let j = i + 1; j < ordenados.length; j++) {
        const key = `${ordenados[i]}-${ordenados[j]}`;
        if (pairMap.has(key)) {
          paresEnTarjeta.push(
            `${String(ordenados[i]).padStart(2, '0')}-${String(ordenados[j]).padStart(2, '0')}`,
          );
        }
      }
    }
    if (paresEnTarjeta.length > 0) {
      razones.push(`Par frec. ${paresEnTarjeta[0]}`);
    }
  }

  if (config.modo !== 'AMBOS') razones.push(`Modo ${config.modo}`);

  // Perfil calibrado (0-100) que diferencia tarjetas sin saturarse en 100/100:
  // Suma cercana a 135 (25) + Paridad (20) + Forma decenas (20) + Consecutivos (15) + Anti-pozo (20)
  let perfil = 0;

  // 1. Suma (0-25 pts)
  if (suma >= minSuma && suma <= maxSuma) {
    const distCentro = Math.abs(suma - 135);
    perfil += Math.max(10, 25 - distCentro * 0.3);
  } else {
    const distBorde = suma < minSuma ? minSuma - suma : suma - maxSuma;
    perfil += Math.max(0, 8 - distBorde * 0.3);
  }

  // 2. Paridad (0-20 pts)
  if (pares >= minPares && pares <= maxPares) {
    if (pares === 3) perfil += 20;
    else if (pares === 2 || pares === 4) perfil += 15;
    else perfil += 10;
  }

  // 3. Distribución de decenas (0-20 pts)
  if (decenasUsadas.length === 4 && maxPorDecena <= 2) perfil += 20; // 2-2-1-1-0 (patrón #1 real)
  else if (decenasUsadas.length >= 3 && maxPorDecena <= 3) perfil += 16; // 3-2-1-0-0, 3-1-1-1-0, 2-1-1-1-1, 2-2-2-0-0
  else perfil += 6;

  // 4. Consecutivos (0-15 pts)
  if (consecutivos === 0) perfil += 15;
  else if (consecutivos === 1) perfil += 13;
  else if (consecutivos === 2) perfil += 5;

  // 5. Anti-popularidad / valor esperado (0-20 pts)
  perfil += antipopularidad * 0.2;

  const confianza = Math.max(0, Math.min(100, Math.round(perfil)));

  return {
    numeros: ordenados,
    suma,
    pares,
    consecutivos,
    vencidosIncluidos,
    decenasUsadas,
    mayores31,
    antipopularidad,
    confianza,
    score,
    cumpleFiltros,
    razones,
    historico: compararConHistorico(ordenados, allSorteos),
  };
}

// ── Generador avanzado (1 tarjeta) ──────────────────────────────────────────

export function generarTarjetaAvanzada(
  stats: EstadisticaNumero[],
  config: ConfigTarjeta = DEFAULT_CONFIG_TARJETA,
  allSorteos: Sorteo[] = [],
  paresFrecuentes?: { par: [number, number]; veces: number }[],
  tripletasFrecuentes?: { tripla: [number, number, number]; veces: number }[],
  _sesgo?: { numero: number; salePct: number; revPct: number; delta: number }[],
): TarjetaGenerada {
  const lote = generarLoteTarjetas(
    stats,
    1,
    config,
    allSorteos,
    paresFrecuentes,
    tripletasFrecuentes,
  );
  return lote.tarjetas[0];
}

// ── Generador por lote con optimización de cobertura (1, 5 o 10 tarjetas) ───

export function generarLoteTarjetas(
  stats: EstadisticaNumero[],
  cantidad = 1,
  config: ConfigTarjeta = DEFAULT_CONFIG_TARJETA,
  allSorteos: Sorteo[] = [],
  paresFrecuentes?: { par: [number, number]; veces: number }[],
  tripletasFrecuentes?: { tripla: [number, number, number]; veces: number }[],
): ResultadoLote {
  const safeStats = stats.length >= TOTAL_BOLAS ? stats : calcularEstadisticas(allSorteos);
  const pares =
    paresFrecuentes && paresFrecuentes.length > 0
      ? paresFrecuentes
      : config.usarParesFrecuentes && allSorteos.length > 0
        ? calcularParesFrecuentes(allSorteos)
        : [];
  const tripletas =
    tripletasFrecuentes && tripletasFrecuentes.length > 0
      ? tripletasFrecuentes
      : config.usarTripletas && allSorteos.length > 0
        ? calcularTripletasFrecuentes(allSorteos)
        : [];

  // Último sorteo para evitar repetición (si eligió modo específico, prioriza el último de ese modo)
  const recientesNumeros = new Set<number>();
  if (config.evitarRepeticionReciente && allSorteos.length > 0) {
    const ultimoRelevante =
      config.modo !== 'AMBOS'
        ? allSorteos.find(s => s.tipo === config.modo) ?? allSorteos[0]
        : allSorteos[0];
    numerosArray(ultimoRelevante).forEach(n => recientesNumeros.add(n));
  }

  // Combinaciones exactas ya salidas en histórico
  const historicasSet = new Set<string>();
  if (config.evitarHistoricas !== false) {
    allSorteos.forEach(s => {
      const key = numerosArray(s)
        .sort((a, b) => a - b)
        .join('-');
      historicasSet.add(key);
    });
  }

  const scored = computeBaseScores(safeStats, config, pares, tripletas, recientesNumeros);
  const scoredMap = new Map(scored.map(s => [s.numero, s]));
  const pairMap = buildPairLookup(pares);
  const tripletList = buildTripletLookup(tripletas);

  const estrategia = config.estrategia ?? 'EQUILIBRADO';
  const esCobertura = estrategia === 'COBERTURA' && cantidad > 1;
  const esLoteMultiple = cantidad > 1;
  const usoFactor = esCobertura ? 2.4 : esLoteMultiple ? 0.6 : 0;
  const maxRepSuave = Math.max(2, Math.ceil((cantidad * 6) / TOTAL_BOLAS) + 1);
  const tarjetasPreviasSet = new Set<string>();
  const usoPrevio = new Map<number, number>();
  const tarjetas: TarjetaGenerada[] = [];

  const MAX_INTENTOS = 250;

  for (let idx = 0; idx < cantidad; idx++) {
    const candidatasValidas: number[][] = [];
    const targetPoolSize = esCobertura ? 18 : esLoteMultiple ? 6 : 1;
    let mejorFallback: { nums: number[]; pen: number } | null = null;

    for (let intento = 0; intento < MAX_INTENTOS; intento++) {
      const nums = muestrearCandidata(
        scored,
        config,
        pairMap,
        tripletList,
        esLoteMultiple ? usoPrevio : undefined,
        usoFactor,
      );
      const { cumple, penalizacion } = evaluarViolacionFiltros(
        nums,
        config,
        historicasSet,
        tarjetasPreviasSet,
      );

      if (cumple) {
        candidatasValidas.push(nums);
        if (candidatasValidas.length >= targetPoolSize) break;
      } else if (!mejorFallback || penalizacion < mejorFallback.pen) {
        mejorFallback = { nums, pen: penalizacion };
      }
    }

    let elegida: number[];
    let cumpleFiltros = true;

    if (candidatasValidas.length > 0) {
      if (esCobertura && tarjetas.length > 0) {
        // Seleccionar la candidata que maximiza cobertura nueva y minimiza solapamiento máximo
        elegida = candidatasValidas[0];
        let mejorScoreCobertura = -Infinity;

        for (const cand of candidatasValidas) {
          const nuevos = cand.filter(n => !usoPrevio.has(n)).length;
          const maxOverlap = Math.max(
            ...tarjetas.map(prev => {
              const prevSet = new Set(prev.numeros);
              return cand.filter(n => prevSet.has(n)).length;
            }),
          );
          const avgUso =
            cand.reduce((acc, n) => acc + (usoPrevio.get(n) ?? 0), 0) / cand.length;
          const scoreCob = nuevos * 3 - maxOverlap * 4 - avgUso * 1.5;
          if (scoreCob > mejorScoreCobertura) {
            mejorScoreCobertura = scoreCob;
            elegida = cand;
          }
        }
      } else if (esLoteMultiple && tarjetas.length > 0) {
        // Alternancia suave en lotes de 5 o 10: evita repetir una misma bolilla en exceso
        elegida = candidatasValidas[0];
        let mejorScoreAlt = -Infinity;

        for (const cand of candidatasValidas) {
          const excesos = cand.filter(n => (usoPrevio.get(n) ?? 0) >= maxRepSuave).length;
          const maxOverlap = Math.max(
            ...tarjetas.map(prev => {
              const prevSet = new Set(prev.numeros);
              return cand.filter(n => prevSet.has(n)).length;
            }),
          );
          const scoreAlt = -excesos * 5 - Math.max(0, maxOverlap - 2) * 3;
          if (scoreAlt > mejorScoreAlt) {
            mejorScoreAlt = scoreAlt;
            elegida = cand;
          }
        }
      } else {
        elegida = candidatasValidas[0];
      }
    } else {
      elegida = mejorFallback
        ? mejorFallback.nums
        : muestrearCandidata(scored, config, pairMap, tripletList);
      cumpleFiltros = false;
    }

    tarjetasPreviasSet.add(elegida.join('-'));
    elegida.forEach(n => usoPrevio.set(n, (usoPrevio.get(n) ?? 0) + 1));

    tarjetas.push(
      construirTarjeta(
        elegida,
        safeStats,
        scoredMap,
        config,
        recientesNumeros,
        pairMap,
        cumpleFiltros,
        allSorteos,
      ),
    );
  }

  // Métricas de cobertura del lote
  const numerosCubiertos = usoPrevio.size;
  let totalSolap = 0;
  let totalParesTarjetas = 0;
  for (let i = 0; i < tarjetas.length - 1; i++) {
    const setA = new Set(tarjetas[i].numeros);
    for (let j = i + 1; j < tarjetas.length; j++) {
      totalSolap += tarjetas[j].numeros.filter(n => setA.has(n)).length;
      totalParesTarjetas++;
    }
  }

  return {
    tarjetas,
    numerosCubiertos,
    solapamientoPromedio:
      totalParesTarjetas > 0 ? parseFloat((totalSolap / totalParesTarjetas).toFixed(2)) : 0,
    cumplenFiltros: tarjetas.filter(t => t.cumpleFiltros).length,
  };
}

// ── Backtest walk-forward (sin fuga de futuro) vs azar uniforme ─────────────

function generarTarjetaUniforme(): number[] {
  const pool = Array.from({ length: TOTAL_BOLAS }, (_, i) => i);
  for (let i = 0; i < 6; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 6).sort((a, b) => a - b);
}

export function ejecutarBacktest(
  sorteos: Sorteo[],
  config: ConfigTarjeta,
  ventana = 40,
  tarjetasPorSorteo = 5,
): ResultadoBacktest {
  // sorteos está ordenado del más nuevo (0) al más viejo (N-1)
  // Para evaluar sorteo[i], entrenamos SOLO con sorteos.slice(i + 1) (pasado estricto)
  const minHistorial = 30;
  const sorteosFiltrados =
    config.modo !== 'AMBOS' ? sorteos.filter(s => s.tipo === config.modo) : sorteos;

  const maxEvaluables = Math.max(0, sorteosFiltrados.length - minHistorial);
  const evaluados = Math.min(ventana, maxEvaluables);

  const acumEst = { hits: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 };
  const acumAzar = { hits: 0, h2: 0, h3: 0, h4: 0, h5: 0, h6: 0 };

  let actualEvaluados = 0;

  for (let i = 0; i < evaluados; i++) {
    const objetivo = sorteosFiltrados[i];
    // Índice del sorteo objetivo dentro de la serie completa para cortar el futuro sin fuga
    const idxEnTodos = sorteos.findIndex(s => s.id === objetivo.id);
    const pasado = idxEnTodos >= 0 ? sorteos.slice(idxEnTodos + 1) : sorteosFiltrados.slice(i + 1);
    if (pasado.length < minHistorial) break;
    actualEvaluados++;

    const statsPasado = calcularEstadisticas(pasado);
    const paresPasado = config.usarParesFrecuentes ? calcularParesFrecuentes(pasado) : [];
    const triplasPasado = config.usarTripletas ? calcularTripletasFrecuentes(pasado) : [];

    const lote = generarLoteTarjetas(
      statsPasado,
      tarjetasPorSorteo,
      config,
      pasado,
      paresPasado,
      triplasPasado,
    );

    const ganadores = new Set(numerosArray(objetivo));

    lote.tarjetas.forEach(t => {
      const hits = t.numeros.filter(n => ganadores.has(n)).length;
      acumEst.hits += hits;
      if (hits >= 2) acumEst.h2++;
      if (hits >= 3) acumEst.h3++;
      if (hits >= 4) acumEst.h4++;
      if (hits >= 5) acumEst.h5++;
      if (hits === 6) acumEst.h6++;
    });

    for (let k = 0; k < tarjetasPorSorteo; k++) {
      const rnd = generarTarjetaUniforme();
      const hits = rnd.filter(n => ganadores.has(n)).length;
      acumAzar.hits += hits;
      if (hits >= 2) acumAzar.h2++;
      if (hits >= 3) acumAzar.h3++;
      if (hits >= 4) acumAzar.h4++;
      if (hits >= 5) acumAzar.h5++;
      if (hits === 6) acumAzar.h6++;
    }
  }

  const totalTarjetas = actualEvaluados * tarjetasPorSorteo;
  const div = totalTarjetas || 1;

  return {
    sorteosEvaluados: actualEvaluados,
    tarjetasPorSorteo,
    totalTarjetas,
    estrategia: {
      promedioAciertos: parseFloat((acumEst.hits / div).toFixed(2)),
      aciertos2Mas: acumEst.h2,
      aciertos3Mas: acumEst.h3,
      aciertos4Mas: acumEst.h4,
      aciertos5Mas: acumEst.h5,
      aciertos6: acumEst.h6,
    },
    azarUniforme: {
      promedioAciertos: parseFloat((acumAzar.hits / div).toFixed(2)),
      aciertos2Mas: acumAzar.h2,
      aciertos3Mas: acumAzar.h3,
      aciertos4Mas: acumAzar.h4,
      aciertos5Mas: acumAzar.h5,
      aciertos6: acumAzar.h6,
    },
  };
}

// ── Original basic generator (00..45) ───────────────────────────────────────

export function generarTarjeta(stats: EstadisticaNumero[]): number[] {
  const validStats = stats.filter(s => s.numero >= 0 && s.numero <= MAX_NUMERO);
  const decenas = [
    validStats.filter(s => s.numero <= 9),
    validStats.filter(s => s.numero >= 10 && s.numero <= 19),
    validStats.filter(s => s.numero >= 20 && s.numero <= 29),
    validStats.filter(s => s.numero >= 30 && s.numero <= 39),
    validStats.filter(s => s.numero >= 40 && s.numero <= MAX_NUMERO),
  ];
  const elegidos = new Set<number>();
  for (const grupo of decenas) {
    if (!grupo.length) continue;
    const total = grupo.reduce((a, s) => a + s.puntaje + 0.01, 0);
    let r = Math.random() * total;
    for (const s of grupo) {
      r -= s.puntaje + 0.01;
      if (r <= 0) {
        elegidos.add(s.numero);
        break;
      }
    }
  }
  for (const s of [...validStats].sort((a, b) => b.puntaje - a.puntaje)) {
    if (elegidos.size >= 6) break;
    elegidos.add(s.numero);
  }
  return Array.from(elegidos).sort((a, b) => a - b);
}

// ── Colors ─────────────────────────────────────────────────────────────────

export function colorPorNumero(n: number): string {
  if (n <= 9) return '#006100';
  if (n <= 19) return '#9C6500';
  if (n <= 29) return '#9C0006';
  if (n <= 39) return '#0070C0';
  return '#1a1a1a';
}

export function colorFondoNumero(n: number): string {
  if (n <= 9) return '#A5D6A7';
  if (n <= 19) return '#FFCC80';
  if (n <= 29) return '#EF9A9A';
  if (n <= 39) return '#90CAF9';
  return '#E0E0E0';
}
