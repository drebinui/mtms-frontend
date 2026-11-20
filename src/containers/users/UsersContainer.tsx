import { useState } from 'react';
import { Alert } from 'antd';
import { Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../hooks/useSession';
import { useListFilters } from '../../hooks/useListFilters';
import { useUsers } from '../../queries/userQueries';
import { userFiltersSchema } from '../../services/userSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { capabilitiesFor } from '../../shared/permissions';
import { useTimeZone } from '../../shared/dates/time-zone';
import { fieldRule } from '../../utils/formValidation';
import { paginationDefaults } from '../../constants/pagination';
import { routes } from '../../constants/routes';
import type { ManagedUser, UserFilters as Filters } from '../../interfaces/api';
import { UserListView } from '../../components/users/UserListView';
import { UserFilters } from '../../components/users/UserFilters';
import { TimeZoneSelectContainer } from '../preferences/TimeZoneSelectContainer';
import { UserCreateContainer } from './UserCreateContainer';
const defaults = { page: paginationDefaults.page, pageSize: paginationDefaults.pageSize };
export default function UsersContainer() {
  const { user } = useSession();
  return user && capabilitiesFor(user).canManageUsers ? (
    <Users key={`${user.id}:${user.organizationId}:${user.role}`} />
  ) : (
    <Navigate to={routes.forbidden} replace />
  );
}
function Users() {
  const { user } = useSession();
  const { t } = useTranslation('users');
  const global = capabilitiesFor(user).isGlobalAdmin;
  const { timeZone } = useTimeZone();
  const { params, setFilters } = useListFilters(userFiltersSchema, global);
  const query = useUsers(params);
  const error = query.error ? normalizeApiError(query.error) : null;
  const denied = error?.status === 401 || error?.status === 403;
  const [creation, setCreation] = useState<{ organizationId?: string } | null>(null);
  const [saved, setSaved] = useState<ManagedUser | null>(null);
  const rules = {
    organizationId: fieldRule(userFiltersSchema.shape.organizationId, t),
    email: fieldRule(userFiltersSchema.shape.email, t),
  };
  const apply = (values: Filters) => {
    const parsed = userFiltersSchema.safeParse({
      ...values,
      page: 1,
      pageSize: params?.pageSize ?? paginationDefaults.pageSize,
    });
    if (parsed.success) setFilters(parsed.data);
  };
  return (
    <UserListView
      users={denied ? [] : (query.data?.users ?? [])}
      pagination={denied ? undefined : query.data?.pagination}
      loading={query.isFetching}
      invalidFilters={!params}
      error={error}
      global={global}
      organizationId={global ? params?.organizationId : user?.organizationId}
      canCreate={!denied && !!params}
      timeZone={timeZone}
      zoneControl={<TimeZoneSelectContainer />}
      filters={
        <UserFilters
          values={params ?? defaults}
          global={global}
          rules={rules}
          onApply={apply}
          onReset={() => setFilters(defaults)}
        />
      }
      onCreate={() => {
        setSaved(null);
        setCreation({ organizationId: global ? params?.organizationId : undefined });
      }}
      onRefresh={() => {
        if (params) void query.refetch();
      }}
      onReset={() => setFilters(defaults)}
      onPage={(page, pageSize) =>
        setFilters({ ...params, page: pageSize === params?.pageSize ? page : 1, pageSize })
      }
      notice={
        saved && (
          <Alert
            type="success"
            showIcon
            message={t('created', { email: saved.email })}
            description={
              <>
                <span>{t('createdHelp')}</span>{' '}
                <span className="resource-id">{saved.organizationId}</span>
              </>
            }
          />
        )
      }
      editor={
        creation && (
          <UserCreateContainer
            initialOrganization={creation.organizationId}
            allowed={!denied}
            onClose={() => setCreation(null)}
            onSaved={(created) => {
              setCreation(null);
              setSaved(created);
            }}
          />
        )
      }
    />
  );
}
