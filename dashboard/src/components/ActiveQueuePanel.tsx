import { motion } from 'motion/react';
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AntreanItem, SesiPelayanan } from '../types/queue';

interface ActiveQueuePanelProps {
  sesi: SesiPelayanan | null;
  activeTicket: AntreanItem | null;
  nextWaitingTicket: AntreanItem | null;
  waitingCount: number;
  completedCount: number;
  isLoading: boolean;
  isCalling: boolean;
  isBusy: boolean;
  soundEnabled: boolean;
  lastUpdatedAt: string | null;
  onToggleSound: () => void;
  onCallNext: () => void;
  onRepeatCall: () => void;
  onStartService: () => void;
  onCompleteService: () => void;
}

function formatSessionHours(sesi: SesiPelayanan | null): string {
  if (!sesi) return 'Belum ada sesi dipilih';
  const start = sesi.jam_mulai.slice(0, 5);
  const end = sesi.jam_selesai.slice(0, 5);
  return `Sesi #${sesi.id_sesi} · ${sesi.tanggal} (${start}–${end})`;
}

export function ActiveQueuePanel({
  sesi,
  activeTicket,
  nextWaitingTicket,
  waitingCount,
  completedCount,
  isLoading,
  isCalling,
  isBusy,
  soundEnabled,
  lastUpdatedAt,
  onToggleSound,
  onCallNext,
  onRepeatCall,
  onStartService,
  onCompleteService,
}: ActiveQueuePanelProps) {
  const currentCode = activeTicket?.kode_antrean || '---';
  const hasActiveCall = Boolean(activeTicket);
  const upcomingCode = nextWaitingTicket?.kode_antrean || '---';
  const upcomingPatient =
    nextWaitingTicket?.nama_pasien || 'Belum ada antrean menunggu';

  return (
    <section
      aria-labelledby="active-queue-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 lg:p-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <span
            id="active-queue-heading"
            className="font-semibold text-slate-900"
          >
            Sedang Dipanggil
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>{formatSessionHours(sesi)}</span>
          {activeTicket && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                activeTicket.status_antrean === 'Dilayani'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-teal-50 text-teal-700 border border-teal-200'
              }`}
            >
              {activeTicket.status_antrean}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums">
          <span>
            {lastUpdatedAt
              ? `Diperbarui ${lastUpdatedAt}`
              : hasActiveCall
                ? 'Tersinkron ke server'
                : 'Belum ada panggilan'}
          </span>
        </div>
      </div>

      <div className="py-8 sm:py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div className="space-y-3 min-w-0">
          {isLoading ? (
            <div className="h-24 w-64 bg-slate-100 rounded-lg animate-pulse" />
          ) : (
            <motion.div
              key={currentCode}
              initial={{ opacity: 0.65, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="font-mono tabular-nums font-bold tracking-tight text-slate-900 leading-none text-[clamp(4rem,10vw,7rem)] select-all whitespace-nowrap"
            >
              {currentCode}
            </motion.div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-base text-slate-600">
            {activeTicket ? (
              <>
                <span className="font-medium text-slate-900">
                  {activeTicket.nama_pasien}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-mono text-sm text-slate-500">
                  {activeTicket.no_hp}
                </span>
              </>
            ) : (
              <span>
                {waitingCount > 0
                  ? 'Tekan tombol Panggil Berikutnya untuk memulai panggilan antrean.'
                  : 'Belum ada nomor antrean aktif pada sesi ini.'}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCallNext}
            disabled={isLoading || isCalling || isBusy || !sesi || waitingCount === 0}
            title={
              waitingCount === 0
                ? 'Tidak ada antrean Menunggu pada sesi ini'
                : 'Panggil nomor antrean berikutnya dan simpan ke server'
            }
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 active:bg-teal-900 disabled:opacity-55 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {isCalling ? 'Menyimpan...' : 'Panggil Berikutnya'}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onRepeatCall}
            disabled={isLoading || isBusy || !hasActiveCall}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Panggil Ulang</span>
          </button>

          {activeTicket?.status_antrean === 'Dipanggil' && (
            <button
              type="button"
              onClick={onStartService}
              disabled={isLoading || isBusy}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Mulai Layani</span>
            </button>
          )}

          {hasActiveCall && (
            <button
              type="button"
              onClick={onCompleteService}
              disabled={isLoading || isBusy}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>Selesai</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            title={
              soundEnabled ? 'Matikan suara panggilan' : 'Aktifkan suara panggilan'
            }
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {soundEnabled ? 'Suara Aktif' : 'Suara Mati'}
            </span>
          </button>
        </div>
      </div>

      <div className="pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Nomor Berikutnya</p>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-mono tabular-nums font-semibold text-teal-700">
              {upcomingCode}
            </span>
            <span className="text-xs text-slate-500 truncate">
              {upcomingPatient}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Pasien Menunggu
          </p>
          <p className="text-lg font-mono tabular-nums font-semibold text-slate-900">
            {waitingCount} pasien
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Selesai Dilayani
          </p>
          <p className="text-lg font-mono tabular-nums font-semibold text-slate-900">
            {completedCount} pasien
          </p>
        </div>
      </div>
    </section>
  );
}
