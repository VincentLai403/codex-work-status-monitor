# 本地验证与打包

回到[项目首页](../README.md)。以下步骤适用于源码目录，日常使用者无需执行。建议使用 Windows x64、Node.js 24 和 Python 3.11 或更高版本。打包仅使用 Python 标准库。

## 每次发布前更新历史

在 GitHub 使用的中文首页和英文首页，以及安装包内的项目说明最下方，按版本倒序保留历史更新表。每版新增一行，写清用户能看到的变化、适用场景和重要限制，保留旧版记录。同步更新 `CHANGELOG.md`，核对版本号、示例和下载链接。发布页使用简短标题和五件附件，更新说明集中在项目首页。

## 快速检查

在项目根目录运行。测试会创建临时数据库，使用独立空目录。请勿把真实插件数据目录用作测试目录。

```powershell
node --test --test-concurrency=1 checks/verify.mjs checks/upgrade.mjs
python -B -X utf8 checks/release.py dist
```

修改根目录的代码许可或柴犬授权后，请同步插件子目录中的同名文件。打包器只打包明确列出的文件，并比对原生模块摘要、两份清单、九项钩子和解压内容。请使用全新的输出目录。输出包括本地安装版、单插件结构校验包、源码包和校验和。更新器读取文件名以 `-windows-x64.zip` 结尾的签名包。首次安装请分发由这个签名包生成的单文件夹 `-setup.zip`。源码包供开发者下载。单插件结构校验包不用于添加本地市场。直接上传到账号或远程安装未经验证。

## 确认提醒与加速闪电回归检查（Windows 0.1.24）

- 用独立测试数据模拟自动审核、人工审核和待答提问。检查自动审核不点亮确认提醒，同时另一对话或并行子任务中的人工等待仍可见。
- 在同一轮让同一工具同时出现自动审核和人工确认。给自动操作指定唯一编号，检查该操作完成时仍保留另一项人工确认的提醒，再核对人工操作完成后的状态。
- 在同一对话中切换加速开关，分别验证有明确当轮信号、仅有对话设置、仅有模型偏好和信息缺失的情况。核对当轮信号优先，缺少该信号时对话设置优先于模型偏好。对话切换或任务结束后不应串用其他任务的设置。
- 分别在开始监听前写入部分审核方式和加速设置记录，监听开始后再补全。检查完整记录生效、旧提问不再触发，并排除其他轮次的审核方式和其他对话的加速设置。

## 集成检查

以下示例使用 PowerShell。尖括号指代本机上已有的绝对路径，需替换后再运行。测试目录和插件目录必须分开。临时目录中的模拟数据可在测试后自行清理。测试不需要授权真实钩子。

```powershell
$work = '<独立的临时目录>'
$plugin = (Resolve-Path 'plugins/status-icon').Path
$exe = '<Codex 可执行文件路径>'
$modules = '<包含 Playwright 的 node_modules 目录>'
$market = (Resolve-Path 'dist/本地 安装验证').Path
$old = '<旧版市场目录>'
node checks/questions.mjs $work $plugin
node checks/effort.mjs $work $plugin
node checks/wait.mjs $work $plugin
node checks/notice.mjs $work $plugin
node checks/native.mjs $work $plugin
node checks/cadence.mjs $work $plugin
node checks/ui.mjs $modules $work $plugin
node checks/first-install.mjs $exe $work $market native
node checks/first-install.mjs $exe $work $market cli-source
node checks/first-install.mjs $exe $work $market external
node checks/upgrade-install.mjs $exe $work $old $market
```

- 桌面测试需要 Windows x64。界面测试还需要本机已安装的 Edge 与 Playwright。桌面用透明测试窗口和模拟输入，不需要移动真实鼠标。任务使用合成事件。
- 首装测试为每次调用创建独立配置，分别覆盖运行中添加并安装、外部添加来源、外部已安装后由当前服务再次登记。检查原对话和面板、旧版页面入口、图片、设置和初始钩子状态。升级测试可使用 0.1.14 起、早于目标版本的完整本地市场目录。验证 0.1.24 的公开升级路径时，请使用上一公开版 0.1.22。
- 可选演示使用已有的 `sharp` 和 `@napi-rs/canvas`。运行 `node checks/demo.mjs $modules <未使用的输出文件路径>` 可将模拟状态写成 GIF，不读取真实桌面。重建内置动画的 `checks/sprites.mjs` 会改写素材文件，只在独立开发副本中使用。
- 发布前请在新目录复测下载包，从解压后的本地来源安装，亲自核对所需权限，并检查任务开始、结束、提醒、停用与卸载。集成检查不能替代真实宿主和用户环境的验证。

## 测试签名安装

在上文的集成检查目录中，可用下列命令分别检查配色切换、钩子改动、面板改动、刷新失败重试、连续版本升级和不兼容包拦截。测试会在临时子目录中复制已解压的安装包，生成独立测试密钥，在本机模拟 GitHub 的清单、跳转和附件下载，运行隔离的 Codex 服务与无头 Edge，保留临时文件和截图。请勿分发测试产物。

```powershell
node checks/release-update.mjs $exe $work $market $modules hot
node checks/release-update.mjs $exe $work $market $modules hooks
node checks/release-update.mjs $exe $work $market $modules panel
node checks/release-update.mjs $exe $work $market $modules retry
node checks/release-update.mjs $exe $work $market $modules chain
node checks/release-update.mjs $exe $work $market $modules transport
```

