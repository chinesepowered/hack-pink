/**
 * The 41 official San Francisco analysis neighborhoods, self-contained so this package never imports
 * from the app or the API. `datasf` must match DataSF's `analysis_neighborhood` exactly; `search` is
 * what people actually type.
 */
export interface Hood {
  id: string;
  datasf: string;
  search: string;
}

export const HOODS: Hood[] = [
  { id: 'bayview-hunters-point', datasf: 'Bayview Hunters Point', search: 'Bayview Hunters Point' },
  { id: 'bernal-heights', datasf: 'Bernal Heights', search: 'Bernal Heights' },
  { id: 'castro-upper-market', datasf: 'Castro/Upper Market', search: 'the Castro' },
  { id: 'chinatown', datasf: 'Chinatown', search: 'Chinatown San Francisco' },
  { id: 'excelsior', datasf: 'Excelsior', search: 'Excelsior District' },
  { id: 'financial-district-south-beach', datasf: 'Financial District/South Beach', search: 'Financial District and South Beach' },
  { id: 'glen-park', datasf: 'Glen Park', search: 'Glen Park' },
  { id: 'golden-gate-park', datasf: 'Golden Gate Park', search: 'Golden Gate Park' },
  { id: 'haight-ashbury', datasf: 'Haight Ashbury', search: 'Haight-Ashbury' },
  { id: 'hayes-valley', datasf: 'Hayes Valley', search: 'Hayes Valley' },
  { id: 'inner-richmond', datasf: 'Inner Richmond', search: 'Inner Richmond' },
  { id: 'inner-sunset', datasf: 'Inner Sunset', search: 'Inner Sunset' },
  { id: 'japantown', datasf: 'Japantown', search: 'Japantown San Francisco' },
  { id: 'lakeshore', datasf: 'Lakeshore', search: 'Lake Merced / Lakeshore' },
  { id: 'lincoln-park', datasf: 'Lincoln Park', search: 'Lincoln Park and Lands End' },
  { id: 'lone-mountain-usf', datasf: 'Lone Mountain/USF', search: 'Lone Mountain / USF' },
  { id: 'marina', datasf: 'Marina', search: 'the Marina District' },
  { id: 'mclaren-park', datasf: 'McLaren Park', search: 'McLaren Park' },
  { id: 'mission', datasf: 'Mission', search: 'the Mission District' },
  { id: 'mission-bay', datasf: 'Mission Bay', search: 'Mission Bay' },
  { id: 'nob-hill', datasf: 'Nob Hill', search: 'Nob Hill' },
  { id: 'noe-valley', datasf: 'Noe Valley', search: 'Noe Valley' },
  { id: 'north-beach', datasf: 'North Beach', search: 'North Beach' },
  { id: 'oceanview-merced-ingleside', datasf: 'Oceanview/Merced/Ingleside', search: 'Oceanview, Merced and Ingleside (OMI)' },
  { id: 'outer-mission', datasf: 'Outer Mission', search: 'Outer Mission' },
  { id: 'outer-richmond', datasf: 'Outer Richmond', search: 'Outer Richmond' },
  { id: 'pacific-heights', datasf: 'Pacific Heights', search: 'Pacific Heights' },
  { id: 'portola', datasf: 'Portola', search: 'Portola District' },
  { id: 'potrero-hill', datasf: 'Potrero Hill', search: 'Potrero Hill' },
  { id: 'presidio', datasf: 'Presidio', search: 'the Presidio' },
  { id: 'presidio-heights', datasf: 'Presidio Heights', search: 'Presidio Heights' },
  { id: 'russian-hill', datasf: 'Russian Hill', search: 'Russian Hill' },
  { id: 'seacliff', datasf: 'Seacliff', search: 'Sea Cliff' },
  { id: 'south-of-market', datasf: 'South of Market', search: 'SoMa (South of Market)' },
  { id: 'sunset-parkside', datasf: 'Sunset/Parkside', search: 'the Sunset District and Parkside' },
  { id: 'tenderloin', datasf: 'Tenderloin', search: 'the Tenderloin' },
  { id: 'treasure-island', datasf: 'Treasure Island', search: 'Treasure Island San Francisco' },
  { id: 'twin-peaks', datasf: 'Twin Peaks', search: 'Twin Peaks San Francisco' },
  { id: 'visitacion-valley', datasf: 'Visitacion Valley', search: 'Visitacion Valley' },
  { id: 'west-of-twin-peaks', datasf: 'West of Twin Peaks', search: 'West Portal and West of Twin Peaks' },
  { id: 'western-addition', datasf: 'Western Addition', search: 'the Western Addition and Fillmore' },
];
