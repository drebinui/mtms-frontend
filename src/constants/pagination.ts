export const paginationDefaults = {
  page: 1,
  pageSize: 20,
  maxPage: 1_000_000,
  maxPageSize: 100,
} as const;
export const pageSizeOptions = [20, 50, 100];
