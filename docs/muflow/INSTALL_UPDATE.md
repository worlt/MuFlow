# MuFlow Android 与 iPad 安装和更新指南

本指南面向第一次从源码准备 MuFlow 安装包的用户。Android 可在 Windows 上生成本地未签名 APK。iPad 的 IPA 原生构建需要 macOS 和 Xcode。两种未签名文件都不是可直接安装的最终包。

## Android 手机和平板

### 在 Windows 上构建未签名 APK

使用 Node.js 24、npm、JDK 21 和 Android SDK 37。在仓库根目录运行：

```powershell
npm ci
npm run build:mobile
Set-Location android
.\gradlew.bat :app:assembleRelease --rerun-tasks
```

APK 输出到：

```text
android/app/build/outputs/apk/release/app-release-unsigned.apk
```

本次本机生成的 APK 信息如下：

- 应用 ID 为 `app.muflow.mobile`
- 显示名为 MuFlow
- 当前版本为 `1.2.16`，版本代码为 `16`
- 最低 Android 版本为 API 24
- 文件没有签名，不能直接安装或作为已可安装的发布包分发

可在 PowerShell 中查看文件 SHA-256：

```powershell
Get-FileHash -Algorithm SHA256 .\app\build\outputs\apk\release\app-release-unsigned.apk
```

### 安装与更新

Android 系统要求 APK 已签名。当前交付物是未签名 APK，因此本次没有把它安装到手机或平板，也没有提供签名后的安装文件。后续如要安装，必须在用户控制的环境中签名，并在设备上确认允许来自所选安装来源的应用。

更新现有安装时，需要继续使用同一个 Android 应用 ID `app.muflow.mobile` 和兼容的签名密钥，且新包的 `versionCode` 必须高于已安装版本。不要先卸载旧版，卸载通常会清除应用私有数据。换用另一把签名密钥时，Android 通常无法覆盖更新，除非先移除旧版，这可能导致本机历史、收藏和设置丢失。

本指南没有生成密钥、签名 APK 或连接设备。不要把 Android keystore、密码或私钥提交到 Git，也不要把它们写进日志或发布附件。

## iPad

IPA 需要在 macOS 上构建。本机 Windows 没有 Xcode，因此本次没有生成 IPA。完整构建命令、自签和侧载步骤见[iPad 自签与侧载](IPAD_SIDELOAD.md)。

未签名 IPA 不能安装。签名后的更新应继续使用 Bundle ID `app.muflow.ios`，并由用户控制的 Apple 团队和兼容配置签名。通过原侧载工具安装新版本前，确认新旧身份匹配。不要先卸载旧版，以降低本机数据丢失风险。签名有效期由 Apple 账号和所用方式决定，失效后需要重新签名并安装。

## 安全与验收范围

- 本机历史、收藏和设置默认保存在设备上。卸载应用可能删除这些数据。
- 不把 Apple 凭据、证书、私钥、`.p12`、`.mobileprovision`、Cookie 或个人数据放进源码、构建产物、日志或 GitHub。
- 不在未授权时连接或操作真实手机、平板或 iPad。本次只做电脑端构建与包检查，没有进行真机安装验收。
- 保留应用内和仓库中的上游、第三方许可声明。公开分发修改版前复核相关许可证义务。
- GitHub 推送、Release 发布和任何签名操作均不属于本指南授权范围。
