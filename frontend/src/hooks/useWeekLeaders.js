// The week just played's top scorers at each position (the Player Dashboard and the home
// page's Week N leaders). One query key for both, so the second page is a cache hit.
import { useQuery } from "@tanstack/react-query";
import { getWeekLeaders } from "../services/stats";

export function useWeekLeaders(scoring, { limit = 10 } = {}) {
  return useQuery({
    queryKey: ["week-leaders", scoring],
    queryFn: () => getWeekLeaders({ scoring, limit }),
  });
}
