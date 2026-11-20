import { useEffect, useRef, useState } from 'react';
import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import { useSession } from '../../hooks/useSession';
import { useCreateUser } from '../../queries/userQueries';
import { userSchemaFor } from '../../services/userSchemas';
import { normalizeApiError } from '../../services/apiErrors';
import { fieldRule } from '../../utils/formValidation';
import { capabilitiesFor } from '../../shared/permissions';
import { companyUserRoles, userRoles } from '../../constants/users';
import type { ApiErrorInfo, CreateUser, ManagedUser } from '../../interfaces/api';
import { UserCreateForm } from '../../components/users/UserCreateForm';
interface Props {
  initialOrganization?: string;
  allowed: boolean;
  onClose: () => void;
  onSaved: (user: ManagedUser) => void;
}
export function UserCreateContainer({ initialOrganization, allowed, onClose, onSaved }: Props) {
  const { user, manager } = useSession();
  const { t } = useTranslation();
  const global = capabilitiesFor(user).isGlobalAdmin;
  const [form] = Form.useForm<CreateUser>();
  const create = useCreateUser();
  const schema = userSchemaFor(global);
  const rules = Object.fromEntries(
    Object.entries(schema.shape).map(([key, value]) => [key, fieldRule(value, t)]),
  );
  const pending = useRef(false);
  const active = useRef(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiErrorInfo | null>(null);
  const [openedGeneration] = useState(manager.getGeneration);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const submit = async (values: CreateUser) => {
    if (pending.current || !allowed || !active.current) return;
    const parsed = schema.safeParse(values);
    if (!parsed.success) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const generation = manager.getGeneration();
      if (generation !== openedGeneration) return;
      const created = await create(parsed.data);
      if (active.current) form.resetFields(['password']);
      if (active.current && generation === manager.getGeneration()) onSaved(created);
    } catch (error) {
      if (active.current) setError(normalizeApiError(error));
    } finally {
      pending.current = false;
      if (active.current) setBusy(false);
    }
  };
  return (
    <UserCreateForm
      form={form}
      global={global}
      owner={user?.organizationId ?? ''}
      initialOwner={global ? initialOrganization : undefined}
      roles={global ? userRoles : companyUserRoles}
      rules={rules}
      busy={busy}
      allowed={allowed}
      error={error}
      onSubmit={submit}
      onClose={() => {
        if (!pending.current) onClose();
      }}
    />
  );
}
