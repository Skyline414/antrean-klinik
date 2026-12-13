import type { Timestamp } from 'firebase/firestore';

export type TicketStatus = 'waiting' | 'called' | 'completed' | 'skipped';

export interface StaffProfile {
  uid: string;
  displayName: string;
  counterName: string;
  role: 'staff';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ClinicQueue {
  ownerId: string;
  clinicName: string;
  counterName: string;
  prefix: string;
  currentNumber: number;
  currentCode: string;
  currentPatientLabel: string;
  currentServiceUnit: string;
  nextTicketNumber: number;
  calledCount: number;
  updatedByName: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface QueueTicket {
  id: string;
  ownerId: string;
  clinicId: string;
  ticketNumber: number;
  displayCode: string;
  patientLabel: string;
  serviceUnit: string;
  status: TicketStatus;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}
