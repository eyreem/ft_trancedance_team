import { useState } from 'react';
export default function useAdminAction(errorMessage: string) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run(work: () => void | Promise<void>): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setFailed(false);
    try {
      await work();
      return true;
    } catch (caught) {
      if (!(caught instanceof DOMException && caught.name === 'AbortError')) setFailed(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error: failed ? errorMessage : '', run };
}
