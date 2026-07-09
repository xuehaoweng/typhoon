import { AlertTriangle, Clock3, CloudSun, Layers, LocateFixed, MapPin, Navigation, Newspaper, Phone, Radar, Radio, RefreshCw, Ruler, ShieldCheck, Wind } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchDashboard } from "./api";
import type { HomeLocation } from "./api";
import { TyphoonMap } from "./TyphoonMap";
import type { MapToolState } from "./TyphoonMap";
import type { Dashboard, RiskLevel } from "./types";

const FALLBACK_CITY = "Hefei";
const AUTO_REFRESH_MS = 5 * 60 * 1000;
const cityOptions = [FALLBACK_CITY, "宣城", "郎溪", "Shanghai", "温州", "Shenzhen", "Guangzhou", "Xiamen", "Fuzhou", "Ningbo"];

const levelText: Record<RiskLevel, string> = {
  low: "低",
  watch: "关注",
  warning: "警戒",
  high: "高风险"
};

type LocationStatus = "locating" | "current" | "fallback" | "denied" | "blocked" | "timeout" | "unsupported";
type AuxiliaryPanel = "cities" | "news" | "route" | null;

function App() {
  const sharedCity = getSharedCity();
  const isScreenMode = getDisplayMode() === "screen";
  const [city, setCity] = useState(sharedCity);
  const [homeLocation, setHomeLocation] = useState<HomeLocation>({ mode: "city", city: sharedCity });
  const [locationStatus, setLocationStatus] = useState<LocationStatus>(sharedCity === FALLBACK_CITY ? "locating" : "fallback");
  const [mapTools, setMapTools] = useState<MapToolState>({ layer: "light", measure: false, radar: false, path: true });
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const dashboardRef = useRef<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSeq, setRefreshSeq] = useState(0);

  useEffect(() => {
    if (sharedCity !== FALLBACK_CITY) return;
    requestCurrentLocation(setHomeLocation, setLocationStatus, setCity);
  }, []);

  useEffect(() => {
    let alive = true;
    setError("");
    setRefreshError("");

    const load = () => {
      setIsRefreshing(true);
      return fetchDashboard(homeLocation)
      .then((data) => {
        if (!alive) return;
        dashboardRef.current = data;
        setDashboard(data);
        setRefreshError("");
      })
      .catch(() => {
        if (!alive) return;
        if (dashboardRef.current) {
          setRefreshError("刷新失败，显示上次结果");
        } else {
          setError("暂时无法获取台风数据");
        }
      })
      .finally(() => {
        if (alive) setIsRefreshing(false);
      });
    };

    load();
    const interval = window.setInterval(load, AUTO_REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(interval);
    };
  }, [homeLocation, refreshSeq]);

  if (error) {
    return <main className="shell status">{error}</main>;
  }

  if (!dashboard) {
    return <main className="shell status">正在同步台风路径...</main>;
  }

  return (
    <DashboardView
      dashboard={dashboard}
      city={city}
      locationStatus={locationStatus}
      isScreenMode={isScreenMode}
      isRefreshing={isRefreshing}
      refreshError={refreshError}
      mapTools={mapTools}
      onCityChange={(nextCity) => selectCity(nextCity, setCity, setHomeLocation, setLocationStatus)}
      onLocate={() => requestCurrentLocation(setHomeLocation, setLocationStatus, setCity)}
      onRefresh={() => setRefreshSeq((value) => value + 1)}
      onMapToolsChange={setMapTools}
    />
  );
}

