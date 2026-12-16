'use client';
import { useState, useMemo, useEffect } from 'react';
import { Sorteo } from '@/lib/types';
import {
  EstadisticaNumero,
  ConfigTarjeta,
  DEFAULT_CONFIG_TARJETA,
  EstrategiaGenerador,
  GrupoBolillero,
  ModoGenerador,
  ResultadoBacktest,
  ResultadoLote,
  TarjetaGenerada,
  calcularParesFrecuentes,
  calcularTripletasFrecuentes,
  colorPorNumero,
  colorFondoNumero,
  detectarGrupoBolillero,
  ejecutarBacktest,
  generarLoteTarjetas,
} from '@/lib/analysis';

interface Props {
  stats: EstadisticaNumero[];
  sorteos?: Sorteo[];
  grupo?: GrupoBolillero;
}

const ESTRATEGIAS: { id: EstrategiaGenerador; label: string; desc: string }[] = [
  {
    id: 'EQUILIBRADO',
    label: 'Equilibrado',
    desc: 'Aplica los filtros combinatorios reales (suma, paridad, decenas, consecutivos y afinidad histórica).',
  },
  {
    id: 'ANTI_POZO',
    label: 'Anti-Pozo Compartido',
    desc: 'Prioriza bolillas ≥32 y 00 y evita fechas (01–31) o patrones populares para reducir chances de dividir premio.',
  },
  {
    id: 'COBERTURA',
    label: 'Cobertura Multi-Boleta',
    desc: 'Al generar 5 o 10 tarjetas, optimiza el lote completo para cubrir más bolillas con mínimo solapamiento.',
  },
];

