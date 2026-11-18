import { createContext } from 'react';
import type { ShipmentsService } from '../interfaces/shipments';

export const ShipmentsContext = createContext<ShipmentsService | null>(null);
