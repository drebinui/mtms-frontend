import { createContext } from 'react';
import type { LegsService } from '../interfaces/operations';
export const LegsContext = createContext<LegsService | null>(null);
