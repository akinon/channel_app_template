import { useTranslation } from '@akinon/akilocale/react';
import { useAppClient } from '@akinon/app-client';
import type { BreadcrumbItemOrSeparatorType } from '@akinon/ui-breadcrumb';
import { Breadcrumb as AkiBreadcrumb } from '@akinon/ui-breadcrumb';
import {
  useMatches,
  useNavigate as useTanstackNavigate,
} from '@tanstack/react-router';

export const Breadcrumb = () => {
  const { t } = useTranslation('translations');

  const matches = useMatches();

  const { navigate } = useAppClient();
  const tanstackNavigate = useTanstackNavigate();

  return (
    <AkiBreadcrumb
      className="px-5 pt-2 pb-2"
      items={[
        ...matches.map(
          (route) =>
            ({
              title: t(`${route.loaderData?.crumb}.title`),
              onClick: (e) => {
                const isMainRoot = route.id === '__root__/';
                const path = isMainRoot ? '/' : route.id;

                e.preventDefault();
                navigate({ path });
                tanstackNavigate({ to: path });
              },
            }) satisfies BreadcrumbItemOrSeparatorType
        ),
      ]}
    />
  );
};
