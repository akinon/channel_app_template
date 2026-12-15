import { useAppClient } from '@akinon/app-client';
import { useNavigate } from '@tanstack/react-router';

/**
 * Opens the Log page, optionally filtered by a transaction. Like the
 * breadcrumb, it updates the shell URL and navigates the app router.
 */
export function useOpenLog() {
  const { navigate } = useAppClient();
  const routerNavigate = useNavigate();

  return (transactionId?: string) => {
    const search: Record<string, string> = transactionId
      ? { transaction_id: transactionId }
      : {};
    const query = new URLSearchParams(search).toString();

    navigate({ path: query ? `/log?${query}` : '/log' });
    void routerNavigate({ to: '/log', search });
  };
}
