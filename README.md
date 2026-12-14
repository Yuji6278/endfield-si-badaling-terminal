# 终末地 · 祀 八达岭终端 (`endfield-si-badaling-terminal`)

> **版本**：`v0.2.1` ｜ **类型**：Wallpaper Engine Web 壁纸 ｜ **协议**：GNU AGPLv3  
> **GitHub 主页**：<https://github.com/Yuji6278/endfield-si-badaling-terminal>  
> **Release 下载**：<https://github.com/Yuji6278/endfield-si-badaling-terminal/releases>  
> **Steam 创意工坊**（已上架 Wallpaper Engine）：[工坊页面 #3856079681](https://steamcommunity.com/sharedfiles/filedetails/?id=3856079681)

基于《明日方舟：终末地》「祀 × 八达岭长城联动」主题制作的 Wallpaper Engine 桌面终端壁纸。开箱即带官方宣传静帧底图与无缝循环基建配乐，并支持在 Wallpaper Engine 属性栏一键挂载自定义动态视频、底图、背景音乐与可选的本地伴侣数据面板。

![壁纸预览](preview.jpg)

---

## 核心特性

- **开箱即用 & 三级媒体回退**：内置八达岭联动静帧图（`shi_poster.jpg`）与高音质无缝循环基建配乐（`bgm_default.ogg`）；同时支持通过 WE 属性栏自由指定本地动态视频、静帧图片或外部音乐，视频缺失或解码失败时零延迟回退静帧，绝不白屏报错。
- **多版式时钟与水墨星期**：提供竖版/横版水墨纹理星期与两套衬线时钟版式（12/24 小时制、可选柔和渐变白底），支持自由拖拽偏移与缩放。
- **双通道音频频谱**：默认使用 Web Audio 并联分析内置 BGM 驱动频谱（调节音量不影响频谱跳动）；关闭内置 BGM 或外部音频跨源受限时，自动平滑交回 Wallpaper Engine 系统音频监听。
- **3D 鼠标视差倾角**：星期、时钟与数据面板跟随鼠标微幅透视倾斜，支持独立调节横向/纵向灵敏度（设为 `0` 即关闭）。
- **零凭据解耦的数据面板**：右下角「理智 / 日常活跃 / 通行证 / 基地等级」面板支持一键隐藏，并预留标准只读本地 HTTP 接口，壁纸前端不接触任何账号密码或登录令牌。

---

## 快速导入 Wallpaper Engine

> **最省事方式**：本项目已上架 Steam 创意工坊，可直接在 [Steam 创意工坊 #3856079681](https://steamcommunity.com/sharedfiles/filedetails/?id=3856079681) 一键订阅使用；如需离线部署或自行二次修改，请按下方本地导入步骤操作（本仓库根目录即为完整的 WE Web 工程结构，无需编译构建）：

### 方式一：放入 `myprojects` 目录（最推荐，完整加载右侧属性栏）
1. 点击右上角 **Code → Download ZIP**（或前往 **Releases** 下载发布包）。
2. 将解压后的文件夹（保持纯英文目录名，例如 `endfield-si-badaling-terminal`，确保里面直接能看到 `project.json` 和 `index.html`）复制到 Wallpaper Engine 安装目录下的：
   ```text
   ...\steamapps\common\wallpaper_engine\projects\myprojects\endfield-si-badaling-terminal
   ```
3. 重启或刷新 Wallpaper Engine，在 **「已安装」** 列表中即可直接看到 **「终末地 祀 八达岭终端」**，点击应用并在右侧属性栏按需调整配置。

### 方式二：通过壁纸编辑器打开
1. 将发布包解压到本地**纯英文路径**（避免部分 WE 版本因中文/空格路径导致配置项匹配异常）。
2. 打开 Wallpaper Engine → 顶栏 **「壁纸编辑器」** → **「打开项目」**（或左上角 **文件 → 打开**），选中解压目录中的 `project.json` 即可预览并应用。

> **注意**：不建议直接使用主界面左下角「打开离线壁纸」选中 `index.html`，该入口在部分 WE 版本下可能不会加载 `project.json` 中的自定义属性面板。

---

## 挂载动态背景视频（可选）

出于尊重第三方素材版权的考虑，本仓库**不包含**任何第三方动态视频文件，默认以 `assets/image/shi_poster.jpg` 静帧背景运行。如需叠加动态视频（例如 Steam 创意工坊 `3824531709`「祀」的循环视频，或其他任意个人收藏视频），任选以下两种方式之一即可：

### 方式一：在 WE 属性栏直接指定 WebM 视频（推荐）
1. 确保「背景与角色 → 背景模式」为 **动态视频（无视频时自动静帧）**。
2. 在 **「自定义背景视频（支持 WebM）」** 中点击浏览，选中本地 `.webm` 视频文件。
   > Wallpaper Engine 的 Web 壁纸原生文件选择器仅支持选择 `.webm` 视频与图片；如果你手头是 `.mp4`（例如工坊 `3824531709` 的 `12月4日(5).mp4`），建议按下方命令转为 `.webm`，或直接放入 `assets/video/` 走方式二加载。

### 方式二：放入壁纸目录离线自带（无需长期保留原工坊订阅）
将视频文件复制到本壁纸目录的 `assets/video/` 下，并按以下优先级命名之一：
- `bg.webm`（最推荐）
- `bg.mp4`
- `shi_base.webm`
- `shi_base.mp4`

保持 WE 属性栏「自定义背景视频」留空，壁纸即会自动检测并加载。完成后即可取消订阅原视频工坊壁纸，不占双份磁盘空间。

> **解码兼容性提示**：Wallpaper Engine 内置 Chromium 开源引擎对 **WebM（VP8 / VP9 / AV1）** 支持最稳定，部分 H.264 编码的 `.mp4` 可能出现无法解码并自动回退静帧的情况。若遇到 `.mp4` 无法播放，可用 `ffmpeg` 转为 WebM：
> ```bash
> ffmpeg -i input.mp4 -c:v libvpx-vp9 -crf 28 -b:v 0 -an assets/video/bg.webm
> ```

### 媒体读取优先级总览
- **视频**：WE「自定义背景视频」 → `assets/video/{bg,shi_base}.{webm,mp4}` → 自动回退静帧底图
- **静帧底图**：WE「自定义静帧底图」 → `assets/image/shi_poster.jpg`
- **背景音乐**：将任意 `.ogg` / `.mp3` / `.flac` / `.wav` 放入 `assets/audio/`，并在属性栏「自定义音乐文件名」填入文件名（例如 `my_bgm.mp3`）即可即时切换；留空自动播放内置无缝循环 `assets/audio/bgm_default.ogg`（注：WE 原生文件选择器不支持选取音频文件，因此采用目录+文件名方式以支持全音频格式）。

---

## 属性栏配置说明

| 分组 | 配置项 | 说明 |
| --- | --- | --- |
| **星期** | 显示星期 / 星期版式 / X·Y 偏移 / 大小 | 支持独立显示开关，横板 / 竖版两种样式 |
| **日期时间** | 显示日期时间 / 版式 / X·Y 偏移 / 大小 / 制式 / 渐变白底 | 支持独立显示开关，版式 1 / 版式 2 与 12/24 小时制切换 |
| **频谱** | 显示频谱 / 偏移 / 大小 / 灵敏度 / 竖条数量 / 条间距 / 亮度 / 重力 | 默认 120 根竖条，支持内置 BGM 与系统音频双通道 |
| **数据面板** | 显示数据面板 / X·Y 偏移 / 大小 / 本地数据接口 / 更新数据 | 支持独立显示开关；接口留空时不发任何网络请求 |
| **背景与角色** | 背景模式 / 自定义背景视频 / 自定义静帧底图 / 缩放 / 水平偏移 | 支持动态视频（WE 文件框支持 WebM）、自定义静帧图片；Live2D 槽位预留 |
| **面板倾角** | 横向灵敏度 / 纵向灵敏度 | 调整鼠标 3D 视差幅度，设为 `0` 关闭 |
| **背景音乐** | 播放 / 音量 / 自定义音乐文件名 | 内置无缝循环 OGG 基建配乐，放入 `assets/audio/` 填文件名即可替换任意格式音频 |

---

## 对接本地账号数据面板（可选）

右下角数据面板默认处于未连接状态，如果不使用该功能，直接在属性栏关闭 **「显示数据面板」** 即可。

如需实时展示理智、日常活跃、通行证与基地等级，只需在本地运行符合只读 JSON 规范的伴侣服务，并在 WE 属性栏的 **「本地数据接口」** 填入地址（例如 `http://127.0.0.1:37210/v1/endfield/card`）。

- 完整接口协议、CORS 要求与 Node.js 调试示例见：[docs/companion-api.md](docs/companion-api.md)。
- 该接口可直接对接后续开源的统一签到伴侣服务（`agent-checkin-hub`），也可由用户用几十行本地脚本自行实现。

---

## 致谢与版权声明

1. **开源协议**：本项目原创 HTML / CSS / JavaScript 代码与自制 UI 贴图均以 **GNU Affero General Public License v3.0（AGPLv3）** 协议开源，详见 [LICENSE](LICENSE)。
2. **架构致谢**：整体 16:9 终端布局思路与属性面板设计参考了开源项目 [Entropy-Increase-Team/endfield-wallpaper](https://github.com/Entropy-Increase-Team/endfield-wallpaper)（Steam 创意工坊 `3672679344`，原作者 `@SkillyNotFound`，AGPLv3）。本项目前端代码均为独立重写，仍遵循 AGPLv3 开源并向原作者与原画师致谢。
3. **官方与外部素材归属**：
   - 本作品为**非官方免费同人二次创作**，**严禁任何形式的商用、收费分发或二次贩卖**。
   - 角色形象、八达岭联动宣传静帧（`assets/image/shi_poster.jpg`）及基建背景配乐（`assets/audio/bgm_default.ogg`）版权均归 **上海鹰角网络科技有限公司 / 铁痕电台** 及原画师所有，如涉侵权请联系删除。
   - 说明文档中提及的外部动态视频来源为 Steam 创意工坊 `3824531709`「祀」（作者 `Neutralの九黎`），本仓库未包含其视频文件。
4. **字体许可**：
   - `AlimamaShuHeiTi-Bold.ttf`（阿里妈妈数黑体）：免费商用授权。
   - `Amiri-Bold.ttf`：SIL Open Font License (OFL)。
   - `Caladea-Italic.ttf`：Apache License 2.0。
