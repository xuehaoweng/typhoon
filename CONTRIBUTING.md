# 贡献指南

感谢你愿意参与台风追踪系统。这个项目优先关注真实应急场景下的可靠性、清晰度和可验证性。

## 开发流程

1. 从最新主分支创建分支。
2. 复制 `.env.example` 为 `.env`，按需填写本地密钥。
3. 安装依赖并运行测试。
4. 提交 Pull Request 时说明变更动机、用户影响和验证结果。

```bash
uv sync --all-extras
npm install
uv run pytest backend/tests -q
npm test -- --run
npm run build
```

## 代码约定

- 后端保持小函数和明确类型，风险计算优先放在可测试的纯函数中。
- 前端保持组件状态清晰，避免把核心业务判断藏在 JSX 里。
- 与上游天气、地图 API 相关的变更要说明数据来源、失败降级和缓存策略。
- 不要提交真实 API Key、私有证书、运行时数据库或构建产物。

## 文档约定

- 用户可见文档使用中文，保留 API、React、FastAPI、SQLite 等通用技术名词。
- 新增环境变量、命令、接口或数据来源时，同步更新 README 或 `docs/`。
- 涉及安全和生产部署的限制要明确写出，不把示例配置描述成生产最佳实践。

## Pull Request 清单

- [ ] 后端测试通过：`uv run pytest backend/tests -q`
- [ ] 前端测试通过：`npm test -- --run`
- [ ] 前端构建通过：`npm run build`
- [ ] 文档已同步更新
- [ ] 没有提交密钥、本地数据或构建产物
