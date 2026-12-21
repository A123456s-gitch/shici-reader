# 拾词发布指南

## 1. 发布前检查

在提交之前确认：

- `git status --short` 中没有 `node_modules/`、`dist/`、`android/.gradle/`、
  `android/app/build/`；
- 没有 `android/keystore.properties`、`*.keystore`、`*.jks`、`.env` 或任何
  API Key；
- `README.md`、`LICENSE`、`THIRD_PARTY_NOTICES.md` 和
  `android/keystore.properties.example` 已存在。

`.gitignore` 已经覆盖这些敏感文件，但不要把真实密钥强制加入 Git。

## 2. 创建第一个 Release

建议把可执行文件作为 Release 附件，而不是只放在 Git 历史中。

1. 打开仓库的 **Releases → Draft a new release**。
2. Tag 填 `v1.1.0`，标题填 `Shici Reader 1.1.0`。
3. 正文可复制 [CHANGELOG.md](../CHANGELOG.md) 中 `1.1.0` 的内容。
4. 上传以下附件（来自 `release/` 目录）：
   - `shici-reader-v1.1.0.apk`
   - `shici-reader-web-v1.1.0.zip`
   - `LICENSE`
   - `THIRD_PARTY_NOTICES.md`
   - `PRIVACY.md`
5. 发布 Release。

重新打包 Android 时，先在从未包含密钥的本机环境里设置自己的
`android/keystore.properties`（参考
`android/keystore.properties.example`），再运行 `npm run apk:release`。
不要把 `keystore.properties` 或 keystore 作为 Release 附件。

## 3. 维护节奏

- 每个版本更新 `CHANGELOG.md`，运行 `npm test` 和 `npm run build`。
- 修改依赖后运行 `npm run notices`，同步第三方许可清单。
- 修改界面后运行 `npm run smoke`，更新 `screenshots/`。
- 发布前检查 `git status` 和 `git diff --cached`，确认没有密钥或无关文件。
- Release APK 使用固定的 release 签名密钥，并安全备份该密钥，否则无法覆盖升级。
