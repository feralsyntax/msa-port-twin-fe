import { useQuery } from '@tanstack/react-query';
import { vesselPositionsList } from '../../api/generated';
import type { VesselPosition } from '../../api/models';

export const useGetAllVesselPositions = (enabled = true) => {
  return useQuery({
    queryKey: ['vesselPositionsList', 'all'],
    queryFn: async ({ signal }) => {
      const positions: VesselPosition[] = [];
      let page = 1;

      while (true) {
        const response = await vesselPositionsList({ page }, undefined, signal);
        positions.push(...response.results);

        if (!response.next) break;
        page += 1;
      }

      return positions;
    },
    enabled,
    staleTime: 30_000,
  });
};
