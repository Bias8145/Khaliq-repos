export interface LastRead {
  id: string;
  title: string;
  slug: string;
  progress: number;
  updatedAt: string;
}

const KEY = 'khaliq_last_read';

export function saveLastRead(entry: Omit<LastRead, 'updatedAt'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...entry, updatedAt: new Date().toISOString() }));
  } catch { /* storage unavailable */ }
}

export function loadLastRead(): LastRead | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastRead;
    return parsed?.id && parsed?.title ? parsed : null;
  } catch {
    return null;
  }
}
