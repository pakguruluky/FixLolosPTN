import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
  Cell,
} from 'recharts';
import { TrendingUp, BarChart3, ArrowRight } from 'lucide-react';
import { TOData } from '../../types';

interface UTBKProgressChartProps {
  toList: TOData[];
  stats?: {
    avgTert: number;
    avgTPS: number;
    avgLit: number;
    best: number;
    latest: number;
    trendLabel: string;
    validCount: number;
    avgSubtes: {
      pu: number;
      pbm: number;
      ppu: number;
      pk: number;
      lbi: number;
      lbe: number;
      pm: number;
    };
  };
  targetNAM?: number;
  onNavigateToTO?: () => void;
}

const SAMPLE_TO_PREVIEW: TOData[] = [
  { nis: 'DEMO', to_ke: 1, bulan: 'AGS', pu: 545, pbm: 530, ppu: 520, pk: 510, lbi: 560, lbe: 525, pm: 495, total: 3685, skor_tps: 526, skor_literasi: 527, skor_tertimbang: 526.4, timestamp: '' },
  { nis: 'DEMO', to_ke: 2, bulan: 'SEPT', pu: 580, pbm: 565, ppu: 555, pk: 540, lbi: 590, lbe: 555, pm: 530, total: 3915, skor_tps: 560, skor_literasi: 558, skor_tertimbang: 559.2, timestamp: '' },
  { nis: 'DEMO', to_ke: 3, bulan: 'OKT', pu: 615, pbm: 595, ppu: 590, pk: 575, lbi: 625, lbe: 585, pm: 565, total: 4150, skor_tps: 594, skor_literasi: 592, skor_tertimbang: 593.1, timestamp: '' },
  { nis: 'DEMO', to_ke: 4, bulan: 'NOV', pu: 645, pbm: 630, ppu: 615, pk: 610, lbi: 660, lbe: 615, pm: 605, total: 4380, skor_tps: 625, skor_literasi: 627, skor_tertimbang: 625.8, timestamp: '' },
  { nis: 'DEMO', to_ke: 5, bulan: 'DES', pu: 685, pbm: 665, ppu: 650, pk: 640, lbi: 695, lbe: 650, pm: 640, total: 4625, skor_tps: 660, skor_literasi: 662, skor_tertimbang: 660.8, timestamp: '' },
];

