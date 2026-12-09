export type ReservationDraft = { userId: string; roomId: string; startsAt: string };

const storageKey = 'bookit:reservation-draft';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
let fallback: string | null = null;

function storedDraft() {
  try {
    return JSON.parse(fallback ?? sessionStorage.getItem(storageKey) ?? 'null') as Partial<ReservationDraft> | null;
  } catch {
    return null;
  }
}

export function saveReservationDraft(draft: ReservationDraft) {
  const value = JSON.stringify(draft);
  try {
    sessionStorage.setItem(storageKey, value);
    fallback = null;
  } catch {
    // The current page can still use the draft when browser storage is blocked.
    fallback = value;
  }
}

export function clearReservationDraft(draft?: ReservationDraft) {
  // A confirmation can finish after the student has started another draft.
  if (draft) {
    const current = storedDraft();
    if (current?.userId !== draft.userId || current.roomId !== draft.roomId || current.startsAt !== draft.startsAt) return;
  }
  fallback = null;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    // The in-memory draft has already been cleared.
  }
}

export function readReservationDraft(userId?: string): ReservationDraft | undefined {
  const value = storedDraft();
  if (!userId || value?.userId !== userId || typeof value.roomId !== 'string' || !uuid.test(value.roomId)
    || typeof value.startsAt !== 'string') return;
  const start = Date.parse(value.startsAt);
  if (!Number.isFinite(start) || new Date(start).toISOString() !== value.startsAt || start <= Date.now()) return;
  return { userId, roomId: value.roomId, startsAt: value.startsAt };
}
