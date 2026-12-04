/**
 * Club colours for the split match cards: the home shirt colour on the left, the away team's on the
 * right. Hand-picked for every Premier League club and the regular Champions League sides (by
 * football-data.org team id); anyone else gets colours worked out from their listed club colours
 * ("Claret / Sky Blue").
 */
export interface Colours { primary: string; secondary: string }

export const CLUB_COLOURS: Record<number, Colours & { name: string }> = {
  // Premier League
  57: { name: 'Arsenal', primary: '#EF0107', secondary: '#FFFFFF' },
  58: { name: 'Aston Villa', primary: '#670E36', secondary: '#95BFE5' },
  61: { name: 'Chelsea', primary: '#034694', secondary: '#FFFFFF' },
  62: { name: 'Everton', primary: '#003399', secondary: '#FFFFFF' },
  63: { name: 'Fulham', primary: '#FFFFFF', secondary: '#000000' },
  64: { name: 'Liverpool', primary: '#C8102E', secondary: '#F6EB61' },
  65: { name: 'Man City', primary: '#6CABDD', secondary: '#1C2C5B' },
  66: { name: 'Man United', primary: '#DA291C', secondary: '#FBE122' },
  67: { name: 'Newcastle', primary: '#241F20', secondary: '#FFFFFF' },
  71: { name: 'Sunderland', primary: '#EB172B', secondary: '#FFFFFF' },
  73: { name: 'Tottenham', primary: '#FFFFFF', secondary: '#132257' },
  76: { name: 'Wolves', primary: '#FDB913', secondary: '#231F20' },
  328: { name: 'Burnley', primary: '#6C1D45', secondary: '#99D6EA' },
  322: { name: 'Hull City', primary: '#F5A12D', secondary: '#000000' },
  338: { name: 'Leicester', primary: '#003090', secondary: '#FDBE11' },
  340: { name: 'Southampton', primary: '#D71920', secondary: '#FFFFFF' },
  341: { name: 'Leeds United', primary: '#FFFFFF', secondary: '#1D428A' },
  349: { name: 'Ipswich Town', primary: '#3A64A3', secondary: '#FFFFFF' },
  351: { name: 'Nottingham Forest', primary: '#DD0000', secondary: '#FFFFFF' },
  354: { name: 'Crystal Palace', primary: '#1B458F', secondary: '#C4122E' },
  356: { name: 'Sheffield United', primary: '#EE2737', secondary: '#FFFFFF' },
  389: { name: 'Luton', primary: '#F78F1E', secondary: '#002D62' },
  397: { name: 'Brighton', primary: '#0057B8', secondary: '#FFFFFF' },
  402: { name: 'Brentford', primary: '#E30613', secondary: '#FFFFFF' },
  563: { name: 'West Ham', primary: '#7A263A', secondary: '#1BB1E7' },
  1044: { name: 'Bournemouth', primary: '#DA291C', secondary: '#000000' },
  1076: { name: 'Coventry City', primary: '#59CBE8', secondary: '#FFFFFF' },
  // Champions League regulars
  4: { name: 'Dortmund', primary: '#FDE100', secondary: '#000000' },
  5: { name: 'Bayern', primary: '#DC052D', secondary: '#FFFFFF' },
  3: { name: 'Leverkusen', primary: '#E32221', secondary: '#000000' },
  10: { name: 'Stuttgart', primary: '#FFFFFF', secondary: '#E32219' },
  78: { name: 'Atlético', primary: '#CB3524', secondary: '#FFFFFF' },
  81: { name: 'Barcelona', primary: '#A50044', secondary: '#004D98' },
  86: { name: 'Real Madrid', primary: '#FFFFFF', secondary: '#FEBE10' },
  90: { name: 'Real Betis', primary: '#00954C', secondary: '#FFFFFF' },
  94: { name: 'Villarreal', primary: '#FFE667', secondary: '#005187' },
  92: { name: 'Real Sociedad', primary: '#0067B1', secondary: '#FFFFFF' },
  559: { name: 'Sevilla', primary: '#D4021D', secondary: '#FFFFFF' },
  77: { name: 'Athletic Club', primary: '#EE2523', secondary: '#FFFFFF' },
  98: { name: 'AC Milan', primary: '#FB090B', secondary: '#000000' },
  100: { name: 'Roma', primary: '#8E1F2F', secondary: '#F0BC42' },
  102: { name: 'Atalanta', primary: '#1E71B8', secondary: '#000000' },
  108: { name: 'Inter', primary: '#0068A8', secondary: '#000000' },
  109: { name: 'Juventus', primary: '#FFFFFF', secondary: '#000000' },
  113: { name: 'Napoli', primary: '#12A0D7', secondary: '#FFFFFF' },
  110: { name: 'Lazio', primary: '#87D8F7', secondary: '#FFFFFF' },
  498: { name: 'Sporting CP', primary: '#008057', secondary: '#FFFFFF' },
  503: { name: 'Porto', primary: '#003F87', secondary: '#FFFFFF' },
  1903: { name: 'Benfica', primary: '#E83030', secondary: '#FFFFFF' },
  521: { name: 'Lille', primary: '#E01E13', secondary: '#20325F' },
  524: { name: 'PSG', primary: '#004170', secondary: '#DA291C' },
  516: { name: 'Marseille', primary: '#2FAEE0', secondary: '#FFFFFF' },
  548: { name: 'Monaco', primary: '#E51B22', secondary: '#FFFFFF' },
  546: { name: 'Lens', primary: '#FFD100', secondary: '#E30613' },
  610: { name: 'Galatasaray', primary: '#A90432', secondary: '#FDB912' },
  613: { name: 'Fenerbahçe', primary: '#FFED00', secondary: '#163C8E' },
  674: { name: 'PSV', primary: '#ED1C24', secondary: '#FFFFFF' },
  675: { name: 'Feyenoord', primary: '#E2001A', secondary: '#FFFFFF' },
  678: { name: 'Ajax', primary: '#FFFFFF', secondary: '#D2122E' },
  721: { name: 'RB Leipzig', primary: '#FFFFFF', secondary: '#DD0741' },
  851: { name: 'Club Brugge', primary: '#0E5DAB', secondary: '#000000' },
  930: { name: 'Slavia Praha', primary: '#E2001A', secondary: '#FFFFFF' },
  1887: { name: 'Shakhtar', primary: '#F37021', secondary: '#000000' },
  1899: { name: 'AEK', primary: '#FFD600', secondary: '#000000' },
  2016: { name: 'LASK', primary: '#000000', secondary: '#FFFFFF' },
  5720: { name: 'Viking', primary: '#0B2E63', secondary: '#FFFFFF' },
  5721: { name: 'Bodø/Glimt', primary: '#FFE200', secondary: '#000000' },
  7397: { name: 'Como', primary: '#1E4D9B', secondary: '#FFFFFF' },
  7509: { name: 'Slovan Bratislava', primary: '#5BC2E7', secondary: '#FFFFFF' },
  732: { name: 'Celtic', primary: '#008000', secondary: '#FFFFFF' },
};

