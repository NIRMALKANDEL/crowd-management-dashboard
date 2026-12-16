export type SecurityLevel = 'high' | 'medium' | 'low';

export interface Zone {
  zoneId: string;
  name: string;
  securityLevel: SecurityLevel | string;
}

export interface Site {
  siteId: string;
  name: string;
  timezone: string;
  country: string;
  city: string;
  zones: Zone[];
}

export interface TimeRange {
  fromUtc: number;
  toUtc: number;
}

export interface DwellResult {
  avgDwellMinutes: number;
  dwellRecords: number;
}

export interface OccupancyPoint {
  t: number;
  value: number;
}

export interface DemographicPoint {
  t: number;
  male: number;
  female: number;
}

export interface EntryRecord {
  personId: string;
  personName: string;
  gender?: string | null;
  zoneId: string;
  zoneName: string;
  severity: string;
  entryUtc: number;
  entryLocal: string;
  exitUtc: number | null;
  exitLocal: string | null;
  dwellMinutes: number | null;
}

export interface EntriesPage {
  siteId: string;
  totalRecords: number;
  totalPages: number;
  pageNumber: number;
  pageSize: number;
  records: EntryRecord[];
}

export interface Api {
  login(email: string, password: string): Promise<string>;
  sites(): Promise<Site[]>;
  footfall(siteId: string, range: TimeRange): Promise<number>;
  dwell(siteId: string, range: TimeRange): Promise<DwellResult>;
  occupancy(siteId: string, range: TimeRange): Promise<OccupancyPoint[]>;
  demographics(siteId: string, range: TimeRange): Promise<DemographicPoint[]>;
  entries(siteId: string, range: TimeRange, pageNumber: number, pageSize: number): Promise<EntriesPage>;
}

export interface AlertEvent {
  id: string;
  t: number;
  action: 'entry' | 'exit' | string;
  siteId?: string;
  siteName?: string;
  zoneId?: string;
  zoneName?: string;
  severity: 'high' | 'medium' | 'low' | string;
  personName?: string;
}

export interface LiveUpdate {
  siteId?: string;
  zoneId?: string;
  zoneName?: string;
  value: number;
  /** true when the value is a whole-site total rather than one zone */
  siteLevel: boolean;
  t: number;
}
