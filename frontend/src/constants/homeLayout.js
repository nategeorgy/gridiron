// How the home page is arranged (December 2026, Nate's round 3 layout in the Mix look, as
// refined in round 7).
//
// Picked from the round 3 mockups (https://claude.ai/artifact/XFiYzvC88VwmC4V3L8PQa3,
// option 6, Mix), then round 6's option A with round 7's picks
// (https://claude.ai/artifact/DRwD4AyCTBfSStcEZur6j5). Top to bottom:
//
//   1. a score ticker that moves: the week just played's finals, then the coming week's slate;
//   2. "Find a player": one big search box and a row of popular players;
//   3. "Season leaders": four leader cards (Fantasy, Receiving, Running backs, Teams), each
//      spotlighting its leader, with tabs for what it ranks;
//   4. the watchlist, only when signed in with someone starred;
//   5. "Week N leaders": the top three at each position as headshot cards;
//   6. Head to Head beside Weekly Finishes;
//   7. "Week N+1 preview": Matchups beside the Shootout Meter;
//   8. "Explore the data": a card per tool.
//
// Every card that opens something lifts slightly under the pointer, and nothing follows
// the cursor across a card (Nate passed on that). In the two-column bands each column
// stretches to the taller one, and Weekly Finishes and Matchups fill the difference with
// more rows. The cards earlier layouts used and this one does not (the Highlighted Viz of
// the Week, the featured game's touches and possessions, the Record Book, the Rank Race,
// the old Head to Head, Weekly Finishes grid, slate and Shootout Meter) stay in
// components/home/.
export const HOME_LAYOUT = {
  sections: ["ticker", "search", "glance", "myPlayers", "leaders", "season", "preview", "explore"],
  glance: ["fantasyLeaders", "receivingLeaders", "rushingLeaders", "teamLeaders"],
};
