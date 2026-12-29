# 工作状态监视 · 安装与校验

目前仅提供 Windows x64 版，Mac 版即将推出。　[返回图文首页](README.md)

[![中文（当前）](images/lang-zh-on.svg)](INSTALL.md "中文") [![English](images/lang-en.svg)](INSTALL.en.md "English")

## 两种安装方式，任选一种

安装前准备好支持本地插件的 Windows 版 Codex 和 [Node.js 24](https://nodejs.org/)。已有本插件的用户可以直接在面板里点「检查更新」。

### 让 Codex 帮我安装

在自己的 Windows 电脑上打开 **Codex 桌面客户端**，把下面这段话发给它。项目链接已经包含在内。请核对它提出的下载来源和保存位置，再决定是否允许联网和安装。

```text
请帮我在这台 Windows 电脑上安装这个项目的最新正式版。
https://github.com/VincentLai403/codex-work-status-monitor

先检查 Codex、Node.js 24 和已有安装，保留原有图片和设置。
从上面仓库的 Releases 下载以 -windows-x64-setup.zip 结尾的首次安装包。
用同一版本的 SHA256SUMS.txt 核验下载文件，校验不通过就停下。
解压到可写、准备长期保留的位置。用解压出的「工作状态监视」文件夹
添加本地插件市场，安装「工作状态监视」，不要替我信任钩子。
请告诉我安装版本、保存位置和打开面板的方法。
```

电脑需允许 Codex 访问 GitHub 并操作本地文件。若已有同名目录，先核对来源，避免覆盖。首次从命令行安装后，已经打开的对话可能还没识别到插件，等当前任务结束后重开 Codex 即可。受设备策略限制时，请按下方步骤手动安装。

### 自己手动安装

1. **[下载首次安装包](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/codex-status-monitor-0.1.24-windows-x64-setup.zip)**，文件名以 `-windows-x64-setup.zip` 结尾。先[核对首次安装包](#核对首次安装包)，再选一个可写、便于长期保留的位置，点「解压到当前文件夹」。压缩包自带 **工作状态监视** 文件夹。
2. 打开这个文件夹。看到 `.agents`、`docs`、`plugins` 和 `README.md` 在同一层时，点一下资源管理器地址栏，复制这个文件夹的完整路径。如果解压软件多套了一层，继续点进里面的「工作状态监视」。
3. 在 Codex 打开 **插件 → 添加 → 添加插件市场**。按下表填写，再点「添加市场」。
4. 在 **工作状态 · 本地插件** 中找到 **工作状态监视**，点「安装」。请保留解压出的文件夹，后续更新会用到它。

| 窗口里的字段 | 怎么填 |
| --- | --- |
| 来源 | 只粘贴上一步复制的文件夹路径，例如 `D:\Codex插件\工作状态监视` |
| Git 引用 | 留空 |
| 稀疏路径 | 留空 |

选这个文件夹即可，别再进入里面的 `plugins`。本包按本地插件市场组织，请勿把 ZIP 路径填入「来源」，也不用点「上传插件压缩包」。

## 核对首次安装包

下载 [SHA256SUMS.txt](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/SHA256SUMS.txt)，在下载目录的 PowerShell 中执行以下命令。与清单中**同名文件**的 SHA-256 对照，忽略字母大小写。不一致时请停止安装。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ".\codex-status-monitor-0.1.24-windows-x64-setup.zip"
```

解压到当前文件夹后，示例结构如下。这里的盘符和上级目录可自行选择。

```text
工作状态监视  ← 将这一层的完整路径填到「来源」
├── .agents
│   └── plugins
│       └── marketplace.json
├── docs
├── plugins
│   └── status-icon
├── README.md
├── ARTWORK.md
├── CHANGELOG.md
└── LICENSE
```

## 安装之后

**插件也能切换语言。** 在面板顶部「关闭 / 开启」旁点 **English**，界面立即切换。点 **中文** 就能切回来。插件会在这台电脑上记住你的选择。默认提醒随语言切换，自己填写的提醒文字保持原样。

进入「工作状态监视」面板，先试「状态模拟」。要跟随真实任务，请先看[九项钩子的用途](../docs/USAGE.md#跟随真实任务)，核对来源及命令后自行决定是否信任。回来点「刷新连接」，发送一条新消息，观察任务开始和结束。

后续在面板点「检查更新」，出现新版后点「立即更新」。插件会核验签名、备份、安装并刷新。若钩子发生变化，请自行审核。了解[更新与故障处理](../docs/USAGE.md#从-github-更新)。

**为什么发布页里还有一个 Windows ZIP？** 文件名带 `-setup.zip` 的是首次安装包，里面已建好「工作状态监视」文件夹。不带 `-setup` 的原签名包由更新器读取。两份包里的 45 个文件逐一相同。校验时请选用与实际下载文件同名的那一行。

[显示设置与数据范围](../docs/USAGE.md)　·　[故障反馈](https://github.com/VincentLai403/codex-work-status-monitor/issues/new?template=bug.yml)　·　[代码许可](../LICENSE)　·　[柴犬授权](../ARTWORK.md)
