import { useTranslation } from '@akinon/akilocale/react';
import type { IconName } from '@akinon/icons';
import type { TButtonType } from '@akinon/ui-button';
import { Button } from '@akinon/ui-button';
import { PageHeading as AkiPageHeading } from '@akinon/ui-layout';
import { useMatches } from '@tanstack/react-router';

import { Link } from '@/components/link';
import type { FileRoutesByFullPath } from '@/routeTree.gen';

export type Action = {
  label: string;
  type: TButtonType;
  icon: IconName;
  path: keyof FileRoutesByFullPath;
  preload?: false | 'intent' | 'render' | 'viewport';
};

export const PageHeading = () => {
  const { t } = useTranslation('translations');
  const matches = useMatches();

  const currentRoute = matches[matches.length - 1];
  const crumb = currentRoute.loaderData?.crumb;

  const actions =
    currentRoute.loaderData && 'actions' in currentRoute.loaderData
      ? (currentRoute.loaderData.actions as Array<Action>)
      : undefined;

  return (
    <AkiPageHeading
      className="px-7.5 pt-6 pb-4.5"
      title={t(`${crumb}.title`)}
      description={t(`${crumb}.description`)}
      actions={actions?.map((action: Action, index: number) => (
        <Link to={action.path} preload={action.preload} key={index}>
          <Button type={action.type} icon={action.icon}>
            {t(`${crumb}.actions.${action.label}`)}
          </Button>
        </Link>
      ))}
    />
  );
};
