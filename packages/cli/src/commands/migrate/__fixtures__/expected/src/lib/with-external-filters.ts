import type { CrudConfig, ListQueryParams } from "@telamonjs/ui";
import type { TimelineItem } from "@telamonjs/ui/business";

export type Item = TimelineItem;

/** Same CrudConfig, with filters the list does not own merged into every query. */
export function withExternalFilters<T>(config: CrudConfig<T>, filters: Record<string, unknown>): CrudConfig<T> {
  return {
    ...config,
    query: {
      ...config.query,
      queryFn: (params: ListQueryParams) =>
        config.query.queryFn({ ...params, filters: { ...params.filters, ...filters } }),
    },
  };
}
