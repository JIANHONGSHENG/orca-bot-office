# Orca Bot 办公室

在 Orca 右侧栏把 Bot 排成一间像素办公室。给常用 Bot 安排工位，一眼看到谁在忙、谁空闲、谁在等你确认。点击任务标题即可打开原会话。

![Orca Bot 办公室展示。六个模拟 Bot 的像素工位显示忙碌、空闲、待确认和已暂停状态。](docs/bot-office-demo.png)

*展示图使用虚构的 Bot、任务和主机。*

## 安装

需要 Orca 桌面版 **1.4.311 或更新版本**。安装前先打开 Orca，并进入任意工作区。

### 从安装包安装

下载并解压安装包，运行系统对应的安装脚本。核对 Orca 显示的权限后，输入 `y` 确认。[下载 v0.2.1 安装包](https://github.com/JIANHONGSHENG/orca-bot-office/releases/download/v0.2.1/Orca-Bot-Office-v0.2.1.zip)

| 系统 | 安装入口 |
| --- | --- |
| macOS | 双击 `Install-Orca-Bot-Office.command` |
| Windows | 双击 `Install-Orca-Bot-Office.cmd` |

如果系统限制运行安装脚本，可以按包内的 `Readme-ZH.txt` 使用终端安装。macOS 已验证首次安装流程。Windows 已验证安装脚本语法和 CLI 路径查找，实机安装待验证。

### 从源码安装

下载或克隆本仓库，在含 `orca-plugin.json` 的目录打开终端。若终端找不到 Orca CLI，可在 Orca 的 **Settings → General → Orca CLI** 注册后重开终端。

macOS

```sh
orca plugin install "$(pwd)" --environment local --json
```

Windows PowerShell

```powershell
orca.exe plugin install (Get-Location).Path --environment local --json
```

首次安装时，检查 Orca 返回的权限和路径，再运行它给出的审批命令。进入任意工作区，在右侧栏打开 **Bot 团队看板**，面板内的标题为 **Bot 办公室**。

## 使用

1. 点击「添加 Bot」，搜索已有 Bot，点击「加入」或将它拖到看板。
2. 点击状态筛选，可集中看忙碌、空闲或待确认的成员。看板打开时，每 8 秒尝试刷新一次。
3. 点击带下划线的任务标题，在 Orca 中查看对应会话。有历史记录的空闲成员会显示最近任务。

看板支持本机及 Orca CLI 可访问的已配对主机。空闲表示 Orca 当前未报告活跃或待确认的会话。无法取得完整状态时，看板会显示「状态未知」。

## 权限与数据

插件的后台进程属于 Orca 的 Trusted Worker，以当前系统账户运行。它调用 Orca CLI 读取 Bot、工作区和会话状态。任务没有标题时，卡片可能显示原提示词的片段。跨主机读取通过 Orca 已有的配对连接。

插件存储只持久化已选成员的标识、名称和主机。项目没有内置遥测或上传服务。分享截图时，建议使用模拟团队，因为真实工位可能显示任务内容。

## 开发与验证

面板使用 HTML、CSS 和原生 JavaScript，像素工位通过 Canvas 绘制。无需安装 npm 依赖或构建。

```sh
orca plugin validate . --json
orca plugin test . --json
```

在 Windows PowerShell 中将上述命令的 `orca` 换为 `orca.exe`。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。
