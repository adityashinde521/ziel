import { createStore } from '@/data/persistedStore';

/**
 * The chosen on-device model and its install state. Owned by the model store (download, verify, delete);
 * read by the provider registry (ready → use the SLM) and the model picker UI.
 */
export type SlmStatus = 'none' | 'downloading' | 'paused' | 'verifying' | 'ready' | 'failed';

export interface SlmState {
  selectedId: string | null;
  status: SlmStatus;
  bytesDone: number;
  bytesTotal: number;
  /** ISO time the SHA-256 check passed. */
  verifiedAt?: string;
  /** Short reason for 'failed' (no personal data). */
  error?: string;
  /** Technical detail for the tester ("HTTP 403", "retry 2: timeout"). No personal data. */
  errorDetail?: string;
  /** Serialized expo-file-system DownloadPauseState so a killed app can resume. */
  resumeState?: string;
  /** The user chose the offline template on purpose (no model). */
  templateOnly?: boolean;
}

export const INITIAL_SLM_STATE: SlmState = { selectedId: null, status: 'none', bytesDone: 0, bytesTotal: 0 };

export const slmStore = createStore<SlmState>('slm', INITIAL_SLM_STATE);
