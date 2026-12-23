import { RefreshCw, XCircle } from 'lucide-react';
import type { AntreanItem } from '../types/queue';

interface UpcomingQueueTableProps {
  waitingTickets: AntreanItem[];
  isLoading: boolean;
  isBusy: boolean;
  onCallSpecific: (idAntrean: number) => void;
  onCancelTicket: (idAntrean: number) => void;
  onRefresh: () => void;
}

function formatEstimasiTime(value: string): string {
  if (!value) return '--:--';
  const timeMatch = value.match(/(\d{2}:\d{2})/);
  if (timeMatch) return `${timeMatch[1]} WIB`;
  return value;
}

export function UpcomingQueueTable({
  waitingTickets,
  isLoading,
  isBusy,
  onCallSpecific,
  onCancelTicket,
  onRefresh,
}: UpcomingQueueTableProps) {
  return (
    <section
      aria-labelledby="upcoming-queue-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2
            id="upcoming-queue-heading"
            className="text-base font-display font-semibold text-slate-900"
          >
            Antrean Berikutnya
          </h2>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {waitingTickets.length} menunggu
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading || isBusy}
          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Muat Ulang
        </button>
      </div>

      {isLoading ? (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="px-6 h-11 flex items-center justify-between gap-4"
            >
              <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-40 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-16 bg-slate-100 rounded animate-pulse" />
            </div>
          ))}
        </div>
      ) : waitingTickets.length === 0 ? (
        <div className="px-6 py-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700">
            Belum ada nomor antrean yang menunggu pada sesi ini.
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Saat pasien mendaftar antrean melalui aplikasi atau API pasien,
            daftar nomor berikutnya akan muncul otomatis di sini.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-6 pr-3 w-14">Urut</th>
                <th className="py-2.5 px-3 w-28">No. Antrean</th>
                <th className="py-2.5 px-3">Nama Pasien</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">No. HP</th>
                <th className="py-2.5 px-3 text-right w-32">Estimasi</th>
                <th className="py-2.5 pl-3 pr-6 text-right w-36">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {waitingTickets.map((ticket, index) => {
                const isNextUp = index === 0;
                return (
                  <tr
                    key={ticket.id_antrean}
                    className={`h-11 transition-colors hover:bg-slate-50 ${
                      isNextUp ? 'bg-teal-50/35' : ''
                    }`}
                  >
                    <td className="py-2 pl-6 pr-3 font-mono tabular-nums text-xs text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {ticket.kode_antrean}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      <span className="block truncate max-w-[220px]">
                        {ticket.nama_pasien}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-slate-600 hidden sm:table-cell whitespace-nowrap">
                      {ticket.no_hp}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatEstimasiTime(ticket.estimasi_panggil)}
                    </td>
                    <td className="py-2 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onCallSpecific(ticket.id_antrean)}
                          className="text-xs font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-45 cursor-pointer px-2 py-1 rounded hover:bg-teal-50 transition-colors"
                        >
                          Panggil
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onCancelTicket(ticket.id_antrean)}
                          title="Batalkan nomor antrean ini"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-700 disabled:opacity-45 cursor-pointer px-1.5 py-1 rounded hover:bg-red-50 transition-colors"
                        >
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          <span>Batal</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
