import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  MapPin,
  Search,
  Award,
  Users,
  GraduationCap,
  Layers,
  RotateCcw,
  Compass,
} from 'lucide-react';
import { PTN_PETA_DATA } from '../../data/mockPTN';
import { AkreditasiPTN, PTNPetaItem, WilayahPTN } from '../../types';

interface PetaDayaTampungPTNProps {
  defaultProvinsi?: string;
}

type JalurFilter = 'TOTAL' | 'SNBP' | 'SNBT';

const WILAYAH_LIST: Array<'SEMUA' | WilayahPTN> = [
  'SEMUA',
  'Sumatera',
  'Jawa & Bali',
  'Kalimantan',
  'Sulawesi',
  'Nusa Tenggara, Maluku & Papua',
];

const AKREDITASI_LIST: Array<'SEMUA' | AkreditasiPTN> = [
  'SEMUA',
  'Unggul',
  'Baik Sekali',
  'Baik',
];

const getAkreditasiColor = (akreditasi: AkreditasiPTN) => {
  if (akreditasi === 'Unggul') return '#10b981';
  if (akreditasi === 'Baik Sekali') return '#f59e0b';
  return '#0ea5e9';
};

const getAkreditasiBadgeClass = (akreditasi: AkreditasiPTN) => {
  if (akreditasi === 'Unggul') {
    return 'bg-emerald-200 text-emerald-950 border-emerald-700';
  }
  if (akreditasi === 'Baik Sekali') {
    return 'bg-amber-200 text-amber-950 border-amber-700';
  }
  return 'bg-sky-200 text-sky-950 border-sky-700';
};

interface ProvinceCluster {
  provinsi: string;
  wilayah: WilayahPTN;
  mapX: number;
  mapY: number;
  ptnList: PTNPetaItem[];
  totalSNBP: number;
  totalSNBT: number;
  totalDayaTampung: number;
  totalPeminat: number;
  dominantAkreditasi: AkreditasiPTN;
}

