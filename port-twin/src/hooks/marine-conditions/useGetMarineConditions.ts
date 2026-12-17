import { keepPreviousData, useQuery } from '@tanstack/react-query';

import type { MarineConditionsListSource } from '../../api/models';
import { marineConditionsList } from '../../api/generated';

export const useGetMarineConditions = (
  page = 1,
  source?: MarineConditionsListSource,
  fetchAllPages = false,
  enabled = true,
) =>
  useQuery({
    queryKey: fetchAllPages
      ? ['marineConditionsList', 'all', { source }]
      : ['marineConditionsList', { page, source }],
    queryFn: async ({ signal }) => {
      const firstPage = await marineConditionsList({ page, source }, undefined, signal);

      if (!fetchAllPages) return firstPage;

      const results = [...firstPage.results];
      let nextPage = page + 1;
      let response = firstPage;

      while (response.next) {
        response = await marineConditionsList({ page: nextPage, source }, undefined, signal);
        results.push(...response.results);
        nextPage += 1;
      }

      return { ...firstPage, next: null, results };
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
