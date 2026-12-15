'use client';
import { useMemo } from 'react';
import {
  EstadisticaNumero,
  GrupoBolillero,
  calcularParidad,
  calcularConsecutivos,
  calcularSuma,
  calcularDecenas,
  calcularParesFrecuentes,
  calcularRepeticionDiaria,
  calcularTendencias,
  calcularResumenUniformidad,
  colorPorNumero,
  detectarGrupoBolillero,
} from '@/lib/analysis';
import { Sorteo } from '@/lib/types';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface Props {
  stats: EstadisticaNumero[];
  sorteos: Sorteo[];
  grupo?: GrupoBolillero;
}

const DECENA_COLORS = ['#006100', '#9C6500', '#9C0006', '#0070C0', '#1a1a1a'];

export function AnalisisGraficos({ sorteos, grupo }: Props) {
  const grupoActivo = grupo ?? detectarGrupoBolillero(sorteos);
  const etiquetaPar = grupoActivo === 'TRAD_2DA' ? 'TRAD↔2DA' : 'SALE↔REV';
  const nombresPar =
    grupoActivo === 'TRAD_2DA' ? 'Tradicional y La Segunda' : 'Revancha y Siempre Sale';

  const {
    paridadDist,
    consecDist,
    sumaDist,
    decenasDist,
    paresFrec,
    repDiaria,
    tendencias,
    resumen,
  } = useMemo(
    () => ({
      paridadDist: calcularParidad(sorteos),
      consecDist: calcularConsecutivos(sorteos),
      sumaDist: calcularSuma(sorteos),
      decenasDist: calcularDecenas(sorteos),
      paresFrec: calcularParesFrecuentes(sorteos),
      repDiaria: calcularRepeticionDiaria(sorteos),
      tendencias: calcularTendencias(sorteos, 30),
      resumen: calcularResumenUniformidad(sorteos),
    }),
    [sorteos],
  );

  const paridadData = paridadDist.map((v, i) => ({ name: `${i}`, value: v, label: i }));
  const totalSorteos = sorteos.length;

  const consecData = [
    { name: '0', value: consecDist[0] },
    { name: '1', value: consecDist[1] },
    { name: '2', value: consecDist[2] },
    { name: '3+', value: consecDist[3] },
  ];
  const pctConsec01 =
    totalSorteos > 0
      ? (((consecDist[0] + consecDist[1]) / totalSorteos) * 100).toFixed(1)
      : '0.0';

  const topRachas = [...tendencias].sort((a, b) => b.delta - a.delta).slice(0, 6);
  const topEnfriadas = [...tendencias].sort((a, b) => a.delta - b.delta).slice(0, 6);

  return (
    <div className="space-y-4">
      {/* Diagnóstico estadístico del bolillero (Chi-cuadrado + empírico vs teórico) */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="text-xs uppercase tracking-wide text-gray-500">
            Diagnóstico del bolillero ({etiquetaPar})
          </h3>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
              resumen.esUniforme
                ? 'bg-green-100 text-green-700'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {resumen.esUniforme
              ? `Uniforme (p = ${resumen.pValor})`
              : `Desvío significativo (p = ${resumen.pValor})`}
          </span>
        </div>
        <p className="text-xs text-gray-400 mb-3">
          Test de bondad de ajuste χ² sobre las 46 bolillas (00–45) agrupando los sorteos consecutivos del mismo bolillero ({nombresPar}). Compara el comportamiento observado contra el azar puro.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-gray-50 rounded-lg">
            <div className="text-gray-400">Test χ² (gl = {resumen.gl})</div>
            <div className="font-bold text-gray-800 text-sm mt-0.5">{resumen.chi2}</div>
            <div className="text-[11px] text-gray-500">
              Esperado: {resumen.esperadaPorBola} apar./bolilla
            </div>
          </div>
          <div className="p-2.5 bg-gray-50 rounded-lg">
            <div className="text-gray-400">Suma media ± desv.</div>
            <div className="font-bold text-gray-800 text-sm mt-0.5">
              {resumen.mediaSuma} ± {resumen.desvSuma}
            </div>
            <div className="text-[11px] text-gray-500">
              Teórico: {resumen.mediaSumaTeorica} ± {resumen.desvSumaTeorica}
            </div>
          </div>
          <div className="p-2.5 bg-gray-50 rounded-lg">
            <div className="text-gray-400">Paridad 2–4 pares</div>
            <div className="font-bold text-gray-800 text-sm mt-0.5">{resumen.pctParidad2a4}%</div>
            <div className="text-[11px] text-gray-500">
              Teórico: {resumen.pctParidad2a4Teorica}%
            </div>
          </div>
          <div className="p-2.5 bg-gray-50 rounded-lg">
            <div className="text-gray-400">Solap. {etiquetaPar}</div>
            <div className="font-bold text-gray-800 text-sm mt-0.5">
              {resumen.promedioSolapamientoMismoDia} nros/día
            </div>
            <div className="text-[11px] text-gray-500">
              Teórico: {resumen.promedioSolapamientoTeorico} nros/día
            </div>
          </div>
        </div>
      </div>

      {/* Decenas donut */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
          Distribución por decenas (00–45)
        </h3>
        <p className="text-xs text-gray-400 mb-3">
          Las 46 bolillas se dividen en 5 grupos: 0-9, 10-19, 20-29, 30-39 (10 bolillas cada uno) y 40-45 (6 bolillas). Por tamaño de grupo, el promedio esperado por sorteo es 1.30 en los cuatro primeros y 0.78 en 40-45.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie
                data={decenasDist}
                dataKey="count"
                nameKey="decena"
                cx="50%"
                cy="50%"
                outerRadius={65}
                innerRadius={30}
              >
                {decenasDist.map((_, i) => (
                  <Cell key={i} fill={DECENA_COLORS[i]} />
                ))}
              </Pie>
              <Tooltip formatter={(v, n) => [v, n]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex-1 space-y-1 w-full">
            {decenasDist.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="font-medium flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: DECENA_COLORS[i] }}
                  />
                  {d.decena}
                </span>
                <span className="text-gray-500">
                  {d.pct}% · prom. {d.avgPorSorteo}/sorteo
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Paridad & Consecutivos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
            Distribución de pares
          </h3>
          <p className="text-xs text-gray-400 mb-3">
            Con 23 pares y 23 impares en 00–45, la zona verde (2 a 4 pares) concentra la gran mayoría de los sorteos por combinatoria hipergeométrica.
          </p>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={paridadData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={v => [v, 'sorteos']} />
              <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                {paridadData.map((_, i) => (
                  <Cell key={i} fill={i >= 2 && i <= 4 ? '#16A34A' : '#94A3B8'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-400 mt-1">
            Zona verde (2–4 pares) = <strong>{resumen.pctParidad2a4}%</strong> observado (teórico:{' '}
            {resumen.pctParidad2a4Teorica}%)
          </p>
        </div>

        <div className="bg-white rounded-lg p-4 shadow-sm">
          <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
            Pares consecutivos por sorteo
          </h3>
          <p className="text-xs text-gray-400 mb-3">
            Cantidad de pares seguidos (ej. 14–15) en cada sorteo. Tener 0 o 1 par consecutivo es el patrón más habitual.
          </p>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={consecData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip formatter={v => [v, 'sorteos']} />
              <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                {consecData.map((_, i) => (
                  <Cell key={i} fill={i <= 1 ? '#16A34A' : i === 2 ? '#CA8A04' : '#DC2626'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-400 mt-1">
            0 o 1 par consecutivo = <strong>{pctConsec01}%</strong> de los sorteos
          </p>
        </div>
      </div>

      {/* Suma */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">Rango de suma</h3>
        <p className="text-xs text-gray-400 mb-3">
          Suma de las 6 bolillas por sorteo. Por combinatoria (media teórica 135 ± 30.7), la densidad se concentra en el tramo central 111–180.
        </p>
        <div className="space-y-1">
          {sumaDist.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-16 text-right text-gray-500">{s.rango}</span>
              <div className="flex-1 bg-gray-100 rounded-full h-3">
                <div
                  className="h-3 rounded-full"
                  style={{
                    width: `${s.pct}%`,
                    backgroundColor:
                      i === 2 || i === 3 || i === 4
                        ? '#16A34A'
                        : i === 1 || i === 5
                          ? '#CA8A04'
                          : '#DC2626',
                  }}
                />
              </div>
              <span className="w-10 text-gray-500">{s.pct}%</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-1">
          Zona central (111–180) = <strong>{resumen.pctSumaOptima}%</strong> de los sorteos
        </p>
      </div>

      {/* Tendencia últimos 30 sorteos (fórmula corregida) */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
          Tendencia últimos 30 sorteos vs. media histórica
        </h3>
        <p className="text-xs text-gray-400 mb-3">
          Compara apariciones reales en los últimos 30 sorteos del bolillero contra el promedio esperado de cada bolilla según todo su historial.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-medium text-green-700 mb-1.5">En racha (sobre su media)</p>
            <div className="space-y-1">
              {topRachas.map(t => (
                <div key={t.numero} className="flex items-center justify-between">
                  <span
                    className="font-mono font-bold"
                    style={{ color: colorPorNumero(t.numero) }}
                  >
                    {String(t.numero).padStart(2, '0')}
                  </span>
                  <span className="text-gray-500">
                    {t.ultimos30} en últ. 30 (media {t.media30})
                  </span>
                  <span className="font-semibold text-green-600">
                    {t.delta >= 0 ? `+${t.delta}` : t.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="font-medium text-amber-700 mb-1.5">Por debajo de su media</p>
            <div className="space-y-1">
              {topEnfriadas.map(t => (
                <div key={t.numero} className="flex items-center justify-between">
                  <span
                    className="font-mono font-bold"
                    style={{ color: colorPorNumero(t.numero) }}
                  >
                    {String(t.numero).padStart(2, '0')}
                  </span>
                  <span className="text-gray-500">
                    {t.ultimos30} en últ. 30 (media {t.media30})
                  </span>
                  <span className="font-semibold text-amber-600">
                    {t.delta >= 0 ? `+${t.delta}` : t.delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top pares */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
          Pares más frecuentes
        </h3>
        <p className="text-xs text-gray-400 mb-3">
          Los 15 pares de bolillas que más veces coincidieron en un mismo sorteo del bolillero.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
          {paresFrec.slice(0, 15).map((p, i) => (
            <div key={i} className="flex items-center justify-between text-xs border-b border-gray-50 py-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold" style={{ color: colorPorNumero(p.par[0]) }}>
                  {String(p.par[0]).padStart(2, '0')}
                </span>
                <span className="text-gray-300">–</span>
                <span className="font-mono font-bold" style={{ color: colorPorNumero(p.par[1]) }}>
                  {String(p.par[1]).padStart(2, '0')}
                </span>
              </div>
              <span className="text-gray-500">{p.veces} veces</span>
            </div>
          ))}
        </div>
      </div>

      {/* Repetición diaria */}
      <div className="bg-white rounded-lg p-4 shadow-sm">
        <h3 className="text-xs uppercase tracking-wide text-gray-500 mb-1">
          Repetición {etiquetaPar} mismo día
        </h3>
        <p className="text-xs text-gray-400 mb-3">
          Cuántas bolillas se repiten entre {nombresPar} sorteados uno detrás del otro en la misma jornada.
        </p>
        <div className="flex flex-wrap gap-4">
          {repDiaria.map((r, i) => (
            <div key={i} className="flex flex-col items-center min-w-[3.5rem] bg-gray-50 rounded-lg px-2.5 py-1.5">
              <span
                className="text-lg font-bold"
                style={{ color: r.compartidos === 1 ? '#16A34A' : '#374151' }}
              >
                {r.compartidos}
              </span>
              <span className="text-xs font-medium text-gray-600">{r.pct}%</span>
              <span className="text-[10px] text-gray-400">{r.count} días</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-2">
          <strong>{resumen.pctRepeticionMismoDia}%</strong> de las jornadas repiten al menos 1 bolilla entre ambos sorteos (esperado por azar independiente: {resumen.pctRepeticionTeorica}%).
        </p>
      </div>
    </div>
  );
}
