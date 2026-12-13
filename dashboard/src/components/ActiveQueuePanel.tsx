import { motion } from 'motion/react';
import { BellRing, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import type { ClinicQueue, QueueTicket } from '../types/queue';

interface ActiveQueuePanelProps {
  clinic: ClinicQueue | null;
  nextWaitingTicket: QueueTicket | null;
  waitingCount: number;
  isLoading: boolean;
  isCalling: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onCallNext: () => void;
  onRepeatCall: () => void;
  nextAutoCode: string;
}

function formatUpdatedTime(clinic: ClinicQueue | null): string {
  if (!clinic?.updatedAt || clinic.currentNumber === 0) {
    return 'Belum ada panggilan';
  }
  try {
    const date = clinic.updatedAt.toDate();
    return `Diperbarui ${date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })}`;
  } catch {
    return 'Tersinkron ke server';
  }
}

export function ActiveQueuePanel({
  clinic,
  nextWaitingTicket,
  waitingCount,
  isLoading,
  isCalling,
  soundEnabled,
  onToggleSound,
  onCallNext,
  onRepeatCall,
  nextAutoCode,
}: ActiveQueuePanelProps) {
  const currentCode = clinic?.currentCode || '---';
  const hasActiveCall = (clinic?.currentNumber || 0) > 0;
  const upcomingCode = nextWaitingTicket?.displayCode || nextAutoCode;
  const upcomingPatient = nextWaitingTicket?.patientLabel || 'Nomor urut berikutnya';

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
          <span>{clinic?.counterName || 'Poli Umum · Loket 1'}</span>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums">
          <span>{formatUpdatedTime(clinic)}</span>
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
              className="font-mono tabular-nums font-bold tracking-tight text-slate-900 leading-none text-[clamp(4rem,10vw,7rem)] select-all"
            >
              {currentCode}
            </motion.div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-base text-slate-600">
            {hasActiveCall ? (
              <>
                <span className="font-medium text-slate-900">
                  {clinic?.currentPatientLabel}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{clinic?.currentServiceUnit}</span>
              </>
            ) : (
              <span>
                Tekan tombol Panggil Berikutnya untuk memulai panggilan antrian.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCallNext}
            disabled={isLoading || isCalling}
            className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 active:bg-teal-900 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>
              {isCalling ? 'Menyimpan...' : 'Panggil Berikutnya'}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onRepeatCall}
            disabled={isLoading || !hasActiveCall}
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Panggil Ulang</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Matikan suara panggilan' : 'Aktifkan suara panggilan'}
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
            Dipanggil Hari Ini
          </p>
          <p className="text-lg font-mono tabular-nums font-semibold text-slate-900">
            {clinic?.calledCount ?? 0} nomor
          </p>
        </div>
      </div>
    </section>
  );
}
