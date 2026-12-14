# 本地伴侣只读数据接口规范 (`companion_url`)

本壁纸右下角的「终末地账号数据」面板采用**前后端完全解耦的只读 JSON 协议**：壁纸前端不接触、不存储、也不传输任何游戏账号 Cookie、Token 或签名密钥。所有登录态管理、官方 API 签名与刷新均由用户在本地运行的伴侣服务完成，壁纸仅通过 HTTP `GET` 请求读取脱敏后的展示数据。

---

## 1. 请求约定

- **配置入口**：在 Wallpaper Engine 右侧属性栏找到 **数据面板 → 本地数据接口（留空不连接）**，填入完整 URL，例如：
  ```text
  http://127.0.0.1:37210/v1/endfield/card
  ```
  > 推荐使用 `127.0.0.1` 而非 `localhost`，避免本机代理软件的 Fake-IP DNS 规则劫持回环请求。
- **请求方法**：`GET`
- **请求头**：`Accept: application/json`（不附带 Cookie，超时时间 10 秒）
- **刷新策略**：
  - 填写地址并开启「显示数据面板」时自动拉取一次；
  - 每 5 分钟自动轮询一次；
  - 点击面板上的「刷新 / 重试」按钮，或切换 WE 属性栏的「更新数据」开关，可立即手动刷新；
  - 当接口地址留空或数据面板处于隐藏状态时，壁纸**不会**发起任何网络请求。

---

## 2. 必须返回的 CORS 响应头

Wallpaper Engine Web 壁纸运行在 `file:///` 上下文（`Origin: null`），本地伴侣服务需要在响应头中允许跨域只读访问：

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Access-Control-Allow-Origin: *
Cache-Control: no-store
```

---

## 3. 响应 JSON 格式

支持直接返回扁平对象，也兼容 `{ "ok": true, "data": { ... } }` 的外层包裹结构：

```json
{
  "user": {
    "name": "管理员",
    "uid": "100000001",
    "level": 60,
    "avatarUrl": "https://example.com/avatar.png"
  },
  "stats": {
    "stamina": { "cur": 180, "max": 240 },
    "daily": { "cur": 100, "max": 100 },
    "bp": { "cur": 45, "max": 60 }
  }
}
```

### 字段说明

| 字段路径 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `user.name` | `string` | 是 | 角色昵称 |
| `user.uid` | `string \| number` | 否 | 角色 UID（缺省显示 `0000000000`） |
| `user.level` | `number \| null` | 否 | 基地 / 账号等级（缺省显示 `—`） |
| `user.avatarUrl` | `string` | 否 | 头像地址，仅允许 `https://`、`http://127.0.0.1`、`http://localhost` 或内置相对路径；加载失败自动回退默认剪影 |
| `stats.stamina` | `{ cur, max }` | 否 | 理智进度（也兼容 `{ curStamina, maxStamina }` 字段名） |
| `stats.daily` | `{ cur, max }` | 否 | 日常活跃进度（也兼容 `{ dailyActivation, maxDailyActivation }` 字段名） |
| `stats.bp` | `{ cur, max }` | 否 | 通行证等级进度（也兼容 `{ curLevel, maxLevel }` 字段名） |

---

## 4. 极简本地调试 Mock 服务示例（Node.js）

保存为 `mock-companion.mjs` 并执行 `node mock-companion.mjs`，随后在 WE 属性栏填入 `http://127.0.0.1:37210/v1/endfield/card` 即可联调：

```js
import http from 'node:http';

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/v1/endfield/card' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      user: { name: '管理员', uid: '100000001', level: 60, avatarUrl: '' },
      stats: {
        stamina: { cur: 196, max: 240 },
        daily: { cur: 100, max: 100 },
        bp: { cur: 48, max: 60 }
      }
    }));
    return;
  }
  res.writeHead(404);
  res.end('Not Found');
});

server.listen(37210, '127.0.0.1', () => {
  console.log('Mock companion listening at http://127.0.0.1:37210/v1/endfield/card');
});
```