function TarjetaCard({ t, config }: { t: TarjetaGenerada; config: ConfigTarjeta }) {
  const [minSuma, maxSuma] = [
    Math.min(config.filtroSuma[0], config.filtroSuma[1]),
    Math.max(config.filtroSuma[0], config.filtroSuma[1]),
  ];
  const [minPares, maxPares] = [
    Math.min(config.filtroParidad[0], config.filtroParidad[1]),
    Math.max(config.filtroParidad[0], config.filtroParidad[1]),
  ];

  const sumaOk = t.suma >= minSuma && t.suma <= maxSuma;
  const paresOk = t.pares >= minPares && t.pares <= maxPares;
  const consecOk = !config.penalizarConsecutivos || t.consecutivos <= 1;

  return (
    <div
      className={`bg-white rounded-lg p-3 shadow-sm border ${
        t.cumpleFiltros ? 'border-gray-200' : 'border-amber-300 bg-amber-50/30'
      }`}
    >
      <div className="flex gap-1.5 justify-center mb-2.5">
        {t.numeros.map((n, i) => (
          <span
            key={i}
            className="font-mono font-bold text-sm px-2 py-1 rounded text-center min-w-[2rem]"
            style={{ color: colorPorNumero(n), backgroundColor: colorFondoNumero(n) }}
          >
            {String(n).padStart(2, '0')}
          </span>
        ))}
      </div>

      {!t.cumpleFiltros && (
        <p className="text-[11px] text-amber-700 bg-amber-100 rounded px-2 py-0.5 mb-2 text-center">
          Filtros muy restrictivos: se muestra la mejor aproximación encontrada.
        </p>
      )}

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-gray-600">
        <div>
          Suma: <span className="font-semibold">{t.suma}</span>{' '}
          <span className={sumaOk ? 'text-green-600' : 'text-amber-600'}>{sumaOk ? '✓' : '⚠'}</span>
        </div>
        <div>
          Pares: <span className="font-semibold">{t.pares}/6</span>{' '}
          <span className={paresOk ? 'text-green-600' : 'text-amber-600'}>
            {paresOk ? '✓' : '⚠'}
          </span>
        </div>
        <div>
          Consec.: <span className="font-semibold">{t.consecutivos}</span>{' '}
          <span className={consecOk ? 'text-green-600' : 'text-amber-600'}>
            {consecOk ? '✓' : '⚠'}
          </span>
        </div>
        <div>
          Venc./Atr.: <span className="font-semibold">{t.vencidosIncluidos.length}</span>
        </div>
        <div>
          Anti-pozo: <span className="font-semibold text-indigo-600">{t.antipopularidad}/100</span>
        </div>
        <div>
          Perfil: <span className="font-bold text-blue-600">{t.confianza}/100</span>
        </div>
      </div>

      {t.razones.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-gray-100">
          {t.razones.slice(0, 5).map((r, idx) => (
            <span
              key={idx}
              className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded"
            >
              {r}
            </span>
          ))}
        </div>
      )}

      {t.historico && (
        <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
          <span>
            Últ. sorteo ({t.historico.tipoUltimo}):{' '}
            <strong className="text-gray-700">{t.historico.aciertosUltimo}</strong> ac.
          </span>
          <span>
            Máx hist.: <strong className="text-gray-700">{t.historico.maxAciertosHistorico}</strong>
            {t.historico.salioExacta ? (
              <span className="ml-1 text-red-600 font-semibold">(ya salió)</span>
            ) : (
              <span className="ml-1 text-green-600">(inédita)</span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

export function GeneradorAvanzado({ stats, sorteos = [], grupo }: Props) {
  const grupoActivo = grupo ?? detectarGrupoBolillero(sorteos);

  const [config, setConfig] = useState<ConfigTarjeta>({ ...DEFAULT_CONFIG_TARJETA });
  const [lote, setLote] = useState<ResultadoLote | null>(null);
  const [backtest, setBacktest] = useState<ResultadoBacktest | null>(null);

  // Si cambia el grupo de bolillero, normalizar el modo a AMBOS si no pertenece a este bolillero
  useEffect(() => {
    setConfig(prev => {
      const valido =
        prev.modo === 'AMBOS' ||
        (grupoActivo === 'SALE_REV' && (prev.modo === 'SALE' || prev.modo === 'REV')) ||
        (grupoActivo === 'TRAD_2DA' && (prev.modo === 'TRAD' || prev.modo === '2DA'));
      return valido ? prev : { ...prev, modo: 'AMBOS' };
    });
    setLote(null);
    setBacktest(null);
  }, [grupoActivo]);

  const paresFrecuentes = useMemo(() => calcularParesFrecuentes(sorteos), [sorteos]);
  const tripletasFrecuentes = useMemo(() => calcularTripletasFrecuentes(sorteos), [sorteos]);

  const estrategiaActual = config.estrategia ?? 'EQUILIBRADO';
  const infoEstrategia =
    ESTRATEGIAS.find(e => e.id === estrategiaActual) ?? ESTRATEGIAS[0];

  const opcionesModo: { value: ModoGenerador; label: string }[] =
    grupoActivo === 'TRAD_2DA'
      ? [
          { value: 'AMBOS', label: 'Ambos (TRAD + 2DA)' },
          { value: 'TRAD', label: 'Tradicional (TRAD)' },
          { value: '2DA', label: 'La Segunda (2DA)' },
        ]
      : [
          { value: 'AMBOS', label: 'Ambos (SALE + REV)' },
          { value: 'SALE', label: 'Siempre Sale (SALE)' },
          { value: 'REV', label: 'Revancha (REV)' },
        ];

  function generar(cantidad = 1) {
    const res = generarLoteTarjetas(
      stats,
      cantidad,
      config,
      sorteos,
      paresFrecuentes,
      tripletasFrecuentes,
    );
    setLote(res);
  }

  function correrBacktest() {
    if (sorteos.length < 35) return;
    const res = ejecutarBacktest(sorteos, config, 40, 5);
    setBacktest(res);
  }

  return (
    <div className="bg-white rounded-lg p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-xs uppercase tracking-wide text-gray-500">
            Generador estadístico inteligente (00–45)
          </h3>
          <p className="text-xs text-gray-400 mt-1">{infoEstrategia.desc}</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            onClick={() => generar(1)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg font-medium"
          >
            🎲 1
          </button>
          <button
            onClick={() => generar(5)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg font-medium"
          >
            🎲 5
          </button>
          <button
            onClick={() => generar(10)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded-lg font-medium"
          >
            🎲 10
          </button>
          {sorteos.length >= 35 && (
            <button
              onClick={correrBacktest}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs rounded-lg font-medium"
              title="Prueba esta configuración sobre los últimos 40 sorteos sin usar datos futuros"
            >
              📊 Backtest
            </button>
          )}
          <button
            onClick={() => {
              setLote(null);
              setBacktest(null);
            }}
            className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs rounded-lg font-medium"
          >
            🗑️ Limpiar
          </button>
        </div>
      </div>

      {/* Selector de estrategia */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {ESTRATEGIAS.map(e => (
          <button
            key={e.id}
            type="button"
            onClick={() => setConfig(c => ({ ...c, estrategia: e.id }))}
            className={`px-2.5 py-1 rounded-md text-xs font-medium border transition ${
              estrategiaActual === e.id
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {e.label}
          </button>
        ))}
      </div>

      {/* Config */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4 p-3 bg-gray-50 rounded-lg text-xs">
        <div>
          <label className="block text-gray-500 mb-1">Modalidad</label>
          <select
            value={config.modo}
            onChange={e => setConfig(c => ({ ...c, modo: e.target.value as ModoGenerador }))}
            className="w-full border rounded px-2 py-1.5 bg-white"
          >
            {opcionesModo.map(op => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-gray-500 mb-1">Suma (mín – máx)</label>
          <div className="flex gap-1">
            <input
              type="number"
              min={15}
              max={255}
              value={config.filtroSuma[0]}
              onChange={e =>
                setConfig(c => ({
                  ...c,
                  filtroSuma: [Number(e.target.value), c.filtroSuma[1]],
                }))
              }
              className="w-1/2 border rounded px-1.5 py-1.5 bg-white"
            />
            <input
              type="number"
              min={15}
              max={255}
              value={config.filtroSuma[1]}
              onChange={e =>
                setConfig(c => ({
                  ...c,
                  filtroSuma: [c.filtroSuma[0], Number(e.target.value)],
                }))
              }
              className="w-1/2 border rounded px-1.5 py-1.5 bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-gray-500 mb-1">Pares (mín – máx)</label>
          <div className="flex gap-1">
            <input
              type="number"
              min={0}
              max={6}
              value={config.filtroParidad[0]}
              onChange={e =>
                setConfig(c => ({
                  ...c,
                  filtroParidad: [
                    Math.max(0, Math.min(6, Number(e.target.value))),
                    c.filtroParidad[1],
                  ],
                }))
              }
              className="w-1/2 border rounded px-1.5 py-1.5 bg-white"
            />
            <input
              type="number"
              min={0}
              max={6}
              value={config.filtroParidad[1]}
              onChange={e =>
                setConfig(c => ({
                  ...c,
                  filtroParidad: [
                    c.filtroParidad[0],
                    Math.max(0, Math.min(6, Number(e.target.value))),
                  ],
                }))
              }
              className="w-1/2 border rounded px-1.5 py-1.5 bg-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={config.incluirVencidos}
              onChange={e => setConfig(c => ({ ...c, incluirVencidos: e.target.checked }))}
              id="chkVencidos"
            />
            <label htmlFor="chkVencidos">Priorizar vencidos</label>
          </div>
          <div className="flex items-center gap-1.5" title="Exige entre 3 y 5 decenas distintas cualesquiera (máx. 3 bolillas en una misma decena, cubre ~97% de los sorteos reales)">
            <input
              type="checkbox"
              checked={config.respetoDecenas}
              onChange={e => setConfig(c => ({ ...c, respetoDecenas: e.target.checked }))}
              id="chkDecenas"
            />
            <label htmlFor="chkDecenas">Balance decenas (3–5)</label>
          </div>
          <div className="flex items-center gap-1.5" title="Permite 0 o 1 par consecutivo (~87% de los sorteos) y evita 2 o más consecutivos">
            <input
              type="checkbox"
              checked={config.penalizarConsecutivos}
              onChange={e =>
                setConfig(c => ({ ...c, penalizarConsecutivos: e.target.checked }))
              }
              id="chkConsec"
            />
            <label htmlFor="chkConsec">Máx. 1 consecutivo</label>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={config.usarParesFrecuentes}
              onChange={e => setConfig(c => ({ ...c, usarParesFrecuentes: e.target.checked }))}
              id="chkPares"
            />
            <label htmlFor="chkPares">Pares frecuentes</label>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={config.usarTripletas}
              onChange={e => setConfig(c => ({ ...c, usarTripletas: e.target.checked }))}
              id="chkTriplas"
            />
            <label htmlFor="chkTriplas">Tripletas frec.</label>
          </div>
          <div className="flex items-center gap-1.5" title="Opcional: reduce bolillas del último sorteo (por defecto apagado porque ~59% de los sorteos repite al menos 1 bolilla)">
            <input
              type="checkbox"
              checked={config.evitarRepeticionReciente}
              onChange={e =>
                setConfig(c => ({ ...c, evitarRepeticionReciente: e.target.checked }))
              }
              id="chkRep"
            />
            <label htmlFor="chkRep">Evitar último sorteo</label>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={config.evitarHistoricas !== false}
              onChange={e => setConfig(c => ({ ...c, evitarHistoricas: e.target.checked }))}
              id="chkHist"
            />
            <label htmlFor="chkHist">Evitar ya salidas</label>
          </div>
        </div>
      </div>

      {/* Resumen del lote */}
      {lote && lote.tarjetas.length > 0 && (
        <>
          {lote.tarjetas.length > 1 && (() => {
            const conteo = new Map<number, number>();
            lote.tarjetas.forEach(t =>
              t.numeros.forEach(n => conteo.set(n, (conteo.get(n) ?? 0) + 1)),
            );
            const maxRep = Math.max(...Array.from(conteo.values()), 0);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                <span>
                  <strong>Cobertura:</strong> {lote.numerosCubiertos}/46 bolillas (
                  {Math.round((lote.numerosCubiertos / 46) * 100)}%)
                </span>
                <span>
                  <strong>Solapamiento prom.:</strong> {lote.solapamientoPromedio} nros/par
                </span>
                <span>
                  <strong>Máx. rep./bolilla:</strong> {maxRep}× en {lote.tarjetas.length} tarjetas
                </span>
                <span>
                  <strong>Filtros OK:</strong> {lote.cumplenFiltros}/{lote.tarjetas.length}
                </span>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {lote.tarjetas.map((t, i) => (
              <TarjetaCard key={i} t={t} config={config} />
            ))}
          </div>
        </>
      )}

      {/* Resultados del backtest walk-forward */}
      {backtest && (
        <div className="mt-4 p-3 bg-indigo-50/60 border border-indigo-200 rounded-lg text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="font-semibold text-indigo-900">
              Backtest walk-forward ({backtest.sorteosEvaluados} sorteos ×{' '}
              {backtest.tarjetasPorSorteo} tarjetas = {backtest.totalTarjetas} jugadas)
            </span>
            <span className="text-[11px] text-indigo-700">
              Sin fuga de futuro (solo historial previo a cada sorteo)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-indigo-200 text-indigo-800">
                  <th className="py-1 pr-2">Método</th>
                  <th className="py-1 px-2">Prom. aciertos</th>
                  <th className="py-1 px-2">≥ 2 ac.</th>
                  <th className="py-1 px-2">≥ 3 ac.</th>
                  <th className="py-1 px-2">≥ 4 ac.</th>
                  <th className="py-1 px-2">≥ 5 ac.</th>
                  <th className="py-1 pl-2">6 ac.</th>
                </tr>
              </thead>
              <tbody className="text-gray-700">
                <tr className="border-b border-indigo-100">
                  <td className="py-1 pr-2 font-medium">Tu configuración ({estrategiaActual})</td>
                  <td className="py-1 px-2 font-semibold">{backtest.estrategia.promedioAciertos}</td>
                  <td className="py-1 px-2">{backtest.estrategia.aciertos2Mas}</td>
                  <td className="py-1 px-2">{backtest.estrategia.aciertos3Mas}</td>
                  <td className="py-1 px-2">{backtest.estrategia.aciertos4Mas}</td>
                  <td className="py-1 px-2">{backtest.estrategia.aciertos5Mas}</td>
                  <td className="py-1 pl-2">{backtest.estrategia.aciertos6}</td>
                </tr>
                <tr>
                  <td className="py-1 pr-2 text-gray-500">Azar uniforme (referencia)</td>
                  <td className="py-1 px-2">{backtest.azarUniforme.promedioAciertos}</td>
                  <td className="py-1 px-2">{backtest.azarUniforme.aciertos2Mas}</td>
                  <td className="py-1 px-2">{backtest.azarUniforme.aciertos3Mas}</td>
                  <td className="py-1 px-2">{backtest.azarUniforme.aciertos4Mas}</td>
                  <td className="py-1 px-2">{backtest.azarUniforme.aciertos5Mas}</td>
                  <td className="py-1 pl-2">{backtest.azarUniforme.aciertos6}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-indigo-800/80 mt-2">
            Valor teórico esperado por tarjeta al azar: 0.78 aciertos. La ventaja real de estrategias como <strong>Anti-Pozo</strong> o <strong>Cobertura</strong> no está en cambiar la probabilidad individual (1 en 9.366.819), sino en evitar dividir premios y optimizar múltiples boletas.
          </p>
        </div>
      )}

      <p className="text-xs text-gray-400 mt-3 border-t pt-3">
        El Quini 6 sortea 6 bolillas del 00 al 45 (9.366.819 combinaciones equiprobables). Estos filtros son herramientas de análisis combinatorio, cobertura y gestión de pozo compartido, no garantías de acierto.
      </p>
    </div>
  );
}
