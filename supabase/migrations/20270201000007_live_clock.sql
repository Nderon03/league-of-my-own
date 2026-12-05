-- The real match clock while a game's on ("68'", "45'+2'", "HT"), read from a live scoreboard by
-- the autopilot, and when it was read. The app only shows it while it's fresh, else just LIVE.
alter table lomo.matches
  add column if not exists live_clock text check (char_length(live_clock) <= 12),
  add column if not exists live_clock_at timestamptz;
