import { Tag } from 'antd';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { Location } from '../../interfaces/api';
import { CatalogOwnership, CatalogPage } from './CatalogPage';

type Props = Omit<ComponentProps<typeof CatalogPage<Location>>, 'resource' | 'columns'> & {
  global: boolean;
};
export function LocationsView({ global, ...props }: Props) {
  const { t, i18n } = useTranslation('catalog');
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 });
  return (
    <CatalogPage<Location>
      {...props}
      resource="locations"
      columns={[
        {
          title: t('name'),
          dataIndex: 'name',
          key: 'name',
          width: 240,
          render: (name: string, record) => (
            <div>
              <strong>{name}</strong>
              <span className="catalog-record-id">{record.id}</span>
            </div>
          ),
        },
        {
          title: t('type'),
          dataIndex: 'type',
          key: 'type',
          render: (value: Location['type']) => <Tag>{t(`locationTypes.${value}`)}</Tag>,
        },
        { title: t('countryCode'), dataIndex: 'countryCode', key: 'countryCode' },
        {
          title: t('city'),
          dataIndex: 'city',
          key: 'city',
          render: (value: string | null) => value ?? t('notProvided'),
        },
        {
          title: t('iataCode'),
          dataIndex: 'iataCode',
          key: 'iataCode',
          render: (value: string | null) => value ?? t('notProvided'),
        },
        {
          title: t('coordinates'),
          key: 'coordinates',
          render: (_, record) =>
            `${number.format(record.latitude)}, ${number.format(record.longitude)}`,
        },
        {
          title: t('visibility'),
          key: 'visibility',
          render: (_, record) => (
            <CatalogOwnership organizationId={record.organizationId} global={global} />
          ),
        },
      ]}
    />
  );
}
