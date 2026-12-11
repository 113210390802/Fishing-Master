# 钓鱼大师 · 云存档与最大红鱼排行后端 (Cloudflare Workers + D1)

零服务器成本方案，基于 Cloudflare Workers（免费额度 10 万次请求/天）与 Cloudflare D1 SQLite（免费额度 500 万读/天、10 万写/天）。

## 接口一览

| 接口 | 方法 | 鉴权模式 | 说明 |
| --- | --- | --- | --- |
| `/api/health` | `GET` | `none` | 健康检查 |
| `/api/save` | `GET` | `platform` | 拉取当前论坛用户的云存档 |
| `/api/save` | `PUT` | `platform` | 保存云存档，并自动同步 7 条红鱼 BOSS 最重纪录到排行榜 |
| `/api/leaderboard/boss` | `GET` | `auto` | 查询最大红鱼排行榜（`?boss=all` 或单个红鱼 ID），已登录用户同时返回自己的名次 |

服务端使用 Web Crypto API 直接从 `https://linux.do/mini-app-api/jwks` 拉取 ES256 公钥验签，无需申请 OAuth `client_id` / `client_secret`。红鱼重量在服务端按游戏上限（`wMax × 1.5`）严格校验。

## 部署步骤

1. **登录 Cloudflare**（需要 Node.js 18+）：

```powershell
cd worker
npx wrangler login
```

2. **创建 D1 数据库**：

```powershell
npx wrangler d1 create fishing-master-db
```

把命令输出的 `database_id` 填进 `worker/wrangler.toml` 的 `database_id` 字段。

3. **初始化数据表**：

```powershell
npx wrangler d1 execute fishing-master-db --remote --file=schema.sql
```

4. **部署 Worker**：

```powershell
npx wrangler deploy
```

部署完成后会得到一个 HTTPS 地址，例如 `https://fishing-master-api.<你的子域>.workers.dev`（推荐后续在 Cloudflare 绑定一个自定义子域名，国内访问更稳）。

5. **接入微应用打包配置**：

打开项目根目录的 `mapp/release.json`，把上面拿到的地址填到 `"apiBase"`（末尾不要带 `/`），升级 `"version"`，再运行打包：

```powershell
node tools/build-mapp.mjs --release
```

打包脚本会自动在 `manifest.json` 里写入 `user.read`、`network.request` 权限以及 3 个 `endpoints`。上传新包到平台沙箱验证通过后即可提审。
