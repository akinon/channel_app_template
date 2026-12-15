import { useTranslation } from '@akinon/akilocale/react';
import type { IconName } from '@akinon/icons';
import { Col, NavCard, Row } from '@akinon/ui-layout';
import { createFileRoute } from '@tanstack/react-router';

import { Link } from '@/components/link';
import type { RouteConfig } from '@/constants/routes';
import { ROUTES } from '@/constants/routes';

export const Route = createFileRoute('/')({
  component: RouteComponent,
  loader: () => ({
    crumb: ROUTES.home.key,
  }),
});

function RouteComponent() {
  const { t } = useTranslation('translations');

  const cards = (Object.values(ROUTES) as ReadonlyArray<RouteConfig>).filter(
    (route) => route.showOnHome
  );

  return (
    <Row gutter={[24, 24]} wrap>
      {cards.map((p) => (
        <Col span={8} key={p.key}>
          <Link to={p.path}>
            <NavCard
              icon={p.icon as IconName}
              title={t(p.label)}
              variant="default"
              description={t(p.description)}
            />
          </Link>
        </Col>
      ))}
    </Row>
  );
}