const NAMED: Record<string, string> = {
  red: '#D7191C', white: '#FFFFFF', black: '#111111', blue: '#1F4E9C', 'royal blue': '#1F4E9C', 'navy blue': '#1B2A4A',
  'dark blue': '#16285A', 'sky blue': '#6CABDD', 'light blue': '#5BC2E7', claret: '#7A263A', maroon: '#7B1E2B',
  yellow: '#FFD100', gold: '#D4AF37', orange: '#F37021', green: '#008A3E', 'dark green': '#00572E', purple: '#5B2A86',
  violet: '#5B2A86', grey: '#8A8D8F', gray: '#8A8D8F', silver: '#C0C0C0', amber: '#FFBF00', pink: '#EC6BA9', brown: '#6B3E26',
};

/** "Claret / Sky Blue" → hex colours; a neutral pair if nothing's recognised. */
export function parseClubColours(s: string | null | undefined): Colours {
  const parts = (s ?? '').toLowerCase().split('/').map((x) => x.trim()).map((x) => NAMED[x] ?? NAMED[x.split(' ').at(-1) ?? '']).filter(Boolean);
  return { primary: parts[0] ?? '#3D195B', secondary: parts.find((p) => p !== parts[0]) ?? (parts[0] === '#FFFFFF' ? '#111111' : '#FFFFFF') };
}

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ');
/** The same club? Some word (4+ letters) of the hand-picked name appears in the feed's name. */
export const sameClub = (ours: string, theirs: string) => fold(ours).split(/\s+/).filter((w) => w.length >= 4).some((w) => fold(theirs).includes(w));

/** Hand-picked colours when the id AND name agree, else worked out from the listed club colours. */
export function coloursFor(id: number, names: string[], listed?: string | null): Colours {
  const c = CLUB_COLOURS[id];
  if (c && names.some((n) => sameClub(c.name, n))) return { primary: c.primary, secondary: c.secondary };
  return parseClubColours(listed);
}

/** Readable text on a colour: dark on light shirts, white on dark ones. */
export function inkOn(hex: string): '#111111' | '#FFFFFF' {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111111' : '#FFFFFF';
}
