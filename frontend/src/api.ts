import type { Dashboard } from "./types";

export type HomeLocation =
  | { mode: "city"; city: string }
  | { mode: "coords"; lat: number; lon: number };

export async function fetchDashboard(location: HomeLocation = { mode: "city", city: "Shanghai" }): Promise<Dashboard> {
  const params = new URLSearchParams();
  if (location.mode === "coords") {
    params.set("lat", String(location.lat));
    params.set("lon", String(location.lon));
  } else {
    params.set("city", location.city);
  }

  const response = await fetch(`/api/dashboard?${params.toString()}`);
  if (!response.ok) {
    throw new Error("dashboard request failed");
  }
  return response.json();
}
