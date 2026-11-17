import { useNavigate } from 'react-router';
import { StatusPage } from '../../components/status/StatusPage';
import { routes } from '../../constants/routes';
import { LanguageSelectContainer } from '../preferences/LanguageSelectContainer';
export function StatusContainer({ kind }: { kind: 'forbidden' | 'notFound' | 'error' }) {
  const navigate = useNavigate();
  return (
    <StatusPage
      kind={kind}
      languageControl={<LanguageSelectContainer id="status-language" compact />}
      onGoHome={() => {
        void navigate(routes.home);
      }}
    />
  );
}
