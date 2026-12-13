import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ClinicQueue, QueueTicket } from '../types/queue';

function sanitizeText(value: string, maxLength: number, fallback: string): string {
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

export function formatQueueCode(prefix: string, num: number): string {
  if (num <= 0) return '---';
  const cleanPrefix = prefix.replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'A';
  return `${cleanPrefix}-${String(num).padStart(3, '0')}`;
}

export async function ensureStaffAndClinicInitialized(
  uid: string,
  displayName: string
): Promise<void> {
  const safeName = sanitizeText(displayName, 100, 'Petugas Klinik');
  const staffPath = `staff_profiles/${uid}`;
  const clinicPath = `clinics/${uid}`;

  try {
    const staffRef = doc(db, 'staff_profiles', uid);
    const staffSnap = await getDoc(staffRef);
    if (!staffSnap.exists()) {
      await setDoc(staffRef, {
        uid,
        displayName: safeName,
        counterName: 'Poli Umum · Loket 1',
        role: 'staff',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, staffPath);
  }

  try {
    const clinicRef = doc(db, 'clinics', uid);
    const clinicSnap = await getDoc(clinicRef);
    if (!clinicSnap.exists()) {
      await setDoc(clinicRef, {
        ownerId: uid,
        clinicName: 'Klinik Pratama Sehat',
        counterName: 'Poli Umum · Loket 1',
        prefix: 'A',
        currentNumber: 0,
        currentCode: '---',
        currentPatientLabel: 'Belum ada nomor dipanggil',
        currentServiceUnit: 'Poli Umum',
        nextTicketNumber: 1,
        calledCount: 0,
        updatedByName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, clinicPath);
  }
}

export function subscribeClinicQueue(
  uid: string,
  onData: (clinic: ClinicQueue | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `clinics/${uid}`;
  const clinicRef = doc(db, 'clinics', uid);
  return onSnapshot(
    clinicRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as ClinicQueue);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeQueueItems(
  uid: string,
  onData: (tickets: QueueTicket[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `clinics/${uid}/queue_items`;
  const q = query(
    collection(db, 'clinics', uid, 'queue_items'),
    where('ownerId', '==', uid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: QueueTicket[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<QueueTicket, 'id'>),
      }));
      rows.sort((a, b) => a.ticketNumber - b.ticketNumber);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface CallResult {
  code: string;
  number: number;
  patientLabel: string;
  serviceUnit: string;
}

export async function callNextNumberOnServer(
  uid: string,
  staffName: string,
  activeCalledId: string | null,
  nextWaitingId: string | null
): Promise<CallResult> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const clinicPath = `clinics/${uid}`;
  const clinicRef = doc(db, 'clinics', uid);
  const activeRef = activeCalledId
    ? doc(db, 'clinics', uid, 'queue_items', activeCalledId)
    : null;
  const nextRef = nextWaitingId
    ? doc(db, 'clinics', uid, 'queue_items', nextWaitingId)
    : null;

  try {
    return await runTransaction(db, async (tx) => {
      const clinicSnap = await tx.get(clinicRef);
      if (!clinicSnap.exists()) {
        throw new Error('Data antrian klinik belum ditemukan.');
      }
      const clinic = clinicSnap.data() as ClinicQueue;

      const activeSnap = activeRef ? await tx.get(activeRef) : null;
      const nextSnap = nextRef ? await tx.get(nextRef) : null;

      if (activeRef && activeSnap?.exists() && activeSnap.data().status === 'called') {
        tx.update(activeRef, {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      }

      if (nextRef && nextSnap?.exists() && nextSnap.data().status === 'waiting') {
        const nextTicket = nextSnap.data() as Omit<QueueTicket, 'id'>;
        tx.update(nextRef, {
          status: 'called',
          updatedAt: serverTimestamp(),
        });

        const nextSeq = Math.max(clinic.nextTicketNumber, nextTicket.ticketNumber + 1);
        tx.update(clinicRef, {
          currentNumber: nextTicket.ticketNumber,
          currentCode: nextTicket.displayCode,
          currentPatientLabel: nextTicket.patientLabel,
          currentServiceUnit: nextTicket.serviceUnit,
          nextTicketNumber: nextSeq,
          calledCount: clinic.calledCount + 1,
          updatedByName: safeName,
          updatedAt: serverTimestamp(),
        });

        return {
          code: nextTicket.displayCode,
          number: nextTicket.ticketNumber,
          patientLabel: nextTicket.patientLabel,
          serviceUnit: nextTicket.serviceUnit,
        };
      }

      const nextNum = Math.max(clinic.currentNumber + 1, clinic.nextTicketNumber);
      const nextCode = formatQueueCode(clinic.prefix, nextNum);
      const fallbackUnit = sanitizeText(
        clinic.counterName.split('·')[0] || 'Poli Umum',
        60,
        'Poli Umum'
      );

      tx.update(clinicRef, {
        currentNumber: nextNum,
        currentCode: nextCode,
        currentPatientLabel: 'Pasien Umum',
        currentServiceUnit: fallbackUnit,
        nextTicketNumber: nextNum + 1,
        calledCount: clinic.calledCount + 1,
        updatedByName: safeName,
        updatedAt: serverTimestamp(),
      });

      return {
        code: nextCode,
        number: nextNum,
        patientLabel: 'Pasien Umum',
        serviceUnit: fallbackUnit,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, clinicPath);
  }
}

export async function callSpecificTicketOnServer(
  uid: string,
  staffName: string,
  activeCalledId: string | null,
  targetTicketId: string
): Promise<CallResult> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const clinicPath = `clinics/${uid}`;
  const clinicRef = doc(db, 'clinics', uid);
  const activeRef =
    activeCalledId && activeCalledId !== targetTicketId
      ? doc(db, 'clinics', uid, 'queue_items', activeCalledId)
      : null;
  const targetRef = doc(db, 'clinics', uid, 'queue_items', targetTicketId);

  try {
    return await runTransaction(db, async (tx) => {
      const clinicSnap = await tx.get(clinicRef);
      if (!clinicSnap.exists()) {
        throw new Error('Data antrian klinik belum ditemukan.');
      }
      const clinic = clinicSnap.data() as ClinicQueue;
      const activeSnap = activeRef ? await tx.get(activeRef) : null;
      const targetSnap = await tx.get(targetRef);

      if (!targetSnap.exists()) {
        throw new Error('Nomor antrian tidak ditemukan.');
      }
      const target = targetSnap.data() as Omit<QueueTicket, 'id'>;
      if (target.status !== 'waiting') {
        throw new Error('Nomor antrian sudah diproses.');
      }

      if (activeRef && activeSnap?.exists() && activeSnap.data().status === 'called') {
        tx.update(activeRef, {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(targetRef, {
        status: 'called',
        updatedAt: serverTimestamp(),
      });

      tx.update(clinicRef, {
        currentNumber: target.ticketNumber,
        currentCode: target.displayCode,
        currentPatientLabel: target.patientLabel,
        currentServiceUnit: target.serviceUnit,
        nextTicketNumber: Math.max(clinic.nextTicketNumber, target.ticketNumber + 1),
        calledCount: clinic.calledCount + 1,
        updatedByName: safeName,
        updatedAt: serverTimestamp(),
      });

      return {
        code: target.displayCode,
        number: target.ticketNumber,
        patientLabel: target.patientLabel,
        serviceUnit: target.serviceUnit,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, clinicPath);
  }
}

export async function skipQueueTicketOnServer(
  uid: string,
  ticketId: string
): Promise<void> {
  const path = `clinics/${uid}/queue_items/${ticketId}`;
  try {
    await updateDoc(doc(db, 'clinics', uid, 'queue_items', ticketId), {
      status: 'skipped',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addQueueTicketOnServer(
  uid: string,
  staffName: string,
  input: {
    patientLabel: string;
    serviceUnit: string;
    notes?: string;
  }
): Promise<string> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const safePatient = sanitizeText(input.patientLabel, 100, 'Pasien Umum');
  const safeUnit = sanitizeText(input.serviceUnit, 60, 'Poli Umum');
  const safeNotes = sanitizeText(input.notes || '', 160, '');
  const path = `clinics/${uid}/queue_items`;
  const clinicRef = doc(db, 'clinics', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const clinicSnap = await tx.get(clinicRef);
      if (!clinicSnap.exists()) {
        throw new Error('Data klinik belum siap.');
      }
      const clinic = clinicSnap.data() as ClinicQueue;
      const ticketNumber = clinic.nextTicketNumber;
      const displayCode = formatQueueCode(clinic.prefix, ticketNumber);
      const itemId = `ticket_${ticketNumber}_${Date.now()}`;
      const ticketRef = doc(db, 'clinics', uid, 'queue_items', itemId);

      tx.update(clinicRef, {
        nextTicketNumber: ticketNumber + 1,
        updatedByName: safeName,
        updatedAt: serverTimestamp(),
      });

      tx.set(ticketRef, {
        ownerId: uid,
        clinicId: uid,
        ticketNumber,
        displayCode,
        patientLabel: safePatient,
        serviceUnit: safeUnit,
        status: 'waiting',
        notes: safeNotes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return displayCode;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const SAMPLE_PATIENTS: Array<{
  patientLabel: string;
  serviceUnit: string;
  notes: string;
}> = [
  { patientLabel: 'Siti Rahmawati', serviceUnit: 'Poli Umum', notes: 'Kontrol tekanan darah' },
  { patientLabel: 'Budi Santoso', serviceUnit: 'Poli Umum', notes: 'Keluhan demam & batuk' },
  { patientLabel: 'Dewi Anggraini', serviceUnit: 'Poli Gigi', notes: 'Pembersihan karang gigi' },
  { patientLabel: 'Ahmad Fauzan', serviceUnit: 'Poli Umum', notes: 'Surat keterangan sehat' },
  { patientLabel: 'Rina Kusuma', serviceUnit: 'Poli Anak', notes: 'Imunisasi rutin' },
  { patientLabel: 'Hendra Wijaya', serviceUnit: 'Poli Umum', notes: 'Konsultasi hasil lab' },
];

export async function seedSampleTicketsOnServer(
  uid: string,
  staffName: string
): Promise<void> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const path = `clinics/${uid}/queue_items`;
  const clinicRef = doc(db, 'clinics', uid);

  try {
    await runTransaction(db, async (tx) => {
      const clinicSnap = await tx.get(clinicRef);
      if (!clinicSnap.exists()) {
        throw new Error('Data klinik belum siap.');
      }
      const clinic = clinicSnap.data() as ClinicQueue;
      let nextNum = clinic.nextTicketNumber;
      const baseTs = Date.now();

      for (let i = 0; i < SAMPLE_PATIENTS.length; i++) {
        const sample = SAMPLE_PATIENTS[i];
        const ticketNumber = nextNum;
        const displayCode = formatQueueCode(clinic.prefix, ticketNumber);
        const itemId = `ticket_${ticketNumber}_${baseTs}_${i}`;
        const ticketRef = doc(db, 'clinics', uid, 'queue_items', itemId);

        tx.set(ticketRef, {
          ownerId: uid,
          clinicId: uid,
          ticketNumber,
          displayCode,
          patientLabel: sample.patientLabel,
          serviceUnit: sample.serviceUnit,
          status: 'waiting',
          notes: sample.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        nextNum += 1;
      }

      tx.update(clinicRef, {
        nextTicketNumber: nextNum,
        updatedByName: safeName,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateClinicConfigOnServer(
  uid: string,
  staffName: string,
  config: {
    clinicName: string;
    counterName: string;
    prefix: string;
  }
): Promise<void> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const safeClinicName = sanitizeText(config.clinicName, 100, 'Klinik Pratama Sehat');
  const safeCounterName = sanitizeText(config.counterName, 60, 'Poli Umum · Loket 1');
  const cleanPrefix =
    config.prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 5) || 'A';

  const path = `clinics/${uid}`;
  try {
    await updateDoc(doc(db, 'clinics', uid), {
      clinicName: safeClinicName,
      counterName: safeCounterName,
      prefix: cleanPrefix,
      updatedByName: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetDailyQueueOnServer(
  uid: string,
  staffName: string,
  ticketIds: string[]
): Promise<void> {
  const safeName = sanitizeText(staffName, 100, 'Petugas Klinik');
  const clinicPath = `clinics/${uid}`;
  try {
    const batch = writeBatch(db);
    for (const id of ticketIds.slice(0, 450)) {
      batch.delete(doc(db, 'clinics', uid, 'queue_items', id));
    }
    batch.update(doc(db, 'clinics', uid), {
      currentNumber: 0,
      currentCode: '---',
      currentPatientLabel: 'Belum ada nomor dipanggil',
      currentServiceUnit: 'Poli Umum',
      nextTicketNumber: 1,
      calledCount: 0,
      updatedByName: safeName,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, clinicPath);
  }
}

export async function deleteQueueTicketOnServer(
  uid: string,
  ticketId: string
): Promise<void> {
  const path = `clinics/${uid}/queue_items/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'clinics', uid, 'queue_items', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
