# Codex Status Monitor

**Created by VinCL** · Windows x64 · Local plugin for Codex · v0.1.24 Beta

**When Codex gets to work, your Shiba starts typing.** 🐾 Keep writing or editing your video. A quick glance at your desktop tells you whether Codex is busy or your Shiba is napping on the keyboard. When Codex needs your input, a little sign pops up above the icon.

✨ Make it yours with a photo or GIF, custom colors, and your own alert text. You decide which indicators stay on your desktop. ( •̀ᴗ•́ )و

![The same Shiba asleep, typing while several tasks run, and waiting for your input](images/demo-en.gif)

*Three states, one Shiba. Only one icon appears on your desktop.*

**Available for Windows x64. A Mac version is coming soon.**

**[Download for Windows x64](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/codex-status-monitor-0.1.24-windows-x64-setup.zip)** · [Ask Codex to install it](INSTALL.en.md#ask-codex-to-install-it) · [Install manually](INSTALL.en.md#install-manually) · [Version history](#version-history) · [User guide (Chinese)](../docs/USAGE.md)

[![中文](images/lang-zh.svg)](README.md "中文") [![English (current)](images/lang-en-on.svg)](README.en.md "English")

**🌐 Switch languages in the plugin.** Open the panel and select **English** next to **关闭 / 开启** (Off / On) at the top. Choose **中文** to switch back. The change takes effect immediately and is saved on this computer. Default alerts follow your language. Your own alert text stays as you wrote it.

## What your Shiba is telling you

| Indicator | What it means |
| --- | --- |
| ⚡ Yellow lightning bolt | In Auto mode, the bolt uses the speed signal for the current turn when available. Otherwise it checks the thread speed setting first, then the model preference. The bolt indicates a setting only. |
| 🌈 Reasoning effort bar | Orange means Extra High, purple means Ultra, and a moving rainbow means Persistent. Color shows the effort level. Bar length does not indicate task progress. |
| 🐾 Parallel tasks | In Auto mode, this appears when two or more tasks are active. The default shape is a circle. The demo uses a paw print. |
| 🔔 Alert above the icon | A question or permission request needs your input. Requests identified as automatically reviewed by Codex do not trigger this alert. |

## 🎨 Want a different desk buddy?

Under **Icon** (图标), choose the default keyboard Shiba, Star Trail (星轨), or your own image or GIF.

| Built-in keyboard Shiba | Custom image, text, and colors |
| --- | --- |
| ![Keyboard Shiba with an alert](images/keyboard-en.png) | ![A custom image with personalized alert text and indicator colors](images/star-en.png) |

- **🖼️ Images and animation**　Open **Custom image** (自定义图片) and select **Upload image** (上传图片). PNG, JPEG, WebP, and GIF files up to 16 MB are supported. Your image keeps its original colors. Choose **Pulse**, **Bounce**, or **Spin** for the working animation. For the Shiba, adjust typing speed and breathing rate during sleep.
- **💬 Alert text**　Under **Confirmation alert** (确认提醒), enter up to 16 characters. Clear the field to restore the default. You can turn off the exclamation mark separately.
- **🎨 Colors and finishes**　Star Trail, the parallel task indicator, and alerts each have their own color settings. Use a preset, pick a color, or select **Sync** (同步) to follow the current reasoning effort level. The parallel indicator, reasoning bar, and alert support solid and frosted finishes. You can adjust the opacity of the frosted background.
- **📍 Size and position**　The icon starts unlocked. Drag it into place, then hover over it to lock or hide it. Adjust the icon size and opacity to suit your desktop. The alert scales with the icon.

![Image upload, alert text, exclamation mark toggle, and color controls](images/custom-en.png)

### 🎛️ Choose which indicators appear

Under **Parallel reasoning** (并行推理), set the lightning bolt, reasoning effort bar, and parallel task indicator independently.

- **Always** (常驻) keeps the indicator on screen even when idle. A pinned bolt or paw does not confirm that fast mode or parallel tasks are active.
- **Auto** (自动) is the default. The bar appears during work, the bolt appears when a fast-mode signal is detected during work, and the parallel indicator appears when multiple tasks are active.
- **Off** (关) hides just that indicator. It leaves other indicators and Codex tasks alone.

**You can change the paw print, too!** Under **Parallel style** (并行样式), choose a circle, flower, pill, shield, star, or paw print. Resize the group below the icon or adjust its vertical position. You can also change the width of the reasoning bar and the duration of its rainbow animation cycle.

![Independent display settings, six indicator shapes, colors, and finishes](images/switches-en.png)

## 📦 Bring it to your desktop

You'll need Windows x64, the Codex desktop app with local plugin support, and [Node.js 24](https://nodejs.org/). Choose either installation method below. If the plugin is already installed, select **Check for updates** (检查更新) in its panel.

### Ask Codex to install it

Paste the following into the Codex desktop app on your Windows PC. Review the download source and destination before allowing network and file access. Review the hooks yourself.

```text
Please install the latest public release of this plugin on my Windows PC.
https://github.com/VincentLai403/codex-work-status-monitor

First check Codex, Node.js 24, and any existing installation. Keep my images and settings.
Download only the first-time installer ending in -windows-x64-setup.zip from this
repository's Releases. Verify its SHA-256 against SHA256SUMS.txt from the same release.
Stop if the checksum does not match. Extract the ZIP to a permanent, writable location.
Add the extracted 工作状态监视 folder as a local marketplace and install 工作状态监视.
Leave hook approval to me. Tell me the installed version, path, and how to open the panel.
```

If your device policy restricts automated installation, follow the manual instructions below where permitted. After a first-time command-line installation, an existing chat may not recognize the plugin until you finish the current task and reopen Codex.

### Install manually

1. **[Download the first-time installation ZIP](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/codex-status-monitor-0.1.24-windows-x64-setup.zip)** ending in `-windows-x64-setup.zip`. [Verify the checksum](INSTALL.en.md#verify-the-download), then extract it to a writable location you can keep. It contains a single folder named **工作状态监视**.
2. **Copy the folder path.** Open **工作状态监视**. Look for `.agents`, `docs`, `plugins`, and `README.md` together. Copy this folder's full path from the File Explorer address bar. If your extractor created an extra outer folder, use the inner **工作状态监视** folder.
3. **Add a marketplace.** In Codex, open **Plugins → Add → Add plugin marketplace**. Paste the folder path into **Source**. Leave **Git ref** and **Sparse paths** blank. Select **Add marketplace**. Use the extracted folder path here. A ZIP path will not work.
4. **Install the plugin.** Find **工作状态监视** in **工作状态 · 本地插件** and select **Install**. Keep the extracted folder for future updates.

**Try the preview.** Open the panel and switch between idle and working under **Status simulation** (状态模拟). The simulation controls affect the preview only. Appearance settings on the right also apply to the desktop.

![Settings panel with a simulated task on the left and appearance settings on the right](images/panel-en.png)

*The screenshots show simulated task, hook review, and update states.*

## Follow real Codex tasks

You can skip this step if you only want to try the preview. To follow live tasks, read [what the nine hooks do](INSTALL.en.md#review-the-nine-hooks). Select **Review hooks** (去审核钩子), check the source and commands, and decide which hooks you trust. If the shortcut does not open, go to **Plugins → 工作状态监视 → Hooks**.

| Awaiting review | All nine hooks trusted and enabled |
| --- | --- |
| ![Red button to review the hooks](images/review-en.png) | ![Green button confirming review](images/reviewed-en.png) |

Return to the panel and select **Refresh connection** (刷新连接). Once you see **Hooks reviewed** (已审核钩子), send a new message in a local Codex chat. Check that the icon responds when the task starts and ends.

## Update from the panel

The plugin periodically checks this repository's GitHub Releases for a signed update manifest. You can also select **Check for updates** (检查更新). While the desktop service is running, it can notify you even with the panel closed. **The update package downloads only after you select Update now (立即更新).**

![Update button beside the panel title](images/update-en.png)

*This example shows where to update from 0.1.21 to 0.1.22.*

The plugin verifies the signature and files, backs up the installed version, installs the update, and refreshes the open panel. If **Refresh panel** (刷新面板) appears, select it to retry. Saved images, position, and preferences carry over. Review any changed hooks yourself. Incompatible packages leave your current version in place. [Update details and troubleshooting](INSTALL.en.md#updates-and-troubleshooting)

## Good to know

- **Still typing after a task ends?** Check other chats and subtasks first. After a restart, the plugin clears entries for Codex processes it can confirm have exited. If end events are missing and the plugin cannot confirm that the original process has exited, the icon may stay busy until about **two hours after the task started**. A task running longer than two hours may also stop being counted early. Use Codex to confirm the actual task state.
- **Alert limitations.** Missing approval metadata can cause a false alert. A quick click, a keyboard shortcut to skip a question, or several questions at once can delay dismissal. Task tracking in regular ChatGPT chats has not been verified.
- **Local data.** The plugin stores the associated Codex process ID and start time locally to check task status. For active tasks, it reads the thread speed setting, the approval mode, and new question and answer events locally. It can use Windows accessibility APIs to read the effort selector in the foreground Codex window while idle with a persistent indicator, or the Skip button for a single pending question. It does not click, approve requests, or save conversation text. Update requests do not include conversations, images, or personal settings. [Data handling details (Chinese)](../docs/USAGE.md#真实任务与数据)
- **Disable or uninstall.** Find **工作状态监视** in Codex plugin management. Disabling or uninstalling the plugin can leave the extracted folder and local preferences in place. Keep any database containing personal images private.

## 🧡 Help look after the Shiba

[Report a bug](https://github.com/VincentLai403/codex-work-status-monitor/issues/new?template=bug.yml) · [Suggest a feature](https://github.com/VincentLai403/codex-work-status-monitor/issues/new?template=feature.yml) · [Development guide](../docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

**VinCL** created this independent community project. It is unaffiliated with OpenAI. The code uses the [MIT License](../LICENSE). Keep the copyright and license notices when distributing it. **The Shiba artwork has a separate license** for use and distribution with this plugin and versions maintained as modifications of it. Retain the artwork license and original credit. If you change the artwork, credit the person who changed it and describe the main changes. For other uses, read the [artwork terms (Chinese)](../ARTWORK.md) and [request permission](https://github.com/VincentLai403/codex-work-status-monitor/issues/new?template=artwork.yml). [Third-party notices](../plugins/status-icon/desktop/vendor/LICENSE.txt)

## Version history

| Version | What changed |
| --- | --- |
| **v0.1.24 Beta** | **Fewer false alerts and a more accurate fast mode indicator.** After you upgrade from v0.1.22, the Shiba skips alerts for recognized automatic reviews. When an automatically reviewed operation finishes, the plugin uses its ID, if available, to avoid clearing a separate request that still needs your approval. The bolt checks the current turn’s fast mode signal first, then the thread setting, then the model preference. If a review or fast mode record is partly written when monitoring starts, the plugin can read it once it’s complete. |
| **v0.1.23 Beta · Internal validation only (unreleased)** | Tested how the plugin distinguishes automatic reviews from manual approvals and follows each thread’s fast mode setting. These fixes first shipped in v0.1.24. |
| **v0.1.22 Beta** | **Fixed a stuck busy indicator after restarting Codex.** If an interrupted task never sent a stop event, the plugin now checks whether its original Codex process has exited. It removes only confirmed stale entries. Other active chats and subtasks still count. |
| **v0.1.21 Beta** | **Added Chinese and English language controls.** Choose a language next to the on/off switch. The panel remembers your choice. Built-in alerts follow the selected language, and custom messages keep their original text. Each guide now has matching screenshots. |
| **v0.1.20 Beta** | **First public release for Windows.** The desktop icon shows when Codex is working, idle, or waiting for confirmation. Keep the default keyboard Shiba or use your own image or GIF. Customize alert text and colors, configure the speed, reasoning effort, and parallel task indicators independently, and install signed updates from the panel. |
