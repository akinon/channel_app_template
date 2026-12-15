import { useAppClient } from '@akinon/app-client';
import { Text } from '@akinon/ui-typography';
import { Link as TSLink } from '@tanstack/react-router';

export const Link = ({
  to,
  params = {},
  search = {},
  children,
  preload,
  className,
}: {
  to: string;
  params?: Record<string, string>;
  search?: Record<string, any>;
  children: React.ReactNode;
  preload?: false | 'intent' | 'render' | 'viewport';
  className?: string;
}) => {
  const { navigate } = useAppClient();

  const path = Object.keys(params).reduce((acc, key) => {
    return acc.replace(`$${key}`, params[key]);
  }, to);

  return (
    <TSLink
      to={to}
      params={params}
      search={search}
      preload={preload}
      onClick={(e) => {
        e.preventDefault();

        navigate({
          path: `${path}?${new URLSearchParams(search).toString()}`,
        });
      }}
    >
      <Text className={className}>{children}</Text>
    </TSLink>
  );
};
