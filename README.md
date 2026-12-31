<div align="center">

<img src="resources/app-icon.png" width="96" height="96" alt="MuFlow 应用图标" />

# MuFlow

**面向 Android 手机、平板和 iPad 的影音应用**

管理播放线路，观看弹幕，并将观看记录保存在本机。

[![Release](https://img.shields.io/github/v/release/worlt/MuFlow?style=flat-square&color=2ea44f&label=Release)](https://github.com/worlt/MuFlow/releases/latest)
[![License](https://img.shields.io/github/license/worlt/MuFlow?style=flat-square&color=blue&label=License)](LICENSE)

[下载](https://github.com/worlt/MuFlow/releases/latest) · [Android 安装](docs/muflow/INSTALL_UPDATE.md) · [iPad 安装](docs/muflow/IPAD_SIDELOAD.md) · [开发说明](docs/muflow/DEVELOPMENT_PLAYBOOK.md)

</div>

## 安装

- Android 手机和平板从 [GitHub Releases](https://github.com/worlt/MuFlow/releases/latest) 下载 `MuFlow-Android-<版本>.apk`。
- iPhone 和 iPad 使用未签名安装包，个人安装需要自行签名和侧载。请阅读 [iPad 安装说明](docs/muflow/IPAD_SIDELOAD.md)。
- 发布页提供 `SHA256SUMS.txt` 时，可用其中的 SHA-256 校验安装包。

应用不需要用户自建服务器、NAS 或网关。线路配置和观看记录保存在本机。第三方服务的可用性和内容权利由各服务方决定。

## 来源说明与第三方材料

MuFlow 是基于开源项目 PandaTV 适配的个人移动应用。上游与第三方许可材料保留在 [LICENSE](LICENSE)、[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 [`resources/`](resources/) 中。移动端弹幕代码包含 AGPL-3.0 材料。

第三方播放服务由各自运营方提供。MuFlow 不运营或保证这些服务，请遵守适用法律及各服务条款。

## 开发

开始修改前请阅读 [`AGENTS.md`](AGENTS.md)、[`tasks/plan.md`](tasks/plan.md) 和[开发手册](docs/muflow/DEVELOPMENT_PLAYBOOK.md)。项目使用 Node.js 24 和 npm。Android 构建需要 JDK 21 与 Android SDK。iOS/iPadOS 原生构建需要 macOS 和 Xcode。

```powershell
npm ci
npm run typecheck
npm test
npm run build:mobile
```

要检查原项目的上游提交，可在移动端「设置」中手动检查。自动检查默认关闭。采纳本地 `origin/master` 中已存在的上游提交后，可用以下命令更新保存的基线：

```powershell
npm run upstream:adopt -- <40位上游提交SHA>
```

该命令只使用本地 Git 对象和 `origin/master`，不会 fetch 或访问网络。

## 手机截图

以下截图均由 Redmi 真机直接采集，顶部 Android 状态栏已裁掉。页面内容和当前手机端一致。

<p align="center">
  <img src="docs/muflow/screenshots/redmi/home.png" width="320" alt="Redmi 真机 MuFlow 首页" />
</p>

| 频道 | 播放 |
| --- | --- |
| <img src="docs/muflow/screenshots/redmi/channel.png" width="260" alt="Redmi 真机频道页" /> | <img src="docs/muflow/screenshots/redmi/player.png" width="260" alt="Redmi 真机播放页" /> |

| 搜索 | 设置 |
| --- | --- |
| <img src="docs/muflow/screenshots/redmi/search.png" width="260" alt="Redmi 真机搜索页" /> | <img src="docs/muflow/screenshots/redmi/settings.png" width="260" alt="Redmi 真机设置页" /> |

### iPad

iPad 真机截图待补。
