# Codex Status Monitor · Installation and verification

**Windows x64** · [Back to the illustrated guide](README.en.md)

[![中文](images/lang-zh.svg)](INSTALL.md "中文") [![English (current)](images/lang-en-on.svg)](INSTALL.en.md "English")

## Before you install

Use the Codex desktop app with local plugin support and [Node.js 24](https://nodejs.org/). You can check your Node.js version with `node --version`. The plugin appears in Codex under its original name, **工作状态监视**. If it is already installed, use **Check for updates** (检查更新) in the panel.

## Ask Codex to install it

Paste the following into the Codex desktop app on your own Windows PC. Check the proposed download source and destination before granting permission. Review hooks yourself.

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

Codex needs permission to reach GitHub and work with local files. If a folder with the same name already exists, check its contents before proceeding. If an existing conversation does not recognize a first-time installation, finish the current task and reopen Codex.

## Install manually

1. [Download the Windows x64 first-time installation ZIP](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/codex-status-monitor-0.1.24-windows-x64-setup.zip). [Verify the download](#verify-the-download) before extracting it.
2. Extract the ZIP to a location you can write to and keep. Open **工作状态监视**. If your extraction tool created another outer folder, go one level deeper. Copy the full path of the folder containing `.agents`, `docs`, `plugins`, and `README.md`.
3. Open **Plugins → Add → Add plugin marketplace** in Codex. Fill in the fields below and select **Add marketplace**.
4. Under **工作状态 · 本地插件**, find **工作状态监视** and click **Install**. Keep the extracted folder in place for future updates.

| Field | Value |
| --- | --- |
| Source (来源) | The full path from step 2, such as `D:\CodexPlugins\工作状态监视` |
| Git ref (Git 引用) | Leave blank |
| Sparse paths (稀疏路径) | Leave blank |

This ZIP contains a local marketplace. Select its root folder. Do not select the inner `plugins` folder, paste the ZIP path, or use the plugin ZIP upload option.

## Verify the download

Download [SHA256SUMS.txt](https://github.com/VincentLai403/codex-work-status-monitor/releases/download/v0.1.24/SHA256SUMS.txt) from the same release. In PowerShell, open the folder containing the downloaded ZIP and run this command.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath ".\codex-status-monitor-0.1.24-windows-x64-setup.zip"
```

Compare the hash with the line for **the exact same filename** in `SHA256SUMS.txt`. Uppercase and lowercase letters are equivalent. If they differ, stop and download the correct files from this project's release page.

After extraction, use the folder at the top of this tree as **Source**.

```text
工作状态监视
├── .agents
│   └── plugins
│       └── marketplace.json
├── docs
├── plugins
├── README.md
├── ARTWORK.md
├── CHANGELOG.md
└── LICENSE
```

**Why are there two Windows ZIPs?** The `-setup.zip` archive includes the outer folder for first-time installation. The updater uses the signed package without `-setup`. Both contain the same plugin files. Compare the checksum for the ZIP you actually downloaded.

**Switch languages in the plugin.** Open the panel and select **English** next to **关闭 / 开启** (Off / On) at the top. Choose **中文** to switch back. The change takes effect immediately and is saved on this computer. Default alerts follow your language. Your own alert text stays as you wrote it.

## Review the nine hooks

Try the simulation first if you like. It does not require hook approval. To follow real tasks, open **Review hooks** (去审核钩子) or **Plugins → 工作状态监视 → Hooks**. Review the source and command for each hook before deciding whether to trust it.

| Hook | What the plugin uses it for |
| --- | --- |
| `UserPromptSubmit` | Starts tracking the main task. Follow-up input in the same turn preserves pending questions. |
| `Stop` | Marks the corresponding main task as finished. |
| `Interrupt` | Clears the interrupted task. |
| `SubagentStart` | Counts an active subtask. |
| `SubagentStop` | Stops counting that subtask. |
| `SessionEnd` | Clears task and alert records for that session. |
| `PermissionRequest` | Filters out recognized automatic reviews and tracks pending requests. It never approves or denies them. |
| `PreToolUse` | Recognizes a supported tool call that waits for user input. |
| `PostToolUse` | Clears the corresponding wait when the tool finishes. |

Return to the panel, select **Refresh connection** (刷新连接), and send a new message in a local Codex chat. The green **Hooks reviewed** (已审核钩子) status means all nine hooks are trusted and enabled. If the status cannot be verified, check the plugin's Hooks page directly.

## Updates and troubleshooting

- **Check for updates** (检查更新) looks for the latest signed release. The desktop service can also check while the panel is closed. Only **Update now** (立即更新) starts the package download.
- Updates verify the publisher's signature and package contents, back up the previous version, and refresh the panel. **Refresh panel** (刷新面板) retries loading the installed version. If a hook needs review, review it yourself.
- If verification fails, stop and check the download source. An incompatible package leaves your existing installation in place. If an installation check fails, the updater attempts to restore the previous version.
- If the icon stays busy, check for other active tasks. The plugin checks the original Codex process ID and start time locally. If both end signals are missing and the plugin cannot confirm that the process has exited, a stale task can remain visible until about two hours after its start.

[Display settings and privacy (Chinese)](../docs/USAGE.md) · [Report a bug](https://github.com/VincentLai403/codex-work-status-monitor/issues/new?template=bug.yml) · [MIT License](../LICENSE) · [Artwork terms (Chinese)](../ARTWORK.md)
