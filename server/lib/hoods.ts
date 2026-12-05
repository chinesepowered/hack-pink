/** Static metadata for SF's 41 official analysis neighborhoods (names match DataSF exactly). */
export type HoodKind = 'residential' | 'downtown' | 'park' | 'island';

export interface HoodMeta {
  short: string; // map label
  kind: HoodKind;
  knownFor: string; // one friendly line for the card
  search: string; // unambiguous search phrase for Reddit / Google Maps / news
}

export const slugify = (name: string) =>
  name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const HOOD_META: Record<string, HoodMeta> = {
  'bayview-hunters-point': { short: 'Bayview', kind: 'residential', knownFor: 'Third Street, waterfront parks and a tight-knit community', search: 'Bayview Hunters Point San Francisco' },
  'bernal-heights': { short: 'Bernal', kind: 'residential', knownFor: 'Hilltop swings, Cortland Ave cafés and dog-walking views', search: 'Bernal Heights San Francisco' },
  'castro-upper-market': { short: 'Castro', kind: 'residential', knownFor: 'Rainbow crosswalks, the Castro Theatre and LGBTQ+ history', search: 'Castro San Francisco' },
  chinatown: { short: 'Chinatown', kind: 'residential', knownFor: 'Dim sum, lantern-lined alleys and the oldest Chinatown in North America', search: 'Chinatown San Francisco' },
  excelsior: { short: 'Excelsior', kind: 'residential', knownFor: 'Mission Street eats, family homes and a lot of fog-free days', search: 'Excelsior San Francisco' },
  'financial-district-south-beach': { short: 'FiDi', kind: 'downtown', knownFor: 'Office towers, the Ferry Building and Embarcadero runs', search: 'Financial District San Francisco' },
  'glen-park': { short: 'Glen Park', kind: 'residential', knownFor: 'A village feel, Glen Canyon trails and its own BART stop', search: 'Glen Park San Francisco' },
  'golden-gate-park': { short: 'GG Park', kind: 'park', knownFor: 'Bison, museums, gardens and Sunday car-free JFK', search: 'Golden Gate Park San Francisco' },
  'haight-ashbury': { short: 'Haight', kind: 'residential', knownFor: 'Vintage shops, Victorians and Summer of Love lore', search: 'Haight Ashbury San Francisco' },
  'hayes-valley': { short: 'Hayes', kind: 'residential', knownFor: 'Boutiques, Patricia’s Green and pre-symphony cocktails', search: 'Hayes Valley San Francisco' },
  'inner-richmond': { short: 'Inner Rich', kind: 'residential', knownFor: 'Clement Street dumplings, bakeries and bookstores', search: 'Inner Richmond San Francisco' },
  'inner-sunset': { short: 'Inner Sunset', kind: 'residential', knownFor: 'Irving Street eats next to Golden Gate Park and UCSF', search: 'Inner Sunset San Francisco' },
  japantown: { short: 'Japantown', kind: 'residential', knownFor: 'Ramen, the Peace Pagoda and Japan Center malls', search: 'Japantown San Francisco' },
  lakeshore: { short: 'Lakeshore', kind: 'residential', knownFor: 'Lake Merced loops, SF State and Stonestown', search: 'Lakeshore Lake Merced San Francisco' },
  'lincoln-park': { short: 'Lincoln Park', kind: 'park', knownFor: 'The Legion of Honor, Lands End trail and a golf course', search: 'Lincoln Park Lands End San Francisco' },
  'lone-mountain-usf': { short: 'USF', kind: 'residential', knownFor: 'The USF campus and quiet hillside streets', search: 'Lone Mountain USF San Francisco' },
  marina: { short: 'Marina', kind: 'residential', knownFor: 'Chestnut Street brunch, Crissy Field and bay views', search: 'Marina District San Francisco' },
  'mclaren-park': { short: 'McLaren', kind: 'park', knownFor: 'SF’s second-largest park, trails and the Jerry Garcia Amphitheater', search: 'McLaren Park San Francisco' },
  mission: { short: 'Mission', kind: 'residential', knownFor: 'Murals, taquerias, Dolores Park and late nights', search: 'Mission District San Francisco' },
  'mission-bay': { short: 'Mission Bay', kind: 'residential', knownFor: 'New towers, Chase Center, UCSF and Oracle Park nearby', search: 'Mission Bay San Francisco' },
  'nob-hill': { short: 'Nob Hill', kind: 'residential', knownFor: 'Cable cars, Grace Cathedral and grand old hotels', search: 'Nob Hill San Francisco' },
  'noe-valley': { short: 'Noe', kind: 'residential', knownFor: '24th Street cafés, strollers and sunny weather', search: 'Noe Valley San Francisco' },
  'north-beach': { short: 'North Beach', kind: 'residential', knownFor: 'Italian cafés, City Lights books and bar-hopping', search: 'North Beach San Francisco' },
  'oceanview-merced-ingleside': { short: 'OMI', kind: 'residential', knownFor: 'Family homes, Ocean Avenue and quiet blocks', search: 'Oceanview Merced Ingleside San Francisco' },
  'outer-mission': { short: 'Outer Mission', kind: 'residential', knownFor: 'Mission Street shops and Crocker-Amazon fields', search: 'Outer Mission San Francisco' },
  'outer-richmond': { short: 'Outer Rich', kind: 'residential', knownFor: 'Fog, Ocean Beach, Sutro Baths and great dim sum', search: 'Outer Richmond San Francisco' },
  'pacific-heights': { short: 'Pac Heights', kind: 'residential', knownFor: 'Mansions, Fillmore Street shopping and Alta Plaza views', search: 'Pacific Heights San Francisco' },
  portola: { short: 'Portola', kind: 'residential', knownFor: 'The Garden District, San Bruno Ave and community vibes', search: 'Portola San Francisco' },
  'potrero-hill': { short: 'Potrero', kind: 'residential', knownFor: 'Sunny hills, skyline views and 18th Street spots', search: 'Potrero Hill San Francisco' },
  presidio: { short: 'Presidio', kind: 'park', knownFor: 'Forest trails, Golden Gate views and Tunnel Tops', search: 'Presidio San Francisco' },
  'presidio-heights': { short: 'Presidio Hts', kind: 'residential', knownFor: 'Sacramento Street boutiques and very quiet blocks', search: 'Presidio Heights San Francisco' },
  'russian-hill': { short: 'Russian Hill', kind: 'residential', knownFor: 'Lombard Street’s curves, Polk Street bars and views', search: 'Russian Hill San Francisco' },
  seacliff: { short: 'Seacliff', kind: 'residential', knownFor: 'Baker Beach, China Beach and cliffside homes', search: 'Seacliff San Francisco' },
  'south-of-market': { short: 'SoMa', kind: 'downtown', knownFor: 'Startups, museums, nightclubs and Yerba Buena', search: 'SoMa South of Market San Francisco' },
  'sunset-parkside': { short: 'Sunset', kind: 'residential', knownFor: 'Fog, Ocean Beach, Noriega eats and long quiet avenues', search: 'Outer Sunset San Francisco' },
  tenderloin: { short: 'TL', kind: 'downtown', knownFor: 'Theaters, Little Saigon pho and a lot of grit', search: 'Tenderloin San Francisco' },
  'treasure-island': { short: 'Treasure Is.', kind: 'island', knownFor: 'Skyline views, flea markets and island living', search: 'Treasure Island San Francisco' },
  'twin-peaks': { short: 'Twin Peaks', kind: 'residential', knownFor: 'The best panorama in the city and winding streets', search: 'Twin Peaks San Francisco' },
  'visitacion-valley': { short: 'Vis Valley', kind: 'residential', knownFor: 'Leland Avenue, Candlestick views and family homes', search: 'Visitacion Valley San Francisco' },
  'west-of-twin-peaks': { short: 'W Twin Peaks', kind: 'residential', knownFor: 'St. Francis Wood, West Portal and leafy calm', search: 'West Portal San Francisco' },
  'western-addition': { short: 'W Addition', kind: 'residential', knownFor: 'The Painted Ladies, Fillmore jazz and Alamo Square', search: 'Western Addition Fillmore San Francisco' },
};

