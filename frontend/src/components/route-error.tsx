import { useTranslation } from '@akinon/akilocale/react';
import { Result } from '@akinon/ui-result';

export function RouteError({ error }: { error: Error }) {
  const { t } = useTranslation('translations');

  return (
    <Result status="error" title={t('common.error')} subTitle={error.message} />
  );
}
