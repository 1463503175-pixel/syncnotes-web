<div align="center">

<br>

<img src="docs/assets/syncnotes-mark.svg" width="88" alt="SyncNotes">

<h1>SyncNotes</h1>

<h3>A quieter place for everything worth keeping.</h3>

<p><strong>记录生活，整理知识，把值得留下的事留在自己手中。</strong></p>

<p>本地优先的个人记事本 · 丰富的媒体与文档 · 桌面与移动网页 · 可选 AI</p>

<a href="https://github.com/1463503175-pixel/syncnotes-web/archive/refs/heads/main.zip"><img alt="Download web source" src="https://img.shields.io/badge/Download%20web%20source-287A60?style=for-the-badge&amp;logo=github&amp;logoColor=white"></a>
<a href="docs/GETTING_STARTED.md"><img alt="Quick start" src="https://img.shields.io/badge/Quick%20start-24292F?style=for-the-badge"></a>

<br>

<a href="#what-you-can-do">功能</a> &nbsp;·&nbsp; <a href="docs/GETTING_STARTED.md">安装与配置</a> &nbsp;·&nbsp; <a href="docs/网页版功能与验证范围.md">验证范围</a> &nbsp;·&nbsp; <a href="https://github.com/1463503175-pixel/syncnotes-web/issues">反馈</a>

<sub>Web source · 2026-12-01 · Node.js 22+ · MIT License</sub>

<br><br>

</div>

<img src="docs/assets/syncnotes-hero.svg" width="100%" alt="Keep what matters. Make it yours.">

## Your notes. Your space.

SyncNotes 将笔记、草稿、时间线、媒体画廊和文档预览集中到个人工作空间。服务运行于自己的电脑，默认数据保存在本地；手机可通过配套移动网页访问。新闻和 AI 作为可选能力，不是基础记录功能的必需依赖。

## What you can do

<table>
<tr>
<td width="50%" valign="top">
<h3>01 &nbsp; Write &amp; organize</h3>
<b>把想法变成可查找的记录</b>
<p>笔记编辑、草稿、搜索筛选、历史时间线与沉浸式阅读。</p>
</td>
<td width="50%" valign="top">
<h3>02 &nbsp; Collect &amp; revisit</h3>
<b>不止文字，也保留完整素材</b>
<p>支持图片、音视频和文档附件，以及常用 PDF、DOCX、表格等格式的预览能力。</p>
</td>
</tr>
<tr>
<td valign="top">
<h3>03 &nbsp; Desktop &amp; mobile</h3>
<b>同一个服务，两种阅读体验</b>
<p>独立移动网页、本地缓存与服务端同步接口；局域网访问需正确配置认证和网络。</p>
</td>
<td valign="top">
<h3>04 &nbsp; Read &amp; explore</h3>
<b>在记录之外连接新的信息</b>
<p>新闻源订阅、阅读历史、可选翻译、AI 写作辅助、草稿生成与对话。</p>
</td>
</tr>
</table>

## What's new · December 2026

本次上传更新的是**网页版源码**，不是 Windows 安装包。

- 新增完整移动网页目录与移动端交互资源。
- 更新桌面编辑、沉浸浏览、顶部卡片与媒体附件预览。
- 新增新闻服务模块及新闻订阅、阅读、翻译相关接口。
- 随项目提供 PDF、文档、表格和富文本预览所需的浏览器资源。
- 更新 Windows 启动脚本、附件迁移工具和环境配置示例。

详见 [网页版功能与验证范围](docs/网页版功能与验证范围.md)。

## Get started

安装 Node.js 22 或更新版本，下载本仓库源码，在解压后的目录执行：

```bash
node server.js
```

| 使用方式 | 地址 |
|:--|:--|
| 桌面网页 | [localhost:8765](http://localhost:8765/) |
| 移动网页 | [localhost:8765/mobile/](http://localhost:8765/mobile/) |
| Windows 启动脚本 | [scripts/start-sync-notes.bat](scripts/start-sync-notes.bat) |

默认仅监听本机回环地址。局域网访问、AI 配置、可选媒体和文档依赖见[快速开始](docs/GETTING_STARTED.md)。

> 升级前备份 data/ 和 attachments/ 以及本地配置，不要用下载包覆盖个人数据。启用 AI 或新闻功能时，相关请求可能发送到外部服务；本地优先不等于所有操作均离线。

## Explore the project

| Module | 入口 |
|:--|:--|
| Web workspace | [public/](public/) |
| Mobile workspace | [mobile/](mobile/) |
| Local service | [server.js](server.js) |
| News engine | [lib/news.cjs](lib/news.cjs) |
| Attachment tools | [tools/](tools/) · [预览模块](public/attachment-preview.js) |
| Configuration | [.env.example](.env.example) · [使用指南](docs/GETTING_STARTED.md) |
| Verification | [GitHub Actions](https://github.com/1463503175-pixel/syncnotes-web/actions) · [功能与验证范围](docs/网页版功能与验证范围.md) |

<details>
<summary><strong>历史桌面版本 · Legacy Windows release</strong></summary>

[Windows v1.1.7（2026-07-08）](https://github.com/1463503175-pixel/syncnotes-web/releases/tag/v1.1.7) 是历史桌面发行版，不包含 2026-12-01 上传的最新网页源码。旧桌面版的说明仍保存在 [历史发行文档](releases/1.1.7/)。

当前未发布新的 Windows 安装包。请优先下载上方最新网页源码。

</details>

<details>
<summary><strong>Validation &amp; privacy</strong></summary>

原上传记录报告了 1600、900、390 px 三种宽度的沉浸浏览及顶部卡片专项验收；跨设备双向同步和外部 AI、翻译接口尚未实测。仓库自动检查覆盖语法与隔离本地服务冒烟测试，不代替完整浏览器、真实手机或外部服务验收。

局域网访问前请配置认证，仅在可信网络使用；HTTP Basic 认证本身不加密传输。不要直接暴露在公网。真实笔记、附件、API 密钥及本机配置不应进入公开 Git 仓库。

</details>

---

<div align="center">

<sub>SyncNotes · Local-first by design. Personal by nature. · <a href="LICENSE">MIT</a></sub>

</div>
