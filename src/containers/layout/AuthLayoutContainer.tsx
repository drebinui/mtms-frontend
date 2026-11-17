import { Outlet } from 'react-router';
import AuthLayout from '../../components/layout/AuthLayout';
import { LanguageSelectContainer } from '../preferences/LanguageSelectContainer';
export default function AuthLayoutContainer() {
  return (
    <AuthLayout languageControl={<LanguageSelectContainer id="auth-language" compact />}>
      <Outlet />
    </AuthLayout>
  );
}
