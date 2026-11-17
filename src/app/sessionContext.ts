import { createContext } from 'react';
import type { SessionManager } from '../services/sessionService';
export const SessionContext = createContext<SessionManager | null>(null);
