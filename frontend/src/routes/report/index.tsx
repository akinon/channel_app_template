import { useTranslation } from '@akinon/akilocale/react';
import { Col, Layout, NavCard, Row } from '@akinon/ui-layout';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';

import { Link } from '@/components/link';
import { RouteError } from '@/components/route-error';
import { CARDS } from '@/constants/report';
import { ROUTES } from '@/constants/routes';
import type { Card } from '@/types/report';

import { ExportModals } from './-export-modals';

export const Route = createFileRoute('/report/')({
  component: App,
  errorComponent: RouteError,
  loader: () => {
    return {
      crumb: ROUTES.report.key,
    };
  },
});

function App() {
  const { t } = useTranslation('translations');

  const [selectedCard, setSelectedCard] = useState<Card | null>(null);

  const handleCardClick = (card: Card) => () => {
    if (card.triggerModal) {
      setSelectedCard(card);
    }
  };

  const renderCard = (card: Card) => (
    <NavCard
      icon={card.icon}
      title={t(card.label)}
      variant="default"
      description=""
    />
  );

  return (
    <Layout>
      <Layout.Content>
        <Row gutter={[24, 24]} wrap>
          {CARDS.map((card) => (
            <Col span={8} key={card.key}>
              {card.path ? (
                <Link to={card.path}>{renderCard(card)}</Link>
              ) : (
                <div onClick={handleCardClick(card)} className="cursor-pointer">
                  {renderCard(card)}
                </div>
              )}
            </Col>
          ))}
        </Row>
      </Layout.Content>

      <ExportModals
        selectedCard={selectedCard}
        setSelectedCard={setSelectedCard}
      />
    </Layout>
  );
}
