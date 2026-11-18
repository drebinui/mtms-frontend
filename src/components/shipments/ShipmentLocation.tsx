import { useTranslation } from 'react-i18next';
import type { Location } from '../../interfaces/api';

export function ShipmentLocation({ id, location }: { id: string; location?: Location }) {
  const { t } = useTranslation('shipments');
  return location ? (
    <span>
      {location.name}
      {location.iataCode ? ` (${location.iataCode})` : ''}
    </span>
  ) : (
    <span className="resource-id" title={t('unresolvedLocation')}>
      {id}
    </span>
  );
}
