import { Button, Empty, Pagination as Pager, Select, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ApiErrorInfo, Carrier, Location, Pagination } from '../../interfaces/api';
import type { CatalogResource } from '../../interfaces/catalog';
import { ApiFeedback } from '../../shared/ui/ApiFeedback';

export interface ReferenceSelectProps {
  id?: string;
  value?: string;
  onChange?: (value: string | undefined) => void;
  disabled?: boolean;
  organizationId?: string;
  ariaLabel?: string;
}
interface Props extends ReferenceSelectProps {
  resource: CatalogResource;
  records: Array<Location | Carrier>;
  selected?: Location | Carrier;
  pagination?: Pagination;
  loading: boolean;
  error?: ApiErrorInfo | null;
  needsOrganization: boolean;
  onPage: (page: number) => void;
  onRetry: () => void;
}
export function ReferenceSelect({
  resource,
  records,
  selected,
  pagination,
  loading,
  error,
  needsOrganization,
  onPage,
  onRetry,
  id,
  value,
  onChange,
  disabled,
  ariaLabel,
}: Props) {
  const { t } = useTranslation('catalog');
  const label = (record: Location | Carrier) => {
    const summary =
      'type' in record
        ? `${record.name} · ${t(`locationTypes.${record.type}`)} · ${record.countryCode}${record.city ? ` · ${record.city}` : ''}${record.iataCode ? ` · ${record.iataCode}` : ''}`
        : `${record.name} · ${t(`modes.${record.transportMode}`)}`;
    return `${summary} · ${t(record.organizationId === null ? 'shared' : 'private')} · ${record.id}`;
  };
  const options = records.map((record) => ({ value: record.id, label: label(record) }));
  if (value && !options.some((option) => option.value === value))
    options.unshift({
      value,
      label: selected?.id === value ? label(selected) : t('unknownReference', { id: value }),
    });
  return (
    <div className="reference-select">
      <Select
        getPopupContainer={(trigger) => trigger.parentElement ?? trigger}
        id={id}
        value={value}
        onChange={onChange}
        options={options}
        allowClear
        showSearch={false}
        disabled={disabled || needsOrganization}
        loading={loading}
        aria-label={ariaLabel ?? t(`${resource}.select`)}
        placeholder={t(`${resource}.select`)}
        notFoundContent={
          loading ? (
            <Spin size="small" />
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('empty')} />
          )
        }
        popupRender={(menu) => (
          <>
            {menu}
            {pagination && (
              <div
                className="reference-pagination"
                onMouseDown={(event) => {
                  if ((event.target as HTMLElement).tagName !== 'INPUT') event.preventDefault();
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Tab' && event.key !== 'Escape') event.stopPropagation();
                  if (event.key === 'Enter') event.preventDefault();
                }}
              >
                <Pager
                  simple
                  current={pagination.page}
                  pageSize={pagination.pageSize}
                  total={pagination.total}
                  showSizeChanger={false}
                  onChange={onPage}
                />
              </div>
            )}
          </>
        )}
      />
      {needsOrganization && <p>{t('selectOrganization')}</p>}
      <ApiFeedback error={error} />
      {error && (
        <Button size="small" onClick={onRetry}>
          {t('common:retry')}
        </Button>
      )}
    </div>
  );
}
