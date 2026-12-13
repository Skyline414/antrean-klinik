import { useState, type FormEvent } from 'react';
import { ListPlus, Plus, SkipForward, Sparkles, X } from 'lucide-react';
import type { QueueTicket } from '../types/queue';

interface UpcomingQueueTableProps {
  waitingTickets: QueueTicket[];
  isLoading: boolean;
  isBusy: boolean;
  onCallSpecific: (ticketId: string) => void;
  onSkipTicket: (ticketId: string) => void;
  onAddTicket: (input: {
    patientLabel: string;
    serviceUnit: string;
    notes: string;
  }) => Promise<void>;
  onSeedSamples: () => Promise<void>;
}

const SERVICE_UNITS = ['Poli Umum', 'Poli Gigi', 'Poli Anak', 'Poli KIA', 'Laboratorium'];

function formatTicketTime(ticket: QueueTicket): string {
  if (!ticket.createdAt) return '--:--';
  try {
    return ticket.createdAt.toDate().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '--:--';
  }
}

export function UpcomingQueueTable({
  waitingTickets,
  isLoading,
  isBusy,
  onCallSpecific,
  onSkipTicket,
  onAddTicket,
  onSeedSamples,
}: UpcomingQueueTableProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [patientLabel, setPatientLabel] = useState('');
  const [serviceUnit, setServiceUnit] = useState('Poli Umum');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!patientLabel.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onAddTicket({
        patientLabel: patientLabel.trim(),
        serviceUnit,
        notes: notes.trim(),
      });
      setPatientLabel('');
      setNotes('');
      setShowAddForm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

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
            Antrian Berikutnya
          </h2>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {waitingTickets.length} menunggu
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {waitingTickets.length === 0 && !isLoading && (
            <button
              type="button"
              onClick={() => void onSeedSamples()}
              disabled={isBusy}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              Isi Antrian Contoh
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Tutup Form
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Pasien
              </>
            )}
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4 space-y-1">
            <label
              htmlFor="patient-name-input"
              className="block text-xs font-medium text-slate-700"
            >
              Nama Pasien
            </label>
            <input
              id="patient-name-input"
              type="text"
              required
              maxLength={100}
              value={patientLabel}
              onChange={(e) => setPatientLabel(e.target.value)}
              placeholder="Contoh: Ibu Kartini"
              className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label
              htmlFor="service-unit-select"
              className="block text-xs font-medium text-slate-700"
            >
              Poli Tujuan
            </label>
            <select
              id="service-unit-select"
              value={serviceUnit}
              onChange={(e) => setServiceUnit(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
            >
              {SERVICE_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3 space-y-1">
            <label
              htmlFor="ticket-notes-input"
              className="block text-xs font-medium text-slate-700"
            >
              Catatan Singkat
            </label>
            <input
              id="ticket-notes-input"
              type="text"
              maxLength={160}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opsional"
              className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting || !patientLabel.trim()}
              className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ListPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {isSubmitting ? 'Menyimpan...' : 'Daftarkan'}
            </button>
          </div>
        </form>
      )}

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
        <div className="px-6 py-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700">
            Belum ada nomor antrian yang menunggu di daftar.
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Tambahkan pasien baru atau muat antrian contoh untuk melihat daftar
            nomor berikutnya. Tombol Panggil Berikutnya tetap dapat digunakan
            untuk memajukan nomor otomatis.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-6 pr-3 w-14">Urut</th>
                <th className="py-2.5 px-3 w-28">No. Antrian</th>
                <th className="py-2.5 px-3">Nama Pasien</th>
                <th className="py-2.5 px-3">Poli Tujuan</th>
                <th className="py-2.5 px-3 hidden md:table-cell">Catatan</th>
                <th className="py-2.5 px-3 text-right w-24">Waktu</th>
                <th className="py-2.5 pl-3 pr-6 text-right w-36">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {waitingTickets.map((ticket, index) => {
                const isNextUp = index === 0;
                return (
                  <tr
                    key={ticket.id}
                    className={`h-11 transition-colors hover:bg-slate-50 ${
                      isNextUp ? 'bg-teal-50/35' : ''
                    }`}
                  >
                    <td className="py-2 pl-6 pr-3 font-mono tabular-nums text-xs text-slate-500">
                      {index + 1}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {ticket.displayCode}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      <span className="block truncate max-w-[200px]">
                        {ticket.patientLabel}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                      {ticket.serviceUnit}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-500 hidden md:table-cell">
                      <span className="block truncate max-w-[220px]">
                        {ticket.notes || '—'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatTicketTime(ticket)}
                    </td>
                    <td className="py-2 pl-3 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onCallSpecific(ticket.id)}
                          className="text-xs font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-45 cursor-pointer px-2 py-1 rounded hover:bg-teal-50 transition-colors"
                        >
                          Panggil
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onSkipTicket(ticket.id)}
                          title="Lewati nomor antrian ini"
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-amber-700 disabled:opacity-45 cursor-pointer px-1.5 py-1 rounded hover:bg-amber-50 transition-colors"
                        >
                          <SkipForward className="w-3 h-3" aria-hidden="true" />
                          <span>Lewati</span>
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
