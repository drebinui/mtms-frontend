import { useContext } from 'react';
import { ShipmentsContext } from '../app/shipmentsContext';

export function useShipmentsService() {
  const service = useContext(ShipmentsContext);
  if (!service) throw new Error('Shipments service provider is required.');
  return service;
}
