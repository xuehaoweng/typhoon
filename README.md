# 台风追踪系统

一个面向普通居民的台风态势看板，用 React、FastAPI 和 SQLite 回答几个最关键的问题：台风在哪、多强、离家多远、还有多久接近、现在该做什么。

项目默认可以在没有第三方密钥的情况下运行：后端会回退到浙江台风数据或示例数据，前端会显示离线态势图。配置和风天气与高德地图密钥后，可以获取实时台风路径并加载高德地图。

## 功能

- 台风中心位置、路径、预报路径、风速、气压和移动方向。
- 家或关注城市到台风中心的距离、最近接近时间和倒计时。
- 按风险等级生成行动建议和应急电话。
- 关注城市风险列表、新闻更新和大屏展示模式。
- SQLite 缓存上游响应，降低接口波动对体验的影响。
- 缺少密钥时提供明确标记的示例/降级数据。

## 技术栈

- 前端：React 19、TypeScript、Vite、lucide-react、高德地图 JS API 2.0。
- 后端：Python 3.12、FastAPI、Pydantic Settings、httpx、SQLite。
- 测试：pytest、Vitest、React Testing Library。
- 包管理：uv、npm。

## 快速开始

### 1. 安装依赖

```bash
uv sync --all-extras
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

最小可运行配置可以保持示例值。需要实时数据和地图时再填写密钥：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `QWEATHER_API_HOST` | 否 | 和风天气 API Host，例如专属域名。缺失时启用降级数据。 |
| `QWEATHER_API_KEY` | 否 | 和风天气 API Key。只在后端使用，不能提交到仓库。 |
| `DATABASE_URL` | 否 | SQLite 地址，默认 `sqlite:///data/typhoon.db`。 |
| `REQUEST_TIMEOUT_SECONDS` | 否 | 上游请求超时时间，默认 8 秒。 |
| `VITE_API_TARGET` | 否 | Vite 开发代理目标，默认 `http://127.0.0.1:8000`。 |
| `VITE_DEV_HTTPS` | 否 | 本地开发是否启用 `certs/` 下的 HTTPS 证书。 |
| `VITE_AMAP_KEY` | 否 | 高德地图 JS API Key。缺失时使用离线态势图。 |
| `VITE_AMAP_SECURITY_CODE` | 否 | 高德安全密钥。本地开发可用，生产建议改为代理方案。 |

高德官方建议生产环境通过代理服务器转发安全密钥，避免在 Web 端明文暴露。当前实现保留前端环境变量路径，适合本地开发和验证。

### 3. 启动后端

```bash
uv run uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. 启动前端

```bash
VITE_API_TARGET=http://127.0.0.1:8000 npm run dev -- --host 0.0.0.0 --port 5173
```

打开 Vite 输出的本地地址即可访问。

## 常用命令

```bash
uv run pytest backend/tests -q
npm test -- --run
npm run build
```

## API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查。 |
| `GET` | `/api/cities` | 返回内置关注城市。 |
| `GET` | `/api/storms` | 返回活动台风列表。 |
| `GET` | `/api/news` | 返回台风新闻/更新卡片。 |
| `GET` | `/api/dashboard?city=Shanghai` | 返回看板所需的完整数据。 |
| `GET` | `/api/dashboard?lat=31.2&lon=121.4` | 使用当前位置坐标计算距离和风险。 |

## 项目结构

```text
backend/app/        FastAPI 应用、上游客户端、SQLite 仓储、风险计算
backend/tests/      后端测试
frontend/src/       React UI、地图组件、API 客户端和类型
docs/               规格说明、系统设计和实现计划
data/               运行时 SQLite 数据库目录，已忽略
```

## 数据与安全

- 不要提交真实的和风天气、高德地图或其他第三方密钥。
- `.env`、`frontend/.env`、本地证书和运行时数据库默认被忽略。
- API 响应中的 `sampleMode` 会标记当前是否为示例数据。
- 风险提示是辅助信息，不代表官方预警或撤离命令；请以当地气象和应急管理部门发布的信息为准。

## 贡献

欢迎提交 Issue 和 Pull Request。开始前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [SECURITY.md](SECURITY.md)。

## 文档

- [需求规格](docs/spec.md)
- [系统设计](docs/system-design.md)
- [实现计划](docs/superpowers/plans/2026-07-09-typhoon-tracker.md)

## 许可证

本项目使用 [MIT License](LICENSE)。