export const UTBKProgressChart: React.FC<UTBKProgressChartProps> = ({
  toList,
  stats,
  targetNAM = 685,
  onNavigateToTO,
}) => {
  const [chartMode, setChartMode] = useState<'trend' | 'subtes'>('trend');
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  const hasRealData = toList && toList.length > 0;
  const activeList = useMemo(() => {
    const source = hasRealData ? toList : showSamplePreview ? SAMPLE_TO_PREVIEW : [];
    return [...source].sort((a, b) => a.to_ke - b.to_ke);
  }, [hasRealData, showSamplePreview, toList]);

  const trendChartData = useMemo(() => {
    return activeList.map((t) => ({
      label: `TO ${t.to_ke} (${t.bulan})`,
      tertimbang: Number((t.skor_tertimbang || 0).toFixed(1)),
      tps: Number((t.skor_tps || 0).toFixed(1)),
      literasi: Number((t.skor_literasi || 0).toFixed(1)),
    }));
  }, [activeList]);

  const subtesChartData = useMemo(() => {
    if (hasRealData && stats?.avgSubtes) {
      const s = stats.avgSubtes;
      return [
        { code: 'PU', nama: 'Penalaran Umum', skor: Math.round(s.pu), group: 'TPS' },
        { code: 'PBM', nama: 'Pemahaman Bacaan & Menulis', skor: Math.round(s.pbm), group: 'TPS' },
        { code: 'PPU', nama: 'Pengetahuan & Pemahaman Umum', skor: Math.round(s.ppu), group: 'TPS' },
        { code: 'PK', nama: 'Pengetahuan Kuantitatif', skor: Math.round(s.pk), group: 'TPS' },
        { code: 'LIP', nama: 'Literasi Ilmu Pengetahuan', skor: Math.round(s.lbi), group: 'Literasi' },
        { code: 'LBE', nama: 'Literasi Bahasa Inggris', skor: Math.round(s.lbe), group: 'Literasi' },
        { code: 'PM', nama: 'Penalaran Matematika', skor: Math.round(s.pm), group: 'Literasi' },
      ];
    }
    if (showSamplePreview) {
      const last = SAMPLE_TO_PREVIEW[SAMPLE_TO_PREVIEW.length - 1];
      return [
        { code: 'PU', nama: 'Penalaran Umum', skor: last.pu, group: 'TPS' },
        { code: 'PBM', nama: 'Pemahaman Bacaan & Menulis', skor: last.pbm, group: 'TPS' },
        { code: 'PPU', nama: 'Pengetahuan & Pemahaman Umum', skor: last.ppu, group: 'TPS' },
        { code: 'PK', nama: 'Pengetahuan Kuantitatif', skor: last.pk, group: 'TPS' },
        { code: 'LIP', nama: 'Literasi Ilmu Pengetahuan', skor: last.lbi, group: 'Literasi' },
        { code: 'LBE', nama: 'Literasi Bahasa Inggris', skor: last.lbe, group: 'Literasi' },
        { code: 'PM', nama: 'Penalaran Matematika', skor: last.pm, group: 'Literasi' },
      ];
    }
    return [];
  }, [hasRealData, showSamplePreview, stats]);

  const deltaProgress = useMemo(() => {
    if (trendChartData.length < 2) return null;
    const first = trendChartData[0].tertimbang;
    const last = trendChartData[trendChartData.length - 1].tertimbang;
    return Number((last - first).toFixed(1));
  }, [trendChartData]);

  return (
    <section className="neo-card p-5 sm:p-6 bg-white dark:bg-[#160E2E] space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b-2 border-[#0f172a]/15 dark:border-purple-900/60 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-purple-700 dark:text-purple-300">
            <span>Grafik Progres UTBK-SNBT</span>
            <span aria-hidden="true">·</span>
            <span>Skala IRT 200–1000</span>
            {!hasRealData && showSamplePreview && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-300">Simulasi Contoh</span>
              </>
            )}
          </div>
          <h3 className="text-lg sm:text-xl font-black text-[#0f172a] dark:text-white mt-0.5 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>Perkembangan Skor Try Out UTBK</span>
          </h3>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-purple-100 dark:bg-[#1E1540] rounded-xl border-2 border-[#0f172a]">
            <button
              type="button"
              onClick={() => setChartMode('trend')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
                chartMode === 'trend'
                  ? 'bg-purple-600 text-white shadow-[1px_1px_0px_#0f172a]'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#0f172a]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Tren Progres TO</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('subtes')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
                chartMode === 'subtes'
                  ? 'bg-rose-600 text-white shadow-[1px_1px_0px_#0f172a]'
                  : 'text-slate-700 dark:text-purple-200 hover:text-[#0f172a]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Profil 7 Subtes</span>
            </button>
          </div>

          {onNavigateToTO && (
            <button
              type="button"
              onClick={onNavigateToTO}
              className="neo-btn-sm px-3.5 py-2 bg-amber-300 hover:bg-amber-400 text-[#0f172a] text-xs font-black flex items-center gap-1.5"
            >
              <span>Input Skor TO</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      {hasRealData && stats ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-[#1E1540] border-2 border-[#0f172a]">
            <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300">Skor Terbaru</div>
            <div className="text-xl font-black font-mono tabular-nums text-[#0f172a] dark:text-white mt-0.5">
              {stats.latest}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-[#1E1540] border-2 border-[#0f172a]">
            <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300">Skor Tertinggi</div>
            <div className="text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {stats.best}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-[#1E1540] border-2 border-[#0f172a]">
            <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300">Rata-rata Tertimbang</div>
            <div className="text-xl font-black font-mono tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
              {stats.avgTert}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-cyan-50 dark:bg-[#1E1540] border-2 border-[#0f172a]">
            <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300">Delta Progres</div>
            <div className="text-xl font-black font-mono tabular-nums text-[#0f172a] dark:text-cyan-300 mt-0.5">
              {deltaProgress !== null ? `${deltaProgress >= 0 ? '+' : ''}${deltaProgress}` : stats.trendLabel}
            </div>
          </div>
        </div>
      ) : !showSamplePreview ? (
        <div className="p-6 rounded-2xl bg-purple-50/70 dark:bg-[#1E1540]/70 border-2 border-dashed border-[#0f172a]/40 text-center space-y-3">
          <p className="text-sm font-black text-[#0f172a] dark:text-white">
            Belum ada skor Try Out UTBK yang tersimpan
          </p>
          <p className="text-xs font-medium text-slate-600 dark:text-purple-200 max-w-lg mx-auto">
            Tambahkan hasil Try Out 1–9 (TPS dan Literasi Ilmu Pengetahuan, Literasi Bahasa Inggris, serta Penalaran Matematika) untuk memantau kurva peningkatan skor Anda terhadap target NAM.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {onNavigateToTO && (
              <button
                type="button"
                onClick={onNavigateToTO}
                className="neo-btn px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-black"
              >
                Isi Skor Try Out Pertama
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSamplePreview(true)}
              className="neo-btn-sm px-4 py-2 bg-white dark:bg-[#160E2E] text-[#0f172a] dark:text-purple-200 text-xs font-black"
            >
              Lihat Contoh Grafik
            </button>
          </div>
        </div>
      ) : null}

      {/* Recharts Container */}
      {(hasRealData || showSamplePreview) && (
        <div className="space-y-3">
          {!hasRealData && showSamplePreview && (
            <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/50 border-2 border-[#0f172a] text-xs font-bold text-[#0f172a] dark:text-amber-200">
              <span>Menampilkan simulasi contoh progres TO 1–5. Input data TO asli untuk melihat grafik pribadi Anda.</span>
              <button
                type="button"
                onClick={() => setShowSamplePreview(false)}
                className="underline font-black ml-3 shrink-0"
              >
                Tutup Contoh
              </button>
            </div>
          )}

          <div className="w-full h-[290px] sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'trend' ? (
                <AreaChart data={trendChartData} margin={{ top: 12, right: 16, left: -8, bottom: 4 }}>
                  <defs>
                    <linearGradient id="gradTertimbang" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                    axisLine={{ stroke: '#94a3b8' }}
                  />
                  <YAxis
                    domain={[200, 1000]}
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                    axisLine={{ stroke: '#94a3b8' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '2px solid #f59e0b',
                      borderRadius: '12px',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                    labelStyle={{ color: '#fcd34d', fontWeight: 900, marginBottom: '4px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700, paddingTop: '8px' }} />
                  <ReferenceLine
                    y={targetNAM}
                    stroke="#10b981"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    label={{
                      value: `Target NAM (${targetNAM})`,
                      position: 'insideTopRight',
                      fill: '#059669',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tertimbang"
                    name="Skor Tertimbang (60:40)"
                    stroke="#7C3AED"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#gradTertimbang)"
                    activeDot={{ r: 6, stroke: '#0f172a', strokeWidth: 2, fill: '#fcd34d' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tps"
                    name="TPS (60%)"
                    stroke="#0284c7"
                    strokeWidth={2}
                    fillOpacity={0}
                    strokeDasharray="4 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="literasi"
                    name="Literasi & PM (40%)"
                    stroke="#e11d48"
                    strokeWidth={2}
                    fillOpacity={0}
                    strokeDasharray="4 4"
                  />
                </AreaChart>
              ) : (
                <BarChart data={subtesChartData} margin={{ top: 12, right: 16, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }}
                    axisLine={{ stroke: '#94a3b8' }}
                  />
                  <YAxis
                    domain={[0, 1000]}
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                    axisLine={{ stroke: '#94a3b8' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '2px solid #f59e0b',
                      borderRadius: '12px',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                    formatter={(value: any, _name: any, props: any) => [
                      `${value} poin (${props?.payload?.group || ''})`,
                      props?.payload?.nama || 'Subtes',
                    ]}
                  />
                  <ReferenceLine y={targetNAM} stroke="#10b981" strokeDasharray="6 4" strokeWidth={2} />
                  <Bar dataKey="skor" name="Rata-rata Skor Subtes" radius={[8, 8, 0, 0]} maxBarSize={52}>
                    {subtesChartData.map((entry, idx) => (
                      <Cell
                        key={`cell-${idx}`}
                        fill={entry.group === 'TPS' ? '#7C3AED' : '#E11D48'}
                        stroke="#0f172a"
                        strokeWidth={1.5}
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-purple-300 pt-1">
            <span>TPS (60%): PU, PBM, PPU, PK</span>
            <span>Literasi &amp; PM (40%): LIP (Literasi Ilmu Pengetahuan), LBE, PM</span>
          </div>
        </div>
      )}
    </section>
  );
};
