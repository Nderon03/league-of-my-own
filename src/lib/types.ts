/** LEAGUE OF MY OWN types: what the app reads from the `lomo` schema. */
export type CompId = 'PL' | 'CL';

/** What the app may read from profiles (push details are private). */
export const PROFILE_COLUMNS = 'id, display_name, username, name_set, is_admin, created_at, showcase, kit, crest, shirt_number, tagline, fav_team, card_art, card_pattern, card_effect, card_title';
export interface Profile {
  id: string; display_name: string; username: string; is_admin: boolean; name_set: boolean; showcase: string[]; created_at?: string;
  kit: string | null; crest: string | null; shirt_number: number | null; tagline: string | null; fav_team: number | null;
  card_art?: string | null; card_pattern?: string | null; card_effect?: string | null; card_title?: string | null;
}

export interface Competition {
  id: CompId; name: string; season: number; starts_on: string; ends_on: string; picks_lock_at: string;
  current_matchday: number | null; season_settled_at: string | null;
}
export interface Team { id: number; name: string; short_name: string; tla: string | null; primary_color: string; secondary_color: string }
export interface Player { id: number; name: string; team_id: number | null; position: string | null; nationality: string | null }
export interface Match {
  id: number; competition_id: CompId; season: number; matchday: number | null; stage: string; kickoff: string; status: string;
  home_team_id: number | null; away_team_id: number | null; home_goals: number | null; away_goals: number | null;
  /** the score as it stands while it's on */
  live_home?: number | null; live_away?: number | null;
  /** the real match clock ("68'", "45'+2'", "HT") from a live scoreboard, and when it was read */
  live_clock?: string | null; live_clock_at?: string | null;
  /** table positions before kick-off */
  home_rank?: number | null; away_rank?: number | null;
}
export interface Prediction { user_id: string; match_id: number; home: number; away: number; predicted_at: string; bold?: boolean }

export interface PickCategory { competition_id: CompId; key: string; label: string; kind: 'team' | 'player' | 'keeper'; slots: number; points: number; sort: number }
export interface SeasonPick { user_id: string; competition_id: CompId; category: string; slot: number; choice: number; picked_at: string }
export interface SeasonResult { competition_id: CompId; category: string; answers: number[]; settled_at: string }

export interface Group { id: string; name: string; invite_code: string; created_by: string; created_at: string }
export interface TableRow {
  user_id: string; display_name: string; username: string; points: number; match_points: number; season_points: number;
  exact: number; results: number; predicted: number;
}
