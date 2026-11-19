import { useContext } from 'react';
import { LegsContext } from '../app/legsContext';
export function useLegsService() {
  const service = useContext(LegsContext);
  if (!service) throw new Error('Legs service provider is required.');
  return service;
}
