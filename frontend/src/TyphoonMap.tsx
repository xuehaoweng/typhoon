import AMapLoader from "@amap/amap-jsapi-loader";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import type { City, Storm } from "./types";

declare global {
  interface Window {
    _AMapSecurityConfig?: {
      securityJsCode?: string;
      serviceHost?: string;
    };
  }
}

type AMapNamespace = {
  Map: new (container: HTMLDivElement, options: Record<string, unknown>) => AMapInstance;
  Marker: new (options: Record<string, unknown>) => AMapMarker;
  Polyline: new (options: Record<string, unknown>) => AMapOverlay;
  Circle: new (options: Record<string, unknown>) => AMapOverlay;
  Pixel: new (x: number, y: number) => unknown;
};

type AMapInstance = {
  add: (overlay: AMapOverlay | AMapOverlay[]) => void;
  remove: (overlay: AMapOverlay | AMapOverlay[]) => void;
  setFitView: (overlays?: AMapOverlay[], immediately?: boolean, padding?: number[]) => void;
  destroy: () => void;
};

type AMapOverlay = {
  show?: () => void;
  hide?: () => void;
};

type AMapMarker = AMapOverlay & {
  setPosition: (position: [number, number]) => void;
};

export type MapLayerMode = "standard" | "light";

export type MapToolState = {
  layer: MapLayerMode;
  measure: boolean;
  radar: boolean;
  path: boolean;
};

const WARNING_24H: Array<[number, number]> = [
  [127, 34],
  [127, 22],
  [119, 18],
  [119, 11],
  [113, 4.5]
];

const WARNING_48H: Array<[number, number]> = [
  [132, 34],
  [132, 15],
  [120, 0],
  [105, 0]
];