function DashboardView({
  dashboard,
  city,
  locationStatus,
  isScreenMode,
  isRefreshing,
  refreshError,
  mapTools,
  onCityChange,
  onLocate,
  onRefresh,
  onMapToolsChange
}: {
  dashboard: Dashboard;
  city: string;
  locationStatus: LocationStatus;
  isScreenMode: boolean;
  isRefreshing: boolean;
  refreshError: string;
  mapTools: MapToolState;
  onCityChange: (city: string) => void;
  onLocate: () => void;
  onRefresh: () => void;
  onMapToolsChange: (tools: MapToolState | ((tools: MapToolState) => MapToolState)) => void;
}) {
  const updated = useMemo(() => new Date(dashboard.updatedAt).toLocaleString("zh-CN", { hour12: false }), [dashboard.updatedAt]);
  const current = dashboard.storm.current;
  const recentTrack = useMemo(() => dashboard.storm.track.slice(-8).reverse(), [dashboard.storm.track]);
  const mostUrgentCity = dashboard.cityWaves[0];
  const reportTime = new Date(current.time).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "numeric", hour12: false });
  const tickerTitle = `${dashboard.storm.id}号台风${dashboard.storm.name}`;
  const tickerSummary = `当前最危险：${mostUrgentCity.city}，${levelText[mostUrgentCity.level]}，约${mostUrgentCity.countdownHours}小时。${reportTime}时，风速${current.windSpeed ?? "-"}米/秒，移速${current.moveSpeed ?? "-"}公里/小时，东经${current.lon.toFixed(2)}，北纬${current.lat.toFixed(2)}，气压${current.pressure ?? "-"}百帕`;
  const [selectedWave, setSelectedWave] = useState<(typeof dashboard.cityWaves)[number] | null>(null);
  const [activeAuxiliaryPanel, setActiveAuxiliaryPanel] = useState<AuxiliaryPanel>(isScreenMode ? "cities" : null);
  const [isStormPanelCollapsed, setIsStormPanelCollapsed] = useState(false);
  const [stormTab, setStormTab] = useState<"current" | "history">("current");
  const toggleAuxiliaryPanel = (panel: Exclude<AuxiliaryPanel, null>) => {
    setActiveAuxiliaryPanel((currentPanel) => (currentPanel === panel ? null : panel));
  };

  useEffect(() => {
    if (!isScreenMode) return;
    const panels: Exclude<AuxiliaryPanel, null>[] = ["cities", "news", "route"];
    setActiveAuxiliaryPanel("cities");
    const interval = window.setInterval(() => {
      setActiveAuxiliaryPanel((currentPanel) => {
        const index = panels.indexOf(currentPanel || "cities");
        return panels[(index + 1) % panels.length];
      });
    }, 10000);
    return () => window.clearInterval(interval);
  }, [isScreenMode]);

  return (
    <main className={`shell risk-${dashboard.impact.level}${isScreenMode ? " screen-mode" : ""}`}>
      <header className="web-top">
        <div className="brand">
          <CloudSun />
          <h1>实时台风消息</h1>
          <span>台风路径实时追踪系统</span>
        </div>
        <div className="controls">
          {dashboard.sampleMode && <span className="badge">示例数据</span>}
          <button className={`locate-button locate-${locationStatus}`} type="button" onClick={onLocate} title={locationHelp[locationStatus]}>
            <LocateFixed />
            {locationLabel[locationStatus]}
          </button>
          <button className="refresh-button" type="button" onClick={onRefresh} disabled={isRefreshing}>
            <RefreshCw />
            {isRefreshing ? "刷新中" : "刷新"}
          </button>
          {refreshError && <span className="refresh-status">{refreshError}</span>}
          <select value={city} onChange={(event) => onCityChange(event.target.value)} aria-label="选择城市">
            {cityOptions.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <button className="screen-toggle-button" type="button" onClick={enterScreenMode}>
            进入大屏
          </button>
        </div>
        {isScreenMode && (
          <button className="screen-exit-button" type="button" onClick={exitScreenMode}>
            退出大屏
          </button>
        )}
      </header>

      <section className="map-workspace">
        <div className="storm-ticker" aria-label={`${tickerTitle}，${tickerSummary}`}>
          <div className="storm-ticker-track">
            <span className="storm-ticker-item">
              <strong>{tickerTitle}</strong>
              <span>{tickerSummary}</span>
            </span>
            <span className="storm-ticker-item" aria-hidden="true">
              <strong>{tickerTitle}</strong>
              <span>{tickerSummary}</span>
            </span>
          </div>
        </div>
        <div className="storm-map-title">
          <strong>{dashboard.storm.id}{dashboard.storm.name}</strong>
          <span>等级：{current.type}</span>
        </div>
        <div className="map-source-ribbon">高德地图底图 / 浙江实时台风数据</div>
        <div className="map-layer">
          <TyphoonMap city={dashboard.city} storm={dashboard.storm} distanceKm={dashboard.impact.distanceKm} tools={mapTools} />
        </div>

        {isStormPanelCollapsed && (
          <button className="hud-open-button" type="button" onClick={() => setIsStormPanelCollapsed(false)}>
            态势
          </button>
        )}

        <aside className={`floating-panel storm-panel${isStormPanelCollapsed ? " collapsed" : ""}`} aria-label="台风路径">
          <button className="panel-collapse-button" type="button" onClick={() => setIsStormPanelCollapsed(true)} aria-label="收起台风态势面板">
            收起
          </button>
          <div className="panel-tabs" aria-label="台风列表">
            <button type="button" className={stormTab === "current" ? "active" : ""} onClick={() => setStormTab("current")}>
              当前台风
            </button>
            <button type="button" className={stormTab === "history" ? "active" : ""} onClick={() => setStormTab("history")}>
              历史台风
            </button>
          </div>
          {stormTab === "current" ? (
            <div className="typhoon-list-item">
              <span className="storm-number">{dashboard.storm.id}</span>
              <strong>{dashboard.storm.name}</strong>
              <small>{current.type}</small>
              <span className="active-dot">活动</span>
            </div>
          ) : (
            <div className="history-list" aria-label="历史路径节点">
              {recentTrack.map((point) => (
                <button className="history-row" type="button" key={point.time}>
                  <span>{new Date(point.time).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false })}时</span>
                  <strong>{point.type}</strong>
                  <small>{point.windSpeed ?? "-"} m/s</small>
                </button>
              ))}
            </div>
          )}

          {stormTab === "current" ? (
            <>
              <div className="panel-head">
                <div>
                  <p className="eyebrow">台风实况</p>
                  <h2>{dashboard.storm.name}</h2>
                </div>
                <span className="risk-pill">{levelText[dashboard.impact.level]}</span>
              </div>

              <section className="answer-grid" aria-label="核心答案">
                <Metric icon={<MapPin />} label="台风在哪" value={`${current.lat.toFixed(1)}N ${current.lon.toFixed(1)}E`} detail={dashboard.storm.name} />
                <Metric icon={<Wind />} label="多强" value={`${current.windSpeed ?? "-"} m/s`} detail={`${current.type} / ${current.pressure ?? "-"} hPa`} />
                <Metric icon={<Radio />} label="离我家多远" value={`${dashboard.impact.distanceKm} km`} detail={dashboard.city.name} />
                <Metric icon={<Clock3 />} label="还有多久" value={`${dashboard.impact.countdownHours} 小时`} detail={`最近 ${dashboard.impact.closestDistanceKm} km`} />
              </section>

              <div className="storm-table">
                <div><span>中心气压</span><strong>{current.pressure ?? "-"} hPa</strong></div>
                <div><span>移动方向</span><strong>{current.moveDir ?? "-"}</strong></div>
                <div><span>移动速度</span><strong>{current.moveSpeed ?? "-"} km/h</strong></div>
                <div><span>最近距离</span><strong>{dashboard.impact.closestDistanceKm} km</strong></div>
              </div>
            </>
          ) : (
            <div className="history-summary">
              <span>已记录 {dashboard.storm.track.length} 个实况点</span>
              <span>最新 {new Date(current.time).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false })} 时</span>
            </div>
          )}

          <div className="timeline compact">
            <span>更新时间 {updated}</span>
          </div>
        </aside>

        {activeAuxiliaryPanel === "route" && (
          <aside className="floating-panel route-panel" aria-label="台风路径表格">
            <div className="route-head">
              <strong>台风路径</strong>
              <span>{dashboard.storm.id} {dashboard.storm.name}</span>
            </div>
            <div className="route-table">
              <div className="route-row route-header">
                <span>时间</span>
                <span>气压</span>
                <span>风力</span>
                <span>移速</span>
              </div>
              {recentTrack.map((point) => (
                <div className="route-row" key={point.time}>
                  <span>{new Date(point.time).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false })}时</span>
                  <span>{point.pressure ?? "-"}</span>
                  <span>{point.windSpeed ?? "-"}</span>
                  <span>{point.moveSpeed ?? "-"}</span>
                </div>
              ))}
            </div>
          </aside>
        )}

        <nav className="map-tools" aria-label="地图工具">
          <button type="button" title="回到当前位置" onClick={onLocate}><LocateFixed /><span>定位</span></button>
          <button
            type="button"
            className={mapTools.layer === "standard" ? "active" : ""}
            title={mapTools.layer === "light" ? "切换标准底图" : "切换浅色底图"}
            onClick={() => onMapToolsChange((tools) => ({ ...tools, layer: tools.layer === "light" ? "standard" : "light" }))}
          >
            <Layers /><span>图层</span>
          </button>
          <button
            type="button"
            className={mapTools.measure ? "active" : ""}
            title="显示/隐藏家到台风中心测距线"
            onClick={() => onMapToolsChange((tools) => ({ ...tools, measure: !tools.measure }))}
          >
            <Ruler /><span>测距</span>
          </button>
          <button
            type="button"
            className={mapTools.radar ? "active" : ""}
            title="显示/隐藏雷达扫描范围"
            onClick={() => onMapToolsChange((tools) => ({ ...tools, radar: !tools.radar }))}
          >
            <Radar /><span>雷达</span>
          </button>
          <button
            type="button"
            className={mapTools.path ? "active" : ""}
            title="显示/隐藏台风路径和警戒线"
            onClick={() => onMapToolsChange((tools) => ({ ...tools, path: !tools.path }))}
          >
            <Navigation /><span>路径</span>
          </button>
        </nav>

        <aside className="floating-panel guidance-panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">防御建议</p>
              <h2>{dashboard.guidance.headline}</h2>
            </div>
            <AlertTriangle />
          </div>
          <div className="countdown-strip">
            <span>预计最近影响</span>
            <strong>{dashboard.impact.countdownHours} 小时</strong>
            <small>{dashboard.impact.closestDistanceKm} km</small>
          </div>
          <ul className="action-list">
            {dashboard.guidance.actions.map((action) => (
              <li key={action}>
                <ShieldCheck />
                <span>{action}</span>
              </li>
            ))}
          </ul>

          <div className="contacts mini">
            {dashboard.emergencyContacts.map((contact) => (
              <a href={`tel:${contact.phone}`} key={contact.phone}>
                <Phone />
                <span>{contact.label}</span>
                <strong>{contact.phone}</strong>
              </a>
            ))}
          </div>
        </aside>

        <section className="auxiliary-dock" aria-label="辅助信息">
          <div className="auxiliary-actions">
            <button
              type="button"
              className={activeAuxiliaryPanel === "cities" ? "active" : ""}
              aria-expanded={activeAuxiliaryPanel === "cities"}
              onClick={() => toggleAuxiliaryPanel("cities")}
            >
              <Clock3 />
              <span>城市波倒计时</span>
            </button>
            <button
              type="button"
              className={activeAuxiliaryPanel === "news" ? "active" : ""}
              aria-expanded={activeAuxiliaryPanel === "news"}
              onClick={() => toggleAuxiliaryPanel("news")}
            >
              <Newspaper />
              <span>最新消息</span>
            </button>
            <button
              type="button"
              className={activeAuxiliaryPanel === "route" ? "active" : ""}
              aria-expanded={activeAuxiliaryPanel === "route"}
              onClick={() => toggleAuxiliaryPanel("route")}
            >
              <Navigation />
              <span>台风路径</span>
            </button>
          </div>

          {activeAuxiliaryPanel === "cities" && (
            <section className="bottom-dock bottom-dock-single">
              <Panel title="城市波和倒计时">
                <div className="city-list">
                  {dashboard.cityWaves.map((wave) => (
                    <button
                      className="city-row"
                      key={wave.city}
                      type="button"
                      onClick={() => {
                        setSelectedWave(wave);
                        onCityChange(wave.city);
                      }}
                    >
                      <strong>{wave.city}</strong>
                      <span>{levelText[wave.level]}</span>
                      <span>{wave.distanceKm} km</span>
                      <span>{wave.countdownHours}h</span>
                    </button>
                  ))}
                </div>
              </Panel>
            </section>
          )}

          {activeAuxiliaryPanel === "news" && (
            <section className="bottom-dock bottom-dock-single">
              <Panel title="最新消息">
                <div className="news-list">
                  {dashboard.news.map((item) => (
                    <article key={item.id}>
                      {item.url ? (
                        <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                      ) : (
                        <strong>{item.title}</strong>
                      )}
                      {item.body && <p>{item.body}</p>}
                      <small>{item.source} · {relativeTime(item.publishedAt)}</small>
                    </article>
                  ))}
                </div>
              </Panel>
            </section>
          )}
        </section>
        {selectedWave && (
          <aside className="city-popover" aria-label="城市影响卡片">
            <button type="button" onClick={() => setSelectedWave(null)} aria-label="关闭城市影响卡片">×</button>
            <strong>{selectedWave.city}</strong>
            <span>风圈预计约 {selectedWave.countdownHours} 小时影响</span>
            <span>最近距离 {selectedWave.distanceKm} km</span>
            <span>建议：{dashboard.guidance.headline}</span>
          </aside>
        )}
      </section>
    </main>
  );
}

