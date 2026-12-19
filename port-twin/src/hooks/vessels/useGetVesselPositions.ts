import { useQuery } from '@tanstack/react-query';
import { vesselPositionsList } from '../../api/generated';
import type { VesselPosition } from '../../api/models';

export const useGetVesselPositions = (vesselId: string | undefined) => {
  return useQuery({
    queryKey: ['vesselsPositionsList', vesselId, 'all'],
    queryFn: async ({ signal }) => {
      if (!vesselId) return [];

      const positions: VesselPosition[] = [];
      let page = 1;

      while (true) {
        const response = await vesselPositionsList({ vessel: vesselId, page }, undefined, signal);

        positions.push(...response.results);

        if (!response.next) break;
        page += 1;
      }

      return positions;
    },
    enabled: Boolean(vesselId),
    staleTime: 30_000,
  });
};