## 发布 GitHub 更新

发布地址为 [VincentLai403/codex-work-status-monitor](https://github.com/VincentLai403/codex-work-status-monitor)。用户检查公开正式版，只有点击后才下载安装包。仓库内的 `plugins/status-icon/update-key.json` 仅包含验签公钥。签名工具只随源码包提供。发布者在当前 Windows 账号中用系统数据保护功能保存签名私钥，私钥应在仓库、安装来源和分发目录之外。不能把加密的私钥文件当作跨设备或重装后的恢复方案。迁移前单独安排安全的密钥恢复并验证。

1. 用独立源码副本和空目录完成测试。正式发布时沿用原公钥。只有全新独立项目才初始化自己的密钥，且必须在打包前替换为自己的公钥。换钥需另行分发可信的初始安装包。
2. 运行打包检查，逐项核对 Windows 安装包和发布源码，确认没有个人文件。签名不会检查内容是否适合发布。不要为测试用的更高版号使用正式密钥。
3. 使用与安装包完全一致的发布源码执行下面的命令。变量分别指向仓库外的密钥目录、已验证的安装包和仓库外用于暂存发布附件的目录，均使用绝对路径。

```powershell
node checks/sign-release.mjs sign $keyFolder $windowsZip $channel
```

维护工具核对原清单、只接受更高版本并写入包与签名清单。签名使用 Ed25519，绑定渠道、版本、文件名、长度、压缩包与插件目录摘要。签名工具只在本机创建附件，不会登录 GitHub 或发版。

4. 以下文件名以 v0.1.24 为例。将目标版本对应的 `codex-status-monitor-0.1.24-source.zip` 复制到同一发布目录，再运行 `python checks/first-download.py $channel`。它会核对签名包、生成仅包含一个「工作状态监视」目录的首次安装包和三项 ZIP 校验和。务必使用干净的版本目录。
5. 在 [Releases](https://github.com/VincentLai403/codex-work-status-monitor/releases) 使用与待发布版本一致的标签（示例 `v0.1.24`）创建草稿。附件应为 `codex-status-monitor-0.1.24-windows-x64-setup.zip`、`codex-status-monitor-0.1.24-windows-x64.zip`、`codex-status-monitor-0.1.24-source.zip`、`latest.json` 和 `SHA256SUMS.txt`。不要修改签名包、覆盖历史附件或上传私钥。
6. 检查草稿内容和附件，在准备正式分发时发布并设为 Latest。GitHub 的草稿和预发布版不进入本渠道。下次发布请升高版本号，用原密钥签名，并使用与清单相符的新标签和附件名。用户无需复制文件或配置更新地址。
7. 用不带账号凭据的客户端检查公开清单和固定版本附件，验证与本地签名结果一致。第一次正式发布时客户端应提示已是最新版，到下个正式版本才能做真实跨版本升级验收。

更新地址固定在 `plugins/status-icon/auth.mjs`。该仓库名也参与签名。首次发布后不要随意更换地址或签名身份。独立维护的改版请在首次构建前配置自己的公开仓库和验签公钥，避免让改版误连原项目。

### 保证用户在原面板完成更新

- 保持首次安装的启动入口、工具接口、验签公钥和安装文件结构兼容。打包器会拒绝启动入口或安装目录结构变化。面板布局、样式、交互、配色、业务逻辑和钩子内容可以随签名版本更新。请勿把需要迁移启动方式的包放入日常更新渠道。
- 在选择正式发布前，使用上一正式版安装包和干净的测试配置完成一次更新演练。上述自动测试使用临时密钥模拟后续版本。应同时核对原面板、旧对话、图标、保存的图片和设置。若涉及钩子，确认原面板更新成功，Codex 能读取新版钩子，且插件不代替用户授予权限。
- 原服务先校验新包和登记版本，再校验代码与工具接口。其他进程独立检查已登记的版本、签名和文件。面板通过只读入口获取已安装的界面文件，用浏览器内置的 Ed25519 和 SHA-256 再核验清单及界面内容，通过后才切换。界面刷新失败保留旧面板，允许点「刷新面板」重试。安装中断时参见[使用指南](USAGE.md#从-github-更新)。

### 双语面板兼容性

0.1.20 的宿主在原面板升级时逐项核对工具的输入输出结构。面板专用的 `save_appearance` 沿用原结构，使用已退役且旧面板不再发送的 `bloom` 动效选项传递语言选择。0.4 代表中文，1.6 代表英文。语言值在界面和存储层均为 `zh` 或 `en`，不从历史动效值推断。语言与外观共用修订号，在同一事务中分别写入，旧版配置记录不增加字段。不要再将此选项用于新动效。

## 依赖与兼容性

Windows 绘图使用 [Koffi 3.1.1 的 Windows x64 包](https://registry.npmjs.org/@koromix/koffi-win32-x64/-/koffi-win32-x64-3.1.1.tgz)。随附[许可证及第三方声明](../plugins/status-icon/desktop/vendor/LICENSE.txt)。市场标识和旧设置字段为兼容已安装版本而保留。桌面和面板共用星轨绘制逻辑。

[Codex 钩子说明](https://developers.openai.com/codex/hooks) · [插件显示模式](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#display-modes)
