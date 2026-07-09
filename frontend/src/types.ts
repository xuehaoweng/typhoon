export type RiskLevel = "low" | "watch" | "warning" | "high";

export interface City {
  key: string;
  name: string;
  lat: number;
  lon: number;
}

export interface StormPoint {
  time: string;
  lat: number;
  lon: number;
  type: string;
  pressure?: number | null;
  windSpeed?: number | null;
  moveSpeed?: number | null;
  moveDir?: string | null;
}

export interface Storm {
  id: string;
  name: string;
  isActive: boolean;
  current: StormPoint;
  track: StormPoint[];
  forecast: StormPoint[];
}

export interface Impact {
  distanceKm: number;
  closestDistanceKm: number;
  countdownHours: number;
  closestTime: string;
  level: RiskLevel;
}

export interface Dashboard {
  sampleMode: boolean;
  updatedAt: string;
  city: City;
  storm: Storm;
  impact: Impact;
  guidance: {
    headline: string;
    actions: string[];
  };
  cityWaves: Array<{
    city: string;
    level: RiskLevel;
    distanceKm: number;
    countdownHours: number;
  }>;
  news: Array<{
    id: string;
    title: string;
    body: string;
    source: string;
    publishedAt: string;
    url?: string | null;
  }>;
  emergencyContacts: Array<{
    label: string;
    phone: string;
  }>;
}
