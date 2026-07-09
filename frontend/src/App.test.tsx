import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";
import type { Dashboard } from "./types";

const dashboard: Dashboard = {
  sampleMode: true,
  updatedAt: "2026-07-09T08:00:00Z",
  city: { key: "Shanghai", name: "Shanghai", lat: 31.2304, lon: 121.4737 },
  storm: {
    id: "NP_2601",
    name: "示例台风",
    isActive: true,
    current: {
      time: "2026-07-09T08:00:00Z",
      lat: 29.8,
      lon: 123.0,
      type: "TY",
      pressure: 965,
      windSpeed: 38,
      moveSpeed: 18,
      moveDir: "NW"
    },
    track: [],
    forecast: []
  },
  impact: {
    distanceKm: 212,
    closestDistanceKm: 88,
    countdownHours: 14,
    closestTime: "2026-07-09T22:00:00Z",
    level: "high"
  },
  guidance: {
    headline: "立即准备",
    actions: ["加固门窗", "准备饮用水", "关注官方预警"]
  },
  cityWaves: [
    { city: "Shanghai", level: "high", distanceKm: 212, countdownHours: 14 },
    { city: "Shenzhen", level: "watch", distanceKm: 740, countdownHours: 42 }
  ],
  news: [{ id: "n1", title: "台风路径更新", body: "未来 24 小时靠近华东沿海。", source: "系统生成", publishedAt: "2026-07-09T08:00:00Z" }],
  emergencyContacts: [
    { label: "火警/救援", phone: "119" },
    { label: "急救", phone: "120" }
  ]
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(dashboard), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("renders countdown, guidance, and emergency contacts", async () => {
  render(<App />);

  expect((await screen.findAllByText("14 小时")).length).toBeGreaterThan(0);
  expect(screen.getByText("立即准备")).toBeInTheDocument();
  expect(screen.getByText("加固门窗")).toBeInTheDocument();
  expect(screen.getByText("119")).toBeInTheDocument();
  expect(screen.getByText("120")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "进入大屏" })).toBeInTheDocument();
});

test("renders the typhoon map panel with a nonblank loading or fallback state", async () => {
  render(<App />);

  expect(await screen.findByLabelText("高德台风地图")).toBeInTheDocument();
  expect(screen.getByText(/地图加载中|离线态势图/)).toBeInTheDocument();
});

test("switches between current and historical typhoon tabs", async () => {
  const user = userEvent.setup();
  render(<App />);

  await screen.findByText("台风实况");
  await user.click(screen.getByRole("button", { name: "历史台风" }));

  expect(screen.getByText("已记录 0 个实况点")).toBeInTheDocument();
  expect(screen.queryByText("台风实况")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "当前台风" }));
  expect(screen.getByText("台风实况")).toBeInTheDocument();
});

test("toggles auxiliary cards from their buttons", async () => {
  const user = userEvent.setup();
  render(<App />);

  const cityButton = await screen.findByRole("button", { name: "城市波倒计时" });
  const newsButton = screen.getByRole("button", { name: "最新消息" });
  const routeButton = screen.getByRole("button", { name: "台风路径" });

  expect(screen.queryByRole("heading", { name: "城市波和倒计时" })).not.toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "最新消息" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("台风路径表格")).not.toBeInTheDocument();

  await user.click(cityButton);
  expect(screen.getByRole("heading", { name: "城市波和倒计时" })).toBeInTheDocument();

  await user.click(cityButton);
  expect(screen.queryByRole("heading", { name: "城市波和倒计时" })).not.toBeInTheDocument();

  await user.click(newsButton);
  expect(screen.getByRole("heading", { name: "最新消息" })).toBeInTheDocument();

  await user.click(routeButton);
  expect(screen.queryByRole("heading", { name: "最新消息" })).not.toBeInTheDocument();
  expect(screen.getByLabelText("台风路径表格")).toBeInTheDocument();

  await user.click(routeButton);
  expect(screen.queryByLabelText("台风路径表格")).not.toBeInTheDocument();
});
