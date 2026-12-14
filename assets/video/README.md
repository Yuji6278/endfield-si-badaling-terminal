# 自定义背景视频放置目录

如果你希望离线携带动态背景视频（无需长期保留外部工坊订阅），可将视频文件复制到本目录，并按以下任意约定命名（按优先级顺序自动加载）：

1. `bg.webm`（推荐，Wallpaper Engine 内置 Chromium 解码兼容性最佳）
2. `bg.mp4`
3. `shi_base.webm`
4. `shi_base.mp4`

本目录内的视频文件默认已被 `.gitignore` 忽略，不会被提交到 Git 仓库。
如果目录内没有视频文件且未在 Wallpaper Engine 属性栏指定自定义视频，壁纸会自动无缝回退到 `assets/image/shi_poster.jpg` 静帧背景。
