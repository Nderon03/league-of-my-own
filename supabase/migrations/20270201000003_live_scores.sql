-- The score as it stands while a game's on, shown on the cards. It never counts for points:
-- home_goals / away_goals (the 90-minute result) are only set at full time.
alter table lomo.matches
  add column live_home int check (live_home between 0 and 30),
  add column live_away int check (live_away between 0 and 30);
