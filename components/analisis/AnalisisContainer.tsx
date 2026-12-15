'use client';
import { Sorteo } from '@/lib/types';
import { EstadisticaNumero, GrupoBolillero, detectarGrupoBolillero } from '@/lib/analysis';
import { Semaforo } from './Semaforo';
import { AnalisisGraficos } from './AnalisisGraficos';
import { GeneradorAvanzado } from './GeneradorAvanzado';

interface Props {
  sorteos: Sorteo[];
  stats: EstadisticaNumero[];
  grupo?: GrupoBolillero;
}

export function AnalisisContainer({ sorteos, stats, grupo }: Props) {
  const grupoActivo = grupo ?? detectarGrupoBolillero(sorteos);

  return (
    <div className="space-y-4 overflow-auto h-full pb-8 p-4">
      <Semaforo stats={stats} />
      <GeneradorAvanzado stats={stats} sorteos={sorteos} grupo={grupoActivo} />
      <AnalisisGraficos stats={stats} sorteos={sorteos} grupo={grupoActivo} />
    </div>
  );
}
