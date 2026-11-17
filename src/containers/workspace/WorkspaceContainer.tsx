import { useEffect, useState } from 'react';
import { useSession } from '../../hooks/useSession';
import { useTimeZone } from '../../shared/dates/time-zone';
import { capabilitiesFor } from '../../shared/permissions';
import { WorkspaceView } from '../../components/workspace/WorkspaceView';
import { LanguageSelectContainer } from '../preferences/LanguageSelectContainer';
import { TimeZoneSelectContainer } from '../preferences/TimeZoneSelectContainer';
import { WORKSPACE_CLOCK_INTERVAL_MS } from '../../constants/preferences';
export default function WorkspaceContainer() {
  const { user } = useSession();
  const { timeZone } = useTimeZone();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), WORKSPACE_CLOCK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);
  if (!user) return null;
  return (
    <WorkspaceView
      user={user}
      capabilities={capabilitiesFor(user)}
      timeZone={timeZone}
      now={now}
      languageControl={<LanguageSelectContainer id="preferences-language" />}
      timeZoneControl={<TimeZoneSelectContainer />}
    />
  );
}
