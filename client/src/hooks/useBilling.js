import { useCallback, useEffect, useState } from 'react';
import { billingService } from '../services/billingService';

// Loads the plan status and reloads it whenever a bill is created or a payment completes.
export default function useBilling() {
  const [status, setStatus] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const res = await billingService.status();
      setStatus(res.data.data);
    } catch {
      /* The rest of the app keeps working if the plan cannot be loaded. */
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener('billing:refresh', refresh);
    return () => window.removeEventListener('billing:refresh', refresh);
  }, [refresh]);

  return { status, refresh };
}
