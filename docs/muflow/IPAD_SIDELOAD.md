# MuFlow iPad 自签与侧载

MuFlow 的 iPad 版本供个人使用，安装路线是先在 macOS 上构建未签名 IPA，再由用户在自己控制的 Apple 环境中签名，最后使用自行选择的侧载工具安装。未签名 IPA 是构建中间产物，不能直接安装到 iPad。

## 在 macOS 上构建未签名 IPA

构建电脑需要项目要求的 Xcode、命令行工具、XcodeGen、Node.js 24 和 npm。仓库没有把 Apple 账号或签名材料放进构建步骤。

在仓库根目录运行：

```sh
npm ci
npm run build:mobile
npm run sync:mobile:ios
xcodegen generate --spec ios/project.yml
bash ios/ci/package.sh "$PWD/.tmp/ios-dist"
```

脚本使用 `CODE_SIGNING_ALLOWED=NO` 构建 arm64 真机包，并检查设备族、最低系统版本、资源许可文件及签名状态。打包后还会逐个比对 IPA 中的 WebBundle 文件与本次构建结果。1.2.17 的构建号为 24，输出文件为 `.tmp/ios-dist/MuFlow-iOS-1.2.17-unsigned.ipa`。

在 Windows 上可以从 GitHub Actions 手动运行 `ios-unsigned.yml`。选择包含待测改动的开发分支，核对任务对应的提交，再下载 `MuFlow-iOS-unsigned` 并解压。用 `Get-FileHash -Algorithm SHA256` 核对 IPA 与随附的 `.sha256` 文件。此工作流使用 macOS 和 Xcode，不会发布 Release。

## 签名与安装

1. 把未签名 IPA 交给自己控制的 macOS 签名环境。使用个人 Apple 开发者账号、对应证书和 provisioning profile 完成签名。
2. 在签名工具自己的界面登录 Apple 账号。不要把密码、验证码、证书私钥、`.p12` 或 `.mobileprovision` 发给代理或放入仓库。
3. 选择由你控制、支持个人签名安装的侧载工具，把签名后的 IPA 安装到自己的 iPad。
4. 第一次安装前确认 iPadOS 版本满足最低要求，并按 iPad 和安装工具的提示信任开发者应用。

当前没有指定某个签名或侧载工具。请根据自己的 Apple 账号、设备和工具当时的官方说明选择流程。未签名文件不可直接安装，也不能从 GitHub Release 下载后跳过签名步骤。

## 更新

1. 用新源码重新构建 IPA，并先检查构建版本和校验结果。
2. 使用与已安装版本兼容的 Apple 团队、签名身份和 provisioning profile 重新签名。
3. 通过同一侧载工具安装新包。保留原应用并执行覆盖更新，避免先卸载，以减少本机历史、收藏和设置丢失的风险。
4. 如果签名或 provisioning profile 已失效，按签名工具提示重新签名并安装。具体有效期取决于账号与签名方式，项目不承诺固定期限。

如果安装工具提示 Bundle ID、签名身份或版本不兼容，先停止更新并核对新旧包，不要为了绕过提示而删除旧应用。当前 iPad Bundle ID 是 `app.muflow.ios`，最低系统版本为 iPadOS 15.0。

## 隐私与分发边界

- 签名凭据、证书、私钥、provisioning profile、Cookie 和个人观看数据只保存在用户控制的环境中。
- 不配置 GitHub Actions Apple 签名密钥。GitHub 云端构建是可选项，上传和公开 Release 仍需对应任务授权。
- 保留上游与第三方许可文件。发布修改版前先复核包含的 AGPL-3.0 代码义务。
- 未签名 IPA 不能代表已完成真机安装验收。本项目未在本次工作中连接或操作 iPad。

Android 的本地 APK、签名前置条件和更新方法见[Android 与 iPad 安装和更新指南](INSTALL_UPDATE.md)。
