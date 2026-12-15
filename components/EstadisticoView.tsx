'use client';
import { useMemo } from 'react';
import { Sorteo } from '@/lib/types';
import { calcularEstadisticas } from '@/lib/analysis';
import { AnalisisContainer } from './analisis/AnalisisContainer';

interface Props {
  sorteos: Sorteo[];
}

export function EstadisticoView({ sorteos }: Props) {
  const stats = useMemo(() => calcularEstadisticas(sorteos), [sorteos]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-sm font-semibold text-gray-700">Análisis estadístico SALE-REV</h2>
        <p className="text-xs text-gray-500">
          {sorteos.length} sorteos analizados · Bolillero compartido (00–45)
        </p>
      </div>
      <div className="flex-1 overflow-auto">
        <AnalisisContainer sorteos={sorteos} stats={stats} grupo="SALE_REV" />
      </div>
    </div>
  );
}
