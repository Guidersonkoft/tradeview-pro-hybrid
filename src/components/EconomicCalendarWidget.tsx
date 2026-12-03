import React, { useMemo, useState } from 'react';
import { CalendarDays } from 'lucide-react';

interface EconomicEvent {
  id: string;
  dayOffset: 0 | 1;
  timeBrt: string;
  currency: 'USD' | 'EUR' | 'JPY';
  impact: 'high' | 'medium';
  title: string;
  forecast: string;
  previous: string;
}

const BASE_EVENTS: EconomicEvent[] = [
  {
    id: 'ev-1',
    dayOffset: 0,
    timeBrt: '09:30',
    currency: 'USD',
    impact: 'high',
    title: 'Pedidos Iniciais de Seguro-Desemprego',
    forecast: '215K',
    previous: '213K',
  },
  {
    id: 'ev-2',
    dayOffset: 0,
    timeBrt: '10:30',
    currency: 'USD',
    impact: 'high',
    title: 'Discurso de Membro do FOMC (Fed)',
    forecast: '—',
    previous: '—',
  },
  {
    id: 'ev-3',
    dayOffset: 0,
    timeBrt: '12:00',
    currency: 'USD',
    impact: 'high',
    title: 'PMI Industrial ISM',
    forecast: '48.8',
    previous: '48.4',
  },
  {
    id: 'ev-4',
    dayOffset: 0,
    timeBrt: '14:00',
    currency: 'EUR',
    impact: 'medium',
    title: 'Discurso da Presidente do BCE (Lagarde)',
    forecast: '—',
    previous: '—',
  },
  {
    id: 'ev-5',
    dayOffset: 0,
    timeBrt: '20:50',
    currency: 'JPY',
    impact: 'medium',
    title: 'Base Monetária Japonesa (Anual)',
    forecast: '0.4%',
    previous: '0.3%',
  },
  {
    id: 'ev-6',
    dayOffset: 1,
    timeBrt: '07:00',
    currency: 'EUR',
    impact: 'high',
    title: 'IPC (Inflação) Zona do Euro — Anual',
    forecast: '2.3%',
    previous: '2.0%',
  },
  {
    id: 'ev-7',
    dayOffset: 1,
    timeBrt: '10:30',
    currency: 'USD',
    impact: 'high',
    title: 'Relatório de Emprego Non-Farm Payroll (NFP)',
    forecast: '195K',
    previous: '182K',
  },
  {
    id: 'ev-8',
    dayOffset: 1,
    timeBrt: '10:30',
    currency: 'USD',
    impact: 'high',
    title: 'Taxa de Desemprego (EUA)',
    forecast: '4.1%',
    previous: '4.1%',
  },
  {
    id: 'ev-9',
    dayOffset: 1,
    timeBrt: '21:30',
    currency: 'JPY',
    impact: 'high',
    title: 'Gastos das Famílias Japonesas (Anual)',
    forecast: '-0.6%',
    previous: '-1.1%',
  },
];

function formatBrtDayLabel(offset: 0 | 1): string {
  const date = new Date(Date.now() + offset * 86400 * 1000);
  const formatted = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);
  return offset === 0 ? `Hoje · ${formatted}` : `Amanhã · ${formatted}`;
}

export const EconomicCalendarWidget: React.FC = () => {
  const [highImpactOnly, setHighImpactOnly] = useState(true);
  const [currencyFilter, setCurrencyFilter] = useState<
    'ALL' | 'USD' | 'EUR' | 'JPY'
  >('ALL');

  const events = useMemo(() => {
    return BASE_EVENTS.filter((ev) => {
      if (highImpactOnly && ev.impact !== 'high') return false;
      if (currencyFilter !== 'ALL' && ev.currency !== currencyFilter) {
        return false;
      }
      return true;
    });
  }, [highImpactOnly, currencyFilter]);

  const grouped: { label: string; items: EconomicEvent[] }[] = [
    {
      label: formatBrtDayLabel(0),
      items: events.filter((e) => e.dayOffset === 0),
    },
    {
      label: formatBrtDayLabel(1),
      items: events.filter((e) => e.dayOffset === 1),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col h-full bg-[#1e222d]">
      <div className="px-3 py-2 border-b border-[#2a2e39] space-y-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(['ALL', 'USD', 'EUR', 'JPY'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrencyFilter(cur)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                  currencyFilter === cur
                    ? 'bg-[#2962ff] text-white'
                    : 'bg-[#131722] text-[#787b86] hover:text-[#d1d4dc]'
                }`}
              >
                {cur === 'ALL' ? 'Todos' : cur}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHighImpactOnly((v) => !v)}
            className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors ${
              highImpactOnly
                ? 'bg-[#f23645]/15 border-[#f23645]/50 text-[#f87171]'
                : 'bg-[#131722] border-[#2a2e39] text-[#d1d4dc]'
            }`}
          >
            {highImpactOnly ? 'Alto Impacto' : 'Todos Impactos'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#2a2e39]/60">
        {grouped.map((group) => (
          <div key={group.label}>
            <div className="px-3 py-1.5 bg-[#131722] border-b border-[#2a2e39] text-[10px] font-bold uppercase tracking-wider text-[#787b86] flex items-center gap-1.5 sticky top-0">
              <CalendarDays className="w-3 h-3 text-[#2962ff]" />
              <span>{group.label}</span>
            </div>

            <div className="divide-y divide-[#2a2e39]/50">
              {group.items.map((ev) => (
                <div
                  key={ev.id}
                  className="px-3 py-2.5 hover:bg-[#2a2e39]/50 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[#787b86] tabular-nums">
                        {ev.timeBrt}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#131722] border border-[#2a2e39] font-bold text-[#d1d4dc]">
                        {ev.currency}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-0.5"
                      title={
                        ev.impact === 'high'
                          ? 'Impacto Alto'
                          : 'Impacto Médio'
                      }
                    >
                      <span
                        className={`w-1.5 h-2.5 rounded-sm ${
                          ev.impact === 'high' ? 'bg-[#f23645]' : 'bg-[#f59e0b]'
                        }`}
                      />
                      <span
                        className={`w-1.5 h-2.5 rounded-sm ${
                          ev.impact === 'high' ? 'bg-[#f23645]' : 'bg-[#f59e0b]'
                        }`}
                      />
                      <span
                        className={`w-1.5 h-2.5 rounded-sm ${
                          ev.impact === 'high'
                            ? 'bg-[#f23645]'
                            : 'bg-[#2a2e39]'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="text-xs font-medium text-[#d1d4dc] leading-snug">
                    {ev.title}
                  </div>

                  <div className="flex items-center gap-3 text-[10px] font-mono text-[#787b86] tabular-nums">
                    <span>
                      Projeção:{' '}
                      <strong className="text-[#d1d4dc]">{ev.forecast}</strong>
                    </span>
                    <span>
                      Anterior:{' '}
                      <strong className="text-[#d1d4dc]">{ev.previous}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="px-3 py-2 border-t border-[#2a2e39] text-[10px] text-[#787b86] bg-[#131722]/60">
        Horários exibidos em Brasília (UTC-3) · Calendário nativo sem marca
        d&apos;água.
      </div>
    </div>
  );
};
