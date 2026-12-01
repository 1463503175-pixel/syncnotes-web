# SyncNotes · 快速开始

## 01 / 启动最新网页版

安装 Node.js 22+，下载 [当前源码 ZIP](https://github.com/1463503175-pixel/syncnotes-web/archive/refs/heads/main.zip) 或克隆本仓库。完整解压到本地可写目录，在项目根目录执行：

```bash
node server.js
```

打开 [桌面网页](http://localhost:8765/) 或 [移动网页](http://localhost:8765/mobile/)。Windows 也可双击 scripts/start-sync-notes.bat。基础服务无需 npm install；浏览器依赖已随仓库提供。

## 02 / 本地数据与升级

复制 .env.example 为 .env.local，根据需要配置 HOST、PORT、SYNC_NOTES_DATA_DIR 和 SYNC_NOTES_ATTACHMENTS_DIR。默认数据分别保存在项目内 data/ 和 attachments/，包括笔记、草稿、同步元数据及附件。

升级前先关闭旧服务，备份实际数据目录、附件目录及 .env.local；再替换程序源码并重新启动。不要删除或覆盖个人数据。附件迁移脚本会涉及数据变更，应备份后按需使用。

## 03 / 手机与局域网

默认 HOST=127.0.0.1，仅本机访问。需要手机连接时：

1. 在实际数据目录建立 access.json，配置 username 和 password，使用独立强密码。
2. 在可信局域网内设置 HOST=0.0.0.0 并重启；按需放行 Windows 防火墙的专用网络访问。
3. 手机和电脑连接同一可信局域网，打开电脑局域网地址的 8765 端口及 /mobile/，按提示认证。

不要直接向公网暴露此服务。HTTP 不加密认证或笔记内容；需要远程访问时应另行配置受保护的连接方案。跨设备双向同步仍需用实际设备验收。

## 04 / 附件、新闻与 AI

- 常用附件网页预览依赖项目内 public/vendor/ 资源。
- 音视频转换可配置 FFMPEG_PATH；文档文本提取可配置 PYTHON_PATH。PDF、DOCX、XLSX 的 Python 文本提取分别需要 pypdf、python-docx、openpyxl，按需安装。预览和文本提取是不同功能。
- 新闻及翻译需要外部网络；AI 为可选服务，按 .env.example 配置 API 地址、密钥和模型。
- 移动端 AI 配置接口要求访问认证，可能将 API 密钥传给已认证客户端。只在可信设备及网络启用，不要提交密钥或 access.json。

## 05 / 版本和验收

[当前网页版功能与验证范围](网页版功能与验证范围.md) · [自动检查](https://github.com/1463503175-pixel/syncnotes-web/actions)

[Windows v1.1.7](https://github.com/1463503175-pixel/syncnotes-web/releases/tag/v1.1.7) 为历史桌面包，不是当前网页版。当前源码更新日期为 2026-12-01。尚无对应的新 EXE 发布。

[返回项目首页](../README.md)