export function TyphoonMap({
  city,
  storm,
  distanceKm,
  tools
}: {
  city: City;
  storm: Storm;
  distanceKm: number;
  tools: MapToolState;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<AMapInstance | null>(null);
  const overlaysRef = useRef<AMapOverlay[]>([]);
  const animationTimerRef = useRef<number | null>(null);
  const [mapState, setMapState] = useState<"offline" | "loading" | "ready">("offline");
  const pathPoints = useMemo(() => [...storm.track, storm.current, ...storm.forecast], [storm]);

  const amapKey = import.meta.env.VITE_AMAP_KEY;
  const amapSecurityCode = import.meta.env.VITE_AMAP_SECURITY_CODE;

  useEffect(() => {
    if (!containerRef.current || !amapKey || !amapSecurityCode) {
      setMapState("offline");
      return;
    }

    let cancelled = false;
    setMapState("loading");
    window._AMapSecurityConfig = {
      securityJsCode: amapSecurityCode
    };

    AMapLoader.load({
      key: amapKey,
      version: "2.0",
      plugins: ["AMap.Scale"]
    })
      .then((AMap: AMapNamespace) => {
        if (cancelled || !containerRef.current) return;
        const map = new AMap.Map(containerRef.current, {
          viewMode: "2D",
          zoom: 6,
          center: [storm.current.lon, storm.current.lat],
          mapStyle: tools.layer === "light" ? "amap://styles/whitesmoke" : "amap://styles/normal"
        });
        mapRef.current = map;
        drawTyphoonOverlays(AMap, map, city, storm, distanceKm, tools);
        setMapState("ready");
      })
      .catch(() => setMapState("offline"));

    return () => {
      cancelled = true;
      stopPathAnimation(animationTimerRef);
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
      overlaysRef.current = [];
    };
  }, [amapKey, amapSecurityCode, city, distanceKm, storm, tools]);

  function drawTyphoonOverlays(AMap: AMapNamespace, map: AMapInstance, home: City, activeStorm: Storm, distance: number, mapTools: MapToolState) {
    stopPathAnimation(animationTimerRef);
    if (overlaysRef.current.length) {
      map.remove(overlaysRef.current);
    }

    const forecastPath = [activeStorm.current, ...activeStorm.forecast].map((point) => [point.lon, point.lat]);
    const animatedPath = [...activeStorm.track, activeStorm.current, ...activeStorm.forecast].map((point) => [point.lon, point.lat] as [number, number]);
    const pathOverlays: AMapOverlay[] = [];
    const warning24Line = new AMap.Polyline({
      path: WARNING_24H,
      strokeWeight: 3,
      strokeColor: "#ffd21f",
      strokeOpacity: 0.96,
      lineJoin: "round"
    });
    const warning48Line = new AMap.Polyline({
      path: WARNING_48H,
      strokeWeight: 3,
      strokeColor: "#2f63e8",
      strokeOpacity: 0.96,
      strokeStyle: "dashed",
      lineJoin: "round"
    });
    const warning24Label = new AMap.Marker({
      position: [119, 18],
      content: '<div class="warning-line-label warning-24">24小时警戒线</div>',
      offset: new AMap.Pixel(8, -12)
    });
    const warning48Label = new AMap.Marker({
      position: [132, 15],
      content: '<div class="warning-line-label warning-48">48小时警戒线</div>',
      offset: new AMap.Pixel(8, -12)
    });

    const homeMarker = new AMap.Marker({
      position: [home.lon, home.lat],
      content: '<div class="amap-pin home">家</div>',
      offset: new AMap.Pixel(-16, -16)
    });
    const stormMarker = new AMap.Marker({
      position: [activeStorm.current.lon, activeStorm.current.lat],
      content: '<div class="amap-pin storm storm-eye"><span>台</span></div>',
      offset: new AMap.Pixel(-18, -18)
    });
    const runnerMarker = new AMap.Marker({
      position: animatedPath[0] ?? [activeStorm.current.lon, activeStorm.current.lat],
      content: '<div class="amap-runner" aria-label="动态路径点"></div>',
      offset: new AMap.Pixel(-8, -8)
    });
    const trackSegmentLines = activeStorm.track.slice(1).map((point, index) => new AMap.Polyline({
      path: [
        [activeStorm.track[index].lon, activeStorm.track[index].lat],
        [point.lon, point.lat]
      ],
      strokeWeight: 5,
      strokeColor: intensityColor(point),
      lineJoin: "round"
    }));
    const forecastLine = new AMap.Polyline({
      path: forecastPath,
      strokeWeight: 4,
      strokeColor: "#22d3a6",
      strokeStyle: "dashed",
      lineJoin: "round"
    });
    const distanceCircle = new AMap.Circle({
      center: [home.lon, home.lat],
      radius: Math.max(distance * 1000, 50000),
      strokeColor: "#f4c430",
      strokeWeight: 2,
      strokeOpacity: 0.9,
      fillColor: "#f4c430",
      fillOpacity: 0.08
    });
    const measureLine = new AMap.Polyline({
      path: [
        [home.lon, home.lat],
        [activeStorm.current.lon, activeStorm.current.lat]
      ],
      strokeWeight: 3,
      strokeColor: "#111827",
      strokeOpacity: 0.72,
      strokeStyle: "dashed"
    });
    const measureLabel = new AMap.Marker({
      position: [(home.lon + activeStorm.current.lon) / 2, (home.lat + activeStorm.current.lat) / 2],
      content: `<div class="measure-label">测距 ${distance} km</div>`,
      offset: new AMap.Pixel(-48, -14)
    });
    const radarCircle = new AMap.Circle({
      center: [activeStorm.current.lon, activeStorm.current.lat],
      radius: 600000,
      strokeColor: "#2f63e8",
      strokeWeight: 2,
      strokeOpacity: 0.55,
      fillColor: "#2f63e8",
      fillOpacity: 0.08
    });

    if (mapTools.path) {
      pathOverlays.push(warning24Line, warning48Line, warning24Label, warning48Label, ...trackSegmentLines, forecastLine, runnerMarker);
    }

    overlaysRef.current = [
      ...pathOverlays,
      distanceCircle,
      ...(mapTools.measure ? [measureLine, measureLabel] : []),
      ...(mapTools.radar ? [radarCircle] : []),
      homeMarker,
      stormMarker
    ];
    map.add(overlaysRef.current);
    map.setFitView([distanceCircle, ...(mapTools.path ? [...trackSegmentLines, forecastLine] : []), homeMarker, stormMarker], false, [60, 40, 60, 40]);

    if (mapTools.path && animatedPath.length > 1) {
      let index = 0;
      animationTimerRef.current = window.setInterval(() => {
        index = (index + 1) % animatedPath.length;
        runnerMarker.setPosition(animatedPath[index]);
      }, 850);
    }
  }

  return (
    <div className="map-shell" aria-label="高德台风地图">
      <div className="amap-container" ref={containerRef} />
      {mapState !== "ready" && (
        <OfflineMap city={city} storm={storm} distanceKm={distanceKm} pathPoints={pathPoints} loading={mapState === "loading"} tools={tools} />
      )}
    </div>
  );
}

function OfflineMap({
  city,
  storm,
  distanceKm,
  pathPoints,
  loading,
  tools
}: {
  city: City;
  storm: Storm;
  distanceKm: number;
  pathPoints: Storm["forecast"];
  loading: boolean;
  tools: MapToolState;
}) {
  return (
    <div className="map-canvas">
      <div className="map-mode">{loading ? "地图加载中" : "离线态势图"}</div>
      {tools.path && (
        <>
          <div className="offline-warning-line offline-warning-24"><span>24小时警戒线</span></div>
          <div className="offline-warning-line offline-warning-48"><span>48小时警戒线</span></div>
        </>
      )}
      {tools.measure && <div className="offline-measure-line"><span>测距 {distanceKm} km</span></div>}
      {tools.radar && <div className="offline-radar-sweep"><span>雷达</span></div>}
      <div className="distance-ring">
        <span>{distanceKm} km</span>
      </div>
      <div className="home-dot" title={city.name}>
        家
      </div>
      {tools.path && pathPoints.map((point, index) => (
        <span
          className={`path-dot ${index >= storm.track.length ? "forecast" : ""} ${index === pathPoints.length - 1 ? "runner" : ""}`}
          key={`${point.time}-${index}`}
          style={{ left: `${14 + index * (72 / Math.max(pathPoints.length - 1, 1))}%`, top: `${68 - index * 7}%` }}
          title={`${point.type} ${point.windSpeed ?? "-"}m/s`}
        />
      ))}
    </div>
  );
}

function stopPathAnimation(animationTimerRef: MutableRefObject<number | null>) {
  if (animationTimerRef.current !== null) {
    window.clearInterval(animationTimerRef.current);
    animationTimerRef.current = null;
  }
}

function intensityColor(point: { type: string; windSpeed?: number | null }) {
  const wind = point.windSpeed ?? 0;
  if (wind >= 51) return "#d7191c";
  if (wind >= 41.5) return "#b218ff";
  if (wind >= 32.7) return "#f46d43";
  if (wind >= 24.5) return "#ffd21f";
  if (wind >= 17.2) return "#35b779";
  if (point.type.includes("低压")) return "#2f63e8";
  return "#7aa6ff";
}
