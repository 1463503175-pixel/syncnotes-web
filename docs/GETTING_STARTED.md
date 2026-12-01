# SyncNotes 快速上手

1. 安装 Node.js 22 或更新版本。
2. 克隆仓库，在仓库目录运行 `node server.js`。
3. 打开 [桌面网页](http://localhost:8765/) 或 [移动网页](http://localhost:8765/mobile/)。

复制 `.env.example` 为 `.env.local` 可设置端口、数据目录和可选 AI 参数。默认使用项目内的 `data/` 和 `attachments/`。迁移或升级前请备份这两个目录。

- **手机访问。** 默认监听回环地址。需要局域网访问时，先在数据目录配置含 `username` 和 `password` 字段的 `access.json`，再通过 `HOST` 开启局域网监听。手机浏览器访问电脑的局域网地址及 `/mobile/`。
- **附件。** 部分媒体转换和文档文本提取依赖 FFmpeg 与 Python，可用 `FFMPEG_PATH` 和 `PYTHON_PATH` 自定义。
- **AI。** 按需设置 API 地址、密钥和模型。向移动端同步 AI 配置需要启用访问认证。

[返回项目首页](../README.md)