/** Residents per neighborhood: ACS 5-year estimates as published by SFDPH on DataSF (tpyr-dvnc). */
export const HOOD_POP: Record<string, number> = {
  'bayview-hunters-point': 38480, 'bernal-heights': 26149, 'castro-upper-market': 23138, chinatown: 14310,
  excelsior: 40980, 'financial-district-south-beach': 22963, 'glen-park': 8654, 'golden-gate-park': 32,
  'haight-ashbury': 19181, 'hayes-valley': 19818, 'inner-richmond': 22753, 'inner-sunset': 28551,
  japantown: 3624, lakeshore: 14368, 'lincoln-park': 185, 'lone-mountain-usf': 17350, marina: 25186,
  'mclaren-park': 153, mission: 58424, 'mission-bay': 13330, 'nob-hill': 26247, 'noe-valley': 22628,
  'north-beach': 11934, 'oceanview-merced-ingleside': 27335, 'outer-mission': 24646, 'outer-richmond': 45745,
  'pacific-heights': 23953, portola: 16243, 'potrero-hill': 14845, presidio: 4073, 'presidio-heights': 10445,
  'russian-hill': 18237, seacliff: 2416, 'south-of-market': 25132, 'sunset-parkside': 81639, tenderloin: 29726,
  'treasure-island': 3184, 'twin-peaks': 8068, 'visitacion-valley': 19875, 'west-of-twin-peaks': 38485,
  'western-addition': 22299,
};
