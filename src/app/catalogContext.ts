import { createContext } from 'react';
import type { CatalogServices } from '../interfaces/catalog';

export const CatalogContext = createContext<CatalogServices | null>(null);
