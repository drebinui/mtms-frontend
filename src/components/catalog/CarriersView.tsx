import { Tag } from 'antd';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { Carrier } from '../../interfaces/api';
import { CatalogOwnership, CatalogPage } from './CatalogPage';

type Props = Omit<ComponentProps<typeof CatalogPage<Carrier>>, 'resource' | 'columns'> & {
  global: boolean;
};
export function CarriersView({ global, ...props }: Props) {
  const { t } = useTranslation('catalog');
  return (
    <CatalogPage<Carrier>
      {...props}
      resource="carriers"
      columns={[
        {
          title: t('name'),
          dataIndex: 'name',
          key: 'name',
          render: (name: string, record) => (
            <div>
              <strong>{name}</strong>
              <span className="catalog-record-id">{record.id}</span>
            </div>
          ),
        },
        {
          title: t('transportMode'),
          dataIndex: 'transportMode',
          key: 'transportMode',
          render: (value: Carrier['transportMode']) => (
            <Tag color={value === 'AIR' ? 'blue' : 'default'}>{t(`modes.${value}`)}</Tag>
          ),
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
