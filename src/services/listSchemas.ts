import { z } from 'zod';
import { paginationDefaults } from '../constants/pagination';

export const pageNumberSchema = (maximum: number, fallback: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value),
    z.number().int().min(1).max(maximum).default(fallback),
  );
export const paginationFields = {
  page: pageNumberSchema(paginationDefaults.maxPage, paginationDefaults.page),
  pageSize: pageNumberSchema(paginationDefaults.maxPageSize, paginationDefaults.pageSize),
};