function getSharedCity() {
  const city = new URLSearchParams(window.location.search).get("city");
  return city || FALLBACK_CITY;
}

function getDisplayMode() {
  return new URLSearchParams(window.location.search).get("mode");
}

function enterScreenMode() {
  const params = new URLSearchParams(window.location.search);
  params.set("mode", "screen");
  window.location.assign(`?${params.toString()}`);
}

function exitScreenMode() {
  const params = new URLSearchParams(window.location.search);
  params.delete("mode");
  window.location.assign(`?${params.toString()}`);
}

function selectCity(
  nextCity: string,
  setCity: (city: string) => void,
  setHomeLocation: (location: HomeLocation) => void,
  setLocationStatus: (status: LocationStatus) => void
) {
  setCity(nextCity);
  setLocationStatus("fallback");
  setHomeLocation({ mode: "city", city: nextCity });
  const params = new URLSearchParams(window.location.search);
  params.set("city", nextCity);
  window.history.replaceState(null, "", `?${params.toString()}`);
}

function Metric({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="metric">
      <div className="metric-icon">{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function relativeTime(iso: string) {
  const diff = Date.now() - Date.parse(iso);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes}分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}小时前`;
  return `${Math.floor(hours / 24)}天前`;
}

const locationLabel = {
  locating: "正在定位",
  current: "当前位置",
  fallback: "城市备用",
  denied: "授权被拒",
  blocked: "需安全地址",
  timeout: "定位超时",
  unsupported: "不支持定位"
} as const;

const locationHelp: Record<LocationStatus, string> = {
  locating: "正在请求浏览器定位权限",
  current: "已使用浏览器当前位置计算距离和倒计时",
  fallback: "当前使用城市位置；点击可重新请求浏览器定位",
  denied: "浏览器已拒绝定位权限，可在地址栏左侧站点设置中重新允许",
  blocked: "浏览器只允许 HTTPS 或 localhost 调用定位；请用 http://localhost:5180/ 打开",
  timeout: "定位请求超时；点击可重试",
  unsupported: "当前浏览器或访问环境不支持 Geolocation"
};

function requestCurrentLocation(
  setHomeLocation: (location: HomeLocation) => void,
  setLocationStatus: (status: LocationStatus) => void,
  setCity: (city: string) => void
) {
  if (!window.isSecureContext) {
    fallbackToHefei(setHomeLocation, setCity);
    setLocationStatus("blocked");
    return;
  }

  if (!navigator.geolocation) {
    fallbackToHefei(setHomeLocation, setCity);
    setLocationStatus("unsupported");
    return;
  }

  setLocationStatus("locating");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      setHomeLocation({
        mode: "coords",
        lat: Number(position.coords.latitude.toFixed(6)),
        lon: Number(position.coords.longitude.toFixed(6))
      });
      setLocationStatus("current");
    },
    (error) => {
      if (error.code === error.PERMISSION_DENIED) {
        fallbackToHefei(setHomeLocation, setCity);
        setLocationStatus("denied");
        return;
      }
      if (error.code === error.TIMEOUT) {
        fallbackToHefei(setHomeLocation, setCity);
        setLocationStatus("timeout");
        return;
      }
      fallbackToHefei(setHomeLocation, setCity);
      setLocationStatus("unsupported");
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 5 * 60 * 1000 }
  );
}

function fallbackToHefei(setHomeLocation: (location: HomeLocation) => void, setCity: (city: string) => void) {
  setCity(FALLBACK_CITY);
  setHomeLocation({ mode: "city", city: FALLBACK_CITY });
}

export default App;
