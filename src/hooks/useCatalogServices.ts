import { useContext } from 'react';
import { CatalogContext } from '../app/catalogContext';

export function useCatalogServices() {
  const services = useContext(CatalogContext);
  if (!services) throw new Error('Catalog services provider is required.');
  return services;
}