export const PetaDayaTampungPTN: React.FC<PetaDayaTampungPTNProps> = ({
  defaultProvinsi,
}) => {
  const [selectedWilayah, setSelectedWilayah] = useState<'SEMUA' | WilayahPTN>('SEMUA');
  const [selectedAkreditasi, setSelectedAkreditasi] = useState<'SEMUA' | AkreditasiPTN>('SEMUA');
  const [selectedJalur, setSelectedJalur] = useState<JalurFilter>('TOTAL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvinsi, setSelectedProvinsi] = useState<string | null>(null);
  const [hoveredProvinsi, setHoveredProvinsi] = useState<string | null>(null);

  // Cocokkan provinsi asal siswa jika tersedia di dataset
  const matchedHomeProvinsi = useMemo(() => {
    if (!defaultProvinsi) return null;
    const norm = defaultProvinsi.trim().toLowerCase();
    const found = PTN_PETA_DATA.find(
      (p) => p.provinsi.toLowerCase() === norm || p.provinsi.toLowerCase().includes(norm)
    );
    return found ? found.provinsi : null;
  }, [defaultProvinsi]);

  const filteredPTNs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PTN_PETA_DATA.filter((item) => {
      if (selectedWilayah !== 'SEMUA' && item.wilayah !== selectedWilayah) return false;
      if (selectedAkreditasi !== 'SEMUA' && item.akreditasi !== selectedAkreditasi) return false;
      if (q) {
        const hay = [
          item.nama,
          item.singkatan,
          item.provinsi,
          item.wilayah,
          ...item.unggulan,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedWilayah, selectedAkreditasi, searchQuery]);

  // Kelompokkan PTN per provinsi untuk node peta interaktif
  const provinceClusters = useMemo<ProvinceCluster[]>(() => {
    const map = new Map<string, ProvinceCluster>();
    filteredPTNs.forEach((ptn) => {
      const existing = map.get(ptn.provinsi);
      if (!existing) {
        map.set(ptn.provinsi, {
          provinsi: ptn.provinsi,
          wilayah: ptn.wilayah,
          mapX: ptn.mapX,
          mapY: ptn.mapY,
          ptnList: [ptn],
          totalSNBP: ptn.dayaTampungSNBP,
          totalSNBT: ptn.dayaTampungSNBT,
          totalDayaTampung: ptn.dayaTampungSNBP + ptn.dayaTampungSNBT,
          totalPeminat: ptn.peminatTotal,
          dominantAkreditasi: ptn.akreditasi,
        });
      } else {
        existing.ptnList.push(ptn);
        existing.totalSNBP += ptn.dayaTampungSNBP;
        existing.totalSNBT += ptn.dayaTampungSNBT;
        existing.totalDayaTampung += ptn.dayaTampungSNBP + ptn.dayaTampungSNBT;
        existing.totalPeminat += ptn.peminatTotal;
      }
    });

    const rank: Record<AkreditasiPTN, number> = {
      Unggul: 3,
      'Baik Sekali': 2,
      Baik: 1,
    };

    const list = Array.from(map.values()).map((cluster) => {
      const counts: Record<AkreditasiPTN, number> = {
        Unggul: 0,
        'Baik Sekali': 0,
        Baik: 0,
      };
      cluster.ptnList.forEach((p) => {
        counts[p.akreditasi] += 1;
      });
      const dominant = (Object.keys(counts) as AkreditasiPTN[]).sort(
        (a, b) => counts[b] - counts[a] || rank[b] - rank[a]
      )[0];
      return { ...cluster, dominantAkreditasi: dominant };
    });

    return list.sort((a, b) => b.totalDayaTampung - a.totalDayaTampung);
  }, [filteredPTNs]);

  // Pastikan selectedProvinsi tetap valid saat filter berubah
  const activeProvinsi = useMemo(() => {
    if (!selectedProvinsi) return null;
    const stillExists = provinceClusters.some((c) => c.provinsi === selectedProvinsi);
    return stillExists ? selectedProvinsi : null;
  }, [selectedProvinsi, provinceClusters]);

  const activeCluster = useMemo(() => {
    const key = hoveredProvinsi || activeProvinsi;
    if (!key) return null;
    return provinceClusters.find((c) => c.provinsi === key) || null;
  }, [hoveredProvinsi, activeProvinsi, provinceClusters]);

  const displayedPTNs = useMemo(() => {
    const base = activeProvinsi
      ? filteredPTNs.filter((p) => p.provinsi === activeProvinsi)
      : filteredPTNs;

    return [...base].sort((a, b) => {
      const valA =
        selectedJalur === 'SNBP'
          ? a.dayaTampungSNBP
          : selectedJalur === 'SNBT'
          ? a.dayaTampungSNBT
          : a.dayaTampungSNBP + a.dayaTampungSNBT;
      const valB =
        selectedJalur === 'SNBP'
          ? b.dayaTampungSNBP
          : selectedJalur === 'SNBT'
          ? b.dayaTampungSNBT
          : b.dayaTampungSNBP + b.dayaTampungSNBT;
      return valB - valA;
    });
  }, [activeProvinsi, filteredPTNs, selectedJalur]);

  const summaryStats = useMemo(() => {
    const ptnCount = displayedPTNs.length;
    const provCount = new Set(displayedPTNs.map((p) => p.provinsi)).size;
    const totalSNBP = displayedPTNs.reduce((acc, p) => acc + p.dayaTampungSNBP, 0);
    const totalSNBT = displayedPTNs.reduce((acc, p) => acc + p.dayaTampungSNBT, 0);
    const totalKursi = totalSNBP + totalSNBT;
    const totalPeminat = displayedPTNs.reduce((acc, p) => acc + p.peminatTotal, 0);
    const unggulCount = displayedPTNs.filter((p) => p.akreditasi === 'Unggul').length;
    const rasio = totalPeminat > 0 ? ((totalKursi / totalPeminat) * 100).toFixed(1) : '0.0';

    return { ptnCount, provCount, totalSNBP, totalSNBT, totalKursi, totalPeminat, unggulCount, rasio };
  }, [displayedPTNs]);

  // Data grafik Recharts: PTN dalam provinsi terpilih atau Top 10 Provinsi
  const chartData = useMemo(() => {
    if (activeProvinsi) {
      return displayedPTNs.map((p) => ({
        label: p.singkatan,
        nama: p.nama,
        snbp: p.dayaTampungSNBP,
        snbt: p.dayaTampungSNBT,
        akreditasi: p.akreditasi,
      }));
    }
    return provinceClusters.slice(0, 10).map((c) => ({
      label: c.provinsi
        .replace('Nusa Tenggara ', 'NT')
        .replace('Kalimantan ', 'Kal')
        .replace('Sulawesi ', 'Sul')
        .replace('Sumatera ', 'Sum')
        .replace('DI ', '')
        .replace('DKI ', ''),
      nama: `${c.provinsi} (${c.ptnList.length} PTN)`,
      snbp: c.totalSNBP,
      snbt: c.totalSNBT,
      akreditasi: c.dominantAkreditasi,
    }));
  }, [activeProvinsi, displayedPTNs, provinceClusters]);

  const getMetricValue = (cluster: ProvinceCluster) => {
    if (selectedJalur === 'SNBP') return cluster.totalSNBP;
    if (selectedJalur === 'SNBT') return cluster.totalSNBT;
    return cluster.totalDayaTampung;
  };

  const maxMetricValue = useMemo(() => {
    if (provinceClusters.length === 0) return 1;
    return Math.max(...provinceClusters.map(getMetricValue), 1);
  }, [provinceClusters, selectedJalur]);

  const handleResetFilters = () => {
    setSelectedWilayah('SEMUA');
    setSelectedAkreditasi('SEMUA');
    setSelectedJalur('TOTAL');
    setSearchQuery('');
    setSelectedProvinsi(null);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header Banner */}
      <div className="neo-card p-6 bg-gradient-to-r from-indigo-700 via-purple-700 to-fuchsia-700 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 neo-badge px-3 py-1 bg-amber-300 text-[#0f172a] text-xs font-black">
              <MapPin className="w-3.5 h-3.5" />
              <span>PETA INTERAKTIF NUSANTARA 2027</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Peta Daya Tampung PTN Indonesia
            </h1>
            <p className="text-xs sm:text-sm text-purple-100 font-medium max-w-2xl">
              Eksplorasi sebaran daya tampung jalur SNBP dan SNBT di seluruh provinsi Indonesia berdasarkan wilayah dan peringkat akreditasi BAN-PT universitas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {matchedHomeProvinsi && (
              <button
                type="button"
                onClick={() => {
                  setSelectedWilayah('SEMUA');
                  setSelectedProvinsi(matchedHomeProvinsi);
                }}
                className="neo-btn px-3.5 py-2 bg-cyan-300 hover:bg-cyan-400 text-[#0f172a] text-xs font-black flex items-center gap-1.5"
              >
                <Compass className="w-4 h-4" />
                <span>Provinsi Asal: {matchedHomeProvinsi}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="neo-btn px-3.5 py-2 bg-white hover:bg-purple-50 text-[#0f172a] text-xs font-black flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="neo-card p-4 sm:p-5 bg-white dark:bg-[#160E2E] space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Search PTN / Provinsi */}
          <div className="lg:col-span-4 space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-purple-200">
              Cari Kampus, Provinsi, atau Prodi
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Contoh: UI, Jawa Barat, Kedokteran..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border-2 border-[#0f172a] bg-purple-50/50 dark:bg-[#1E1540] text-xs font-bold text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          </div>

          {/* Filter Akreditasi */}
          <div className="lg:col-span-5 space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-purple-200">
              Akreditasi Universitas (BAN-PT)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {AKREDITASI_LIST.map((akr) => {
                const active = selectedAkreditasi === akr;
                return (
                  <button
                    key={akr}
                    type="button"
                    onClick={() => setSelectedAkreditasi(akr)}
                    className={`px-3 py-2 rounded-xl border-2 border-[#0f172a] text-xs font-black transition-all flex items-center gap-1.5 ${
                      active
                        ? 'bg-purple-600 text-white shadow-[2px_2px_0px_#0f172a] -translate-y-0.5'
                        : 'bg-white dark:bg-[#1E1540] text-[#0f172a] dark:text-purple-200 hover:bg-purple-50'
                    }`}
                  >
                    {akr !== 'SEMUA' && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#0f172a]"
                        style={{ backgroundColor: getAkreditasiColor(akr) }}
                      />
                    )}
                    <span>{akr === 'SEMUA' ? 'Semua Akreditasi' : akr}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Jalur Peta */}
          <div className="lg:col-span-3 space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-purple-200">
              Fokus Jalur Kuota
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border-2 border-[#0f172a] bg-purple-100 dark:bg-[#1E1540]">
              {(['TOTAL', 'SNBP', 'SNBT'] as JalurFilter[]).map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setSelectedJalur(j)}
                  className={`py-1.5 rounded-lg text-[11px] font-black transition-colors ${
                    selectedJalur === j
                      ? 'bg-[#0f172a] text-amber-300'
                      : 'text-[#0f172a] dark:text-purple-200 hover:bg-white/60'
                  }`}
                >
                  {j}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Wilayah Filter Pills */}
        <div className="pt-2 border-t-2 border-[#0f172a]/10 dark:border-purple-900/50 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-black text-slate-600 dark:text-purple-300 mr-1">
            Wilayah:
          </span>
          {WILAYAH_LIST.map((w) => {
            const active = selectedWilayah === w;
            return (
              <button
                key={w}
                type="button"
                onClick={() => {
                  setSelectedWilayah(w);
                  setSelectedProvinsi(null);
                }}
                className={`px-3 py-1 rounded-xl border-2 border-[#0f172a] text-xs font-black transition-all ${
                  active
                    ? 'bg-amber-300 text-[#0f172a] shadow-[2px_2px_0px_#0f172a]'
                    : 'bg-purple-50 dark:bg-[#1E1540] text-slate-700 dark:text-purple-200 hover:bg-purple-100'
                }`}
              >
                {w === 'SEMUA' ? 'Seluruh Indonesia' : w}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="neo-card-sm p-4 bg-white dark:bg-[#160E2E]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-purple-300">
            <span>Cakupan Wilayah</span>
            <MapPin className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-[#0f172a] dark:text-white mt-1">
            {summaryStats.ptnCount} PTN
          </div>
          <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300 mt-0.5">
            {summaryStats.provCount} Provinsi · {summaryStats.unggulCount} Terakreditasi Unggul
          </div>
        </div>

        <div className="neo-card-sm p-4 bg-purple-50 dark:bg-[#160E2E]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-purple-300">
            <span>Daya Tampung SNBP</span>
            <Award className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-purple-700 dark:text-purple-300 mt-1">
            {summaryStats.totalSNBP.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300 mt-0.5">
            Kursi jalur prestasi &amp; rapor
          </div>
        </div>

        <div className="neo-card-sm p-4 bg-rose-50 dark:bg-[#160E2E]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-purple-300">
            <span>Daya Tampung SNBT</span>
            <GraduationCap className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {summaryStats.totalSNBT.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] font-bold text-slate-600 dark:text-purple-300 mt-0.5">
            Kursi jalur UTBK berbasis IRT
          </div>
        </div>

        <div className="neo-card-sm p-4 bg-emerald-50 dark:bg-[#160E2E]">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-purple-300">
            <span>Total Kursi &amp; Keketatan</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {summaryStats.totalKursi.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] font-bold text-slate-700 dark:text-purple-300 mt-0.5">
            Rasio lolos rata-rata {summaryStats.rasio}% ({summaryStats.totalPeminat.toLocaleString('id-ID')} peminat)
          </div>
        </div>
      </div>

      {/* Peta Nusantara Interaktif + Sidebar Provinsi */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Map Box */}
        <div className="xl:col-span-8 neo-card p-5 bg-white dark:bg-[#160E2E] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#0f172a] dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-purple-600" />
                <span>Peta Sebaran Provinsi &amp; Akreditasi PTN</span>
              </h2>
              <p className="text-xs font-medium text-slate-600 dark:text-purple-300">
                Klik titik provinsi pada peta untuk menyaring daftar kampus dan kapasitas SNBP/SNBT per wilayah.
              </p>
            </div>

            {activeProvinsi && (
              <button
                type="button"
                onClick={() => setSelectedProvinsi(null)}
                className="neo-btn-sm px-3 py-1.5 bg-amber-300 text-[#0f172a] text-xs font-black"
              >
                Tampilkan Semua Provinsi ({provinceClusters.length})
              </button>
            )}
          </div>

          {/* Interactive SVG Indonesia Archipelago Map */}
          <div className="relative rounded-2xl border-3 border-[#0f172a] bg-gradient-to-b from-sky-100 via-cyan-50 to-indigo-100 dark:from-[#0b132b] dark:via-[#141e3c] dark:to-[#160e2e] overflow-hidden">
            <svg
              viewBox="0 0 1000 420"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Peta Interaktif Daya Tampung PTN Indonesia per Provinsi"
            >
              <defs>
                <pattern id="seaGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="rgba(15, 23, 42, 0.08)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect width="1000" height="420" fill="url(#seaGrid)" />

              {/* Stylized Island Silhouettes of Indonesia */}
              <g
                fill="#e2e8f0"
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinejoin="round"
                className="dark:fill-slate-700"
              >
                {/* Sumatera */}
                <path d="M 62 56 L 96 62 L 138 106 L 176 146 L 204 196 L 230 248 L 222 272 L 194 260 L 154 226 L 118 178 L 88 124 L 62 84 Z" />
                {/* Jawa */}
                <path d="M 234 286 L 284 282 L 348 288 L 414 296 L 428 314 L 382 322 L 314 316 L 246 306 Z" />
                {/* Bali */}
                <path d="M 434 314 L 460 314 L 458 330 L 434 328 Z" />
                {/* NTB & NTT */}
                <path d="M 470 318 L 516 318 L 520 334 L 472 332 Z" />
                <path d="M 532 326 L 604 330 L 598 352 L 548 346 L 530 336 Z" />
                {/* Kalimantan */}
                <path d="M 314 148 L 368 134 L 424 114 L 454 142 L 456 184 L 436 226 L 388 230 L 336 218 L 302 184 Z" />
                {/* Sulawesi */}
                <path d="M 504 128 L 542 118 L 594 106 L 592 128 L 552 138 L 546 168 L 584 206 L 568 242 L 546 218 L 534 244 L 514 246 L 516 196 L 502 168 Z" />
                {/* Maluku */}
                <path d="M 642 146 L 664 142 L 672 172 L 650 184 Z" />
                <path d="M 656 202 L 698 198 L 704 220 L 664 224 Z" />
                {/* Papua */}
                <path d="M 732 162 L 778 158 L 802 180 L 858 176 L 916 192 L 926 244 L 872 252 L 826 238 L 774 218 L 748 194 Z" />
              </g>

              {/* Province Interactive Capacity Nodes */}
              {provinceClusters.map((cluster) => {
                const val = getMetricValue(cluster);
                const radius = 8 + Math.sqrt(val / maxMetricValue) * 14;
                const isSelected = activeProvinsi === cluster.provinsi;
                const isHovered = hoveredProvinsi === cluster.provinsi;
                const fill = getAkreditasiColor(cluster.dominantAkreditasi);

                return (
                  <g
                    key={cluster.provinsi}
                    transform={`translate(${cluster.mapX}, ${cluster.mapY})`}
                    onClick={() =>
                      setSelectedProvinsi((prev) =>
                        prev === cluster.provinsi ? null : cluster.provinsi
                      )
                    }
                    onMouseEnter={() => setHoveredProvinsi(cluster.provinsi)}
                    onMouseLeave={() => setHoveredProvinsi(null)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        r={radius + 6}
                        fill="none"
                        stroke="#7c3aed"
                        strokeWidth="3"
                        strokeDasharray="4 2"
                      />
                    )}
                    <circle
                      r={isHovered || isSelected ? radius + 2 : radius}
                      fill={fill}
                      fillOpacity={0.92}
                      stroke="#0f172a"
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      textAnchor="middle"
                      dy="0.35em"
                      fill="#0f172a"
                      fontSize="10"
                      fontWeight="900"
                      pointerEvents="none"
                    >
                      {cluster.ptnList.length}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Hover/Selected Floating Callout */}
            {activeCluster && (
              <div className="m-3 sm:absolute sm:bottom-3 sm:left-3 sm:m-0 max-w-sm neo-card-sm p-3 bg-white/95 dark:bg-[#160E2E]/95 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-black uppercase text-purple-700 dark:text-purple-300">
                      {activeCluster.wilayah}
                    </div>
                    <div className="font-black text-sm text-[#0f172a] dark:text-white">
                      {activeCluster.provinsi}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${getAkreditasiBadgeClass(
                      activeCluster.dominantAkreditasi
                    )}`}
                  >
                    Dominan {activeCluster.dominantAkreditasi}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-200 dark:border-purple-900 text-center">
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 dark:text-purple-300">PTN</div>
                    <div className="text-xs font-black font-mono text-[#0f172a] dark:text-white">
                      {activeCluster.ptnList.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 dark:text-purple-300">SNBP</div>
                    <div className="text-xs font-black font-mono text-purple-700 dark:text-purple-300">
                      {activeCluster.totalSNBP.toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-500 dark:text-purple-300">SNBT</div>
                    <div className="text-xs font-black font-mono text-rose-600 dark:text-rose-400">
                      {activeCluster.totalSNBT.toLocaleString('id-ID')}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-slate-700 dark:text-purple-200">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#10b981] border border-[#0f172a]" />
                <span>Unggul</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#f59e0b] border border-[#0f172a]" />
                <span>Baik Sekali</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#0ea5e9] border border-[#0f172a]" />
                <span>Baik</span>
              </span>
            </div>
            <span className="text-[11px] font-bold text-slate-600 dark:text-purple-300">
              Ukuran lingkaran = total daya tampung · Angka = jumlah PTN
            </span>
          </div>
        </div>

        {/* Province Quick Selector Panel */}
        <div className="xl:col-span-4 neo-card p-5 bg-purple-50/70 dark:bg-[#160E2E] flex flex-col">
          <div className="flex items-center justify-between border-b-2 border-[#0f172a] pb-3 mb-3">
            <div>
              <h3 className="font-black text-sm text-[#0f172a] dark:text-white">
                Daftar Provinsi ({provinceClusters.length})
              </h3>
              <p className="text-[11px] font-bold text-slate-600 dark:text-purple-300">
                Urut berdasar total daya tampung
              </p>
            </div>
            {activeProvinsi && (
              <button
                type="button"
                onClick={() => setSelectedProvinsi(null)}
                className="text-[11px] font-black text-purple-700 dark:text-amber-300 underline"
              >
                Semua
              </button>
            )}
          </div>

          <div className="space-y-2 overflow-y-auto max-h-[380px] pr-1">
            {provinceClusters.length === 0 ? (
              <div className="p-4 text-center text-xs font-bold text-slate-600 dark:text-purple-300">
                Tidak ada PTN yang cocok dengan kombinasi filter ini.
              </div>
            ) : (
              provinceClusters.map((c) => {
                const selected = activeProvinsi === c.provinsi;
                return (
                  <button
                    key={c.provinsi}
                    type="button"
                    onClick={() =>
                      setSelectedProvinsi((prev) =>
                        prev === c.provinsi ? null : c.provinsi
                      )
                    }
                    className={`w-full text-left p-3 rounded-xl border-2 border-[#0f172a] transition-all flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-amber-300 text-[#0f172a] shadow-[2px_2px_0px_#0f172a]'
                        : 'bg-white dark:bg-[#1E1540] text-[#0f172a] dark:text-white hover:bg-purple-100/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-black text-xs truncate">{c.provinsi}</div>
                      <div
                        className={`text-[10px] font-bold ${
                          selected ? 'text-[#0f172a]' : 'text-slate-600 dark:text-purple-300'
                        }`}
                      >
                        {c.ptnList.length} PTN · Dominan {c.dominantAkreditasi}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-black text-xs tabular-nums">
                        {getMetricValue(c).toLocaleString('id-ID')}
                      </div>
                      <div
                        className={`text-[10px] font-bold ${
                          selected ? 'text-[#0f172a]' : 'text-slate-500 dark:text-purple-300'
                        }`}
                      >
                        kursi {selectedJalur.toLowerCase()}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Recharts Comparison Chart */}
      {chartData.length > 0 && (
        <div className="neo-card p-5 sm:p-6 bg-white dark:bg-[#160E2E] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-[#0f172a]/15 pb-3">
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#0f172a] dark:text-white">
                {activeProvinsi
                  ? `Perbandingan Daya Tampung PTN di ${activeProvinsi}`
                  : 'Top 10 Provinsi dengan Daya Tampung PTN Terbesar'}
              </h3>
              <p className="text-xs font-medium text-slate-600 dark:text-purple-300">
                Komparasi alokasi kursi jalur SNBP dan SNBT sesuai filter wilayah &amp; akreditasi aktif.
              </p>
            </div>
          </div>

          <div className="w-full h-[280px] sm:h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.28)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }}
                  axisLine={{ stroke: '#94a3b8' }}
                />
                <YAxis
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
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.nama || _label}
                />
                <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700, paddingTop: '8px' }} />
                <Bar dataKey="snbp" name="Daya Tampung SNBP" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                <Bar dataKey="snbt" name="Daya Tampung SNBT" fill="#E11D48" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Detail Cards PTN */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-black text-[#0f172a] dark:text-white">
            {activeProvinsi
              ? `Daftar PTN di ${activeProvinsi} (${displayedPTNs.length})`
              : `Direktori Daya Tampung PTN (${displayedPTNs.length} Kampus)`}
          </h3>
          <span className="text-xs font-bold text-slate-600 dark:text-purple-300">
            Menampilkan jalur {selectedJalur} · Diurutkan dari kuota terbanyak
          </span>
        </div>

        {displayedPTNs.length === 0 ? (
          <div className="neo-card p-8 bg-white dark:bg-[#160E2E] text-center space-y-3">
            <p className="font-black text-sm text-[#0f172a] dark:text-white">
              Tidak ada universitas yang memenuhi filter saat ini
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="neo-btn px-4 py-2 bg-purple-600 text-white text-xs font-black"
            >
              Reset Semua Filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {displayedPTNs.map((ptn) => {
              const totalKursi = ptn.dayaTampungSNBP + ptn.dayaTampungSNBT;
              const selectivity = ((totalKursi / Math.max(ptn.peminatTotal, 1)) * 100).toFixed(1);
              return (
                <div
                  key={`${ptn.singkatan}-${ptn.provinsi}`}
                  className="neo-card-sm p-4 bg-white dark:bg-[#160E2E] flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300">
                          {ptn.provinsi} · {ptn.tier}
                        </div>
                        <h4 className="font-black text-sm text-[#0f172a] dark:text-white leading-snug mt-0.5">
                          {ptn.nama} ({ptn.singkatan})
                        </h4>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${getAkreditasiBadgeClass(
                          ptn.akreditasi
                        )}`}
                      >
                        {ptn.akreditasi}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-purple-200 leading-relaxed">
                      {ptn.deskripsi}
                    </p>

                    {/* Capacity Metrics Grid */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="p-2 rounded-xl bg-purple-50 dark:bg-[#1E1540] border border-[#0f172a]/20 text-center">
                        <div className="text-[10px] font-bold text-slate-600 dark:text-purple-300">SNBP</div>
                        <div className="text-xs font-black font-mono tabular-nums text-purple-700 dark:text-purple-300">
                          {ptn.dayaTampungSNBP.toLocaleString('id-ID')}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 dark:bg-[#1E1540] border border-[#0f172a]/20 text-center">
                        <div className="text-[10px] font-bold text-slate-600 dark:text-purple-300">SNBT</div>
                        <div className="text-xs font-black font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {ptn.dayaTampungSNBT.toLocaleString('id-ID')}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-50 dark:bg-[#1E1540] border border-[#0f172a]/20 text-center">
                        <div className="text-[10px] font-bold text-slate-600 dark:text-purple-300">Peluang</div>
                        <div className="text-xs font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {selectivity}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Metadata & Unggulan */}
                  <div className="pt-2.5 border-t border-slate-200 dark:border-purple-900/60 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-purple-300">
                      <span>{ptn.jumlahProdi} Program Studi</span>
                      <span>Peminat: {ptn.peminatTotal.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="text-[11px] font-bold text-[#0f172a] dark:text-purple-100">
                      <span className="text-slate-500 dark:text-purple-300">Unggulan: </span>
                      {ptn.unggulan.join(' · ')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
