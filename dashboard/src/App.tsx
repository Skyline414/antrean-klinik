import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, LogOut, Radio } from 'lucide-react';
import { ActiveQueuePanel } from './components/ActiveQueuePanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { UpcomingQueueTable } from './components/UpcomingQueueTable';
import { announceQueueNumber } from './lib/audio';
import {
  ApiError,
  callNextQueueOnServer,
  cancelQueueOnServer,
  clearAuthSession,
  completeQueueOnServer,
  connectSessionWebSocket,
  fetchAntreanPetugas,
  fetchSesiList,
  getStoredToken,
  getStoredUser,
  loginPetugas,
  recallQueueOnServer,
  startServiceOnServer,
  verifyCurrentSession,
} from './services/queueService';
import type { AntreanItem, PetugasUser, SesiPelayanan } from './types/queue';

function ClinicStaffDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<PetugasUser | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SesiPelayanan[]>([]);
  const [selectedSesiId, setSelectedSesiId] = useState<number | null>(null);
  const [tickets, setTickets] = useState<AntreanItem[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const [isCalling, setIsCalling] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      const token = getStoredToken();
      const storedUser = getStoredUser();
      if (!token || !storedUser) {
        if (active) {
          setUser(null);
          setAuthReady(true);
          setIsLoadingData(false);
        }
        return;
      }

      try {
        const me = await verifyCurrentSession();
        if (!active) return;
        if (me.role !== 'petugas') {
          clearAuthSession();
          setUser(null);
        } else {
          setUser(storedUser);
        }
      } catch {
        if (!active) return;
        clearAuthSession();
        setUser(null);
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    };

    void checkAuth();
    return () => {
      active = false;
    };
  }, []);

  const loadDashboardData = useCallback(
    async (targetSesiId?: number | null) => {
      if (!user) return;
      setActionError(null);
      try {
        const sesiList = await fetchSesiList();
        setSessions(sesiList);

        let effectiveSesiId = targetSesiId ?? selectedSesiId;
        if (
          effectiveSesiId === null ||
          !sesiList.some((s) => s.id_sesi === effectiveSesiId)
        ) {
          const openSesi = sesiList.find((s) => s.status_sesi === 'buka');
          effectiveSesiId = openSesi?.id_sesi ?? sesiList[0]?.id_sesi ?? null;
          setSelectedSesiId(effectiveSesiId);
        }

        if (effectiveSesiId !== null) {
          const queueList = await fetchAntreanPetugas(effectiveSesiId);
          setTickets(queueList);
        } else {
          setTickets([]);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setAuthError('Sesi login telah berakhir. Silakan masuk kembali.');
          return;
        }
        setActionError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data antrean dari server.'
        );
      } finally {
        setIsLoadingData(false);
      }
    },
    [user, selectedSesiId]
  );

  useEffect(() => {
    if (!authReady || !user) return;
    setIsLoadingData(true);
    void loadDashboardData();
  }, [authReady, user, loadDashboardData]);

  useEffect(() => {
    if (!user || selectedSesiId === null) {
      setWsConnected(false);
      return;
    }

    const disconnect = connectSessionWebSocket(
      selectedSesiId,
      (snapshot) => {
        setLastUpdatedAt(snapshot.updated_at.slice(11, 19));
        void loadDashboardData(selectedSesiId);
      },
      (connected) => {
        setWsConnected(connected);
      }
    );

    return disconnect;
  }, [user, selectedSesiId, loadDashboardData]);

  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = window.setTimeout(() => setFeedbackMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  const selectedSesi = useMemo(
    () => sessions.find((s) => s.id_sesi === selectedSesiId) || null,
    [sessions, selectedSesiId]
  );

  const activeTicket = useMemo(() => {
    const serving = tickets
      .filter((t) => t.status_antrean === 'Dilayani')
      .sort((a, b) => b.nomor_antrean - a.nomor_antrean)[0];
    if (serving) return serving;

    return (
      tickets
        .filter((t) => t.status_antrean === 'Dipanggil')
        .sort((a, b) => b.nomor_antrean - a.nomor_antrean)[0] || null
    );
  }, [tickets]);

  const waitingTickets = useMemo(
    () =>
      tickets
        .filter((t) => t.status_antrean === 'Menunggu')
        .sort((a, b) => a.nomor_antrean - b.nomor_antrean),
    [tickets]
  );

  const completedCount = useMemo(
    () => tickets.filter((t) => t.status_antrean === 'Selesai').length,
    [tickets]
  );

  const nextWaitingTicket = waitingTickets[0] || null;

  const handleLogin = async (username: string, password: string) => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const res = await loginPetugas(username, password);
      setUser(res.user);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk. Periksa username dan password Anda.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
    setSessions([]);
    setSelectedSesiId(null);
    setTickets([]);
    setActionError(null);
    setFeedbackMessage(null);
  };

  const handleCallNext = async () => {
    if (selectedSesiId === null || isCalling || waitingTickets.length === 0) {
      return;
    }
    setActionError(null);
    setIsCalling(true);
    try {
      if (
        activeTicket &&
        (activeTicket.status_antrean === 'Dipanggil' ||
          activeTicket.status_antrean === 'Dilayani')
      ) {
        await completeQueueOnServer(activeTicket.id_antrean);
      }

      const result = await callNextQueueOnServer(selectedSesiId);
      announceQueueNumber(
        result.kode_antrean,
        `Loket Klinik`,
        soundEnabled
      );
      setFeedbackMessage(
        `Nomor ${result.kode_antrean} (${result.nama_pasien}) dipanggil dan diperbarui ke server.`
      );
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui nomor panggilan ke server.'
      );
    } finally {
      setIsCalling(false);
    }
  };

  const handleRepeatCall = async () => {
    if (!activeTicket || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await recallQueueOnServer(activeTicket.id_antrean);
      announceQueueNumber(
        activeTicket.kode_antrean,
        'Loket Klinik',
        soundEnabled
      );
      setFeedbackMessage(`Memanggil ulang nomor ${activeTicket.kode_antrean}.`);
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal memanggil ulang nomor.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartService = async () => {
    if (!activeTicket || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await startServiceOnServer(activeTicket.id_antrean);
      setFeedbackMessage(
        `Pelayanan dimulai untuk ${activeTicket.kode_antrean}.`
      );
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal memulai pelayanan.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleCompleteService = async () => {
    if (!activeTicket || isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await completeQueueOnServer(activeTicket.id_antrean);
      setFeedbackMessage(
        `Antrean ${activeTicket.kode_antrean} ditandai selesai.`
      );
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyelesaikan antrean.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleCallSpecific = async (idAntrean: number) => {
    if (isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      if (
        activeTicket &&
        activeTicket.id_antrean !== idAntrean &&
        (activeTicket.status_antrean === 'Dipanggil' ||
          activeTicket.status_antrean === 'Dilayani')
      ) {
        await completeQueueOnServer(activeTicket.id_antrean);
      }

      await recallQueueOnServer(idAntrean);
      const target = tickets.find((t) => t.id_antrean === idAntrean);
      if (target) {
        announceQueueNumber(target.kode_antrean, 'Loket Klinik', soundEnabled);
        setFeedbackMessage(`Nomor ${target.kode_antrean} dipanggil ke loket.`);
      }
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Gagal memanggil nomor antrean tersebut.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancelTicket = async (idAntrean: number) => {
    if (isBusy) return;
    setActionError(null);
    setIsBusy(true);
    try {
      await cancelQueueOnServer(idAntrean);
      setFeedbackMessage('Nomor antrean dibatalkan.');
      await loadDashboardData(selectedSesiId);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal membatalkan antrean.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-500">Memeriksa sesi petugas...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        isSigningIn={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Antrean Klinik
            </span>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                wsConnected
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
              title={
                wsConnected
                  ? 'Terhubung real-time via WebSocket'
                  : 'Mode sinkronisasi manual'
              }
            >
              <Radio className="w-3 h-3" aria-hidden="true" />
              {wsConnected ? 'Live' : 'Offline WS'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {sessions.length > 0 && (
              <select
                aria-label="Pilih Sesi Pelayanan"
                value={selectedSesiId ?? ''}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setSelectedSesiId(nextId);
                  void loadDashboardData(nextId);
                }}
                className="h-9 px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700 max-w-[180px] sm:max-w-xs"
              >
                {sessions.map((s) => (
                  <option key={s.id_sesi} value={s.id_sesi}>
                    Sesi #{s.id_sesi} · {s.tanggal} ({s.jam_mulai.slice(0, 5)}–
                    {s.jam_selesai.slice(0, 5)})
                  </option>
                ))}
              </select>
            )}

            <span className="hidden md:inline text-xs font-medium text-slate-600 whitespace-nowrap">
              {user.nama_petugas}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <AlertCircle
              className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            aria-live="polite"
            className="px-4 py-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs sm:text-sm text-teal-900 font-medium"
          >
            {feedbackMessage}
          </div>
        )}

        <ActiveQueuePanel
          sesi={selectedSesi}
          activeTicket={activeTicket}
          nextWaitingTicket={nextWaitingTicket}
          waitingCount={waitingTickets.length}
          completedCount={completedCount}
          isLoading={isLoadingData}
          isCalling={isCalling}
          isBusy={isBusy}
          soundEnabled={soundEnabled}
          lastUpdatedAt={lastUpdatedAt}
          onToggleSound={() => setSoundEnabled((prev) => !prev)}
          onCallNext={() => void handleCallNext()}
          onRepeatCall={() => void handleRepeatCall()}
          onStartService={() => void handleStartService()}
          onCompleteService={() => void handleCompleteService()}
        />

        <UpcomingQueueTable
          waitingTickets={waitingTickets}
          isLoading={isLoadingData}
          isBusy={isBusy}
          onCallSpecific={(id) => void handleCallSpecific(id)}
          onCancelTicket={(id) => void handleCancelTicket(id)}
          onRefresh={() => void loadDashboardData(selectedSesiId)}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClinicStaffDashboard />
    </ErrorBoundary>
  );
}
