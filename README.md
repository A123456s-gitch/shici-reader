# 拾词 · Shici Reader

**简体中文** | [English](README.en.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-1E4D40.svg)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Android%208%2B%20%7C%20PWA-1E4D40)
![Node](https://img.shields.io/badge/node-24%2B-339933)
[![CI](https://github.com/A123456s-gitch/shici-reader/actions/workflows/ci.yml/badge.svg)](https://github.com/A123456s-gitch/shici-reader/actions/workflows/ci.yml)

> 把英语文章读进耳朵里：点词发音、整句精听、中英翻译、反复听和生词本。

Shici Reader（拾词）是一个**本地优先**的英语精读应用，提供 Android APK 和可安装 PWA 两种形态。无需账号，没有开发者运营的服务器；文章、生词、学习进度和设置都保存在你的设备上。

[下载安卓版 APK](https://github.com/A123456s-gitch/shici-reader/raw/refs/heads/main/release/shici-reader-v1.1.0.apk) · [网页版安装包](release/shici-reader-web-v1.1.0.zip) · [SHA-256](release/SHA256SUMS.txt)

<p>
  <img src="screenshots/01-home.png" width="250" alt="书架首页" />
  <img src="screenshots/02-reader.png" width="250" alt="点读阅读页" />
  <img src="screenshots/03-word-lookup.png" width="250" alt="点词查词面板" />
  <img src="screenshots/12-import-documents.png" width="250" alt="PDF 与 Word 导入" />
</p>

## 功能

- **多种导入方式**：粘贴文本，或一次选择多个 PDF、Word（`.docx`）、TXT、Markdown、HTML 文件；粘贴多篇时用单独一行 `---` 分隔。
- **PDF 解析**：读取 PDF 文字层，按版面间距重新组织段落并识别标题；最多 100 页、25 MB。扫描版/纯图片 PDF 暂不支持 OCR，会明确提示。
- **Word 解析**：读取 `.docx` 的标题、段落、列表和表格文字；旧版 `.doc` 请先另存为 `.docx` 或 PDF。
- **点词即读**：轻点单词，立即听发音并查看音标、中文释义、英文释义和例句；支持常见词形还原，也可以关闭自动朗读。
- **整句精听**：切换到“整句”模式，轻点句子听整句并查看中文译文。
- **反复听**：常速 / 慢速；重复 `×1`、`×3`、`×5`、`∞` 无限循环；可随时停止。
- **离线词典**：内置 ECDICT 高频 2 万词条，断网也能查中文释义。
- **在线翻译**：免费方案使用 MyMemory，英文释义来自 Free Dictionary API；查询结果会缓存在本机。
- **可选 AI 翻译**：兼容 OpenAI Chat Completions 的接口，默认预填 DeepSeek 地址与模型；未配置或接口失败时自动回退到免费翻译。
- **生词本与句子收藏**：搜索、删除、再次播放，全部保存在本机。
- **阅读进度与字号**：自动恢复滚动位置，书架显示阅读进度，字号和自动朗读开关随时可调。
- **原生 Android 体验**：系统 TTS 朗读、返回键逐层关闭面板、安全区适配、自定义启动图和图标。
- **PWA 离线能力**：Service Worker 缓存应用外壳、字体、图标、离线词典和 PDF/Word 解析模块。

## 支持的文件格式

| 格式 | 支持情况 |
| --- | --- |
| PDF（`.pdf`） | 提取文字层并重建段落；最多 100 页、25 MB；扫描版暂不支持 OCR |
| Word（`.docx`） | 读取标题、段落、列表和表格文字；最多 25 MB |
| 纯文本（`.txt`） | 按空行分段；最多 1.5 MB |
| Markdown（`.md` / `.markdown`） | 清理标题、粗体、链接等标记后导入 |
| HTML（`.html` / `.htm`） | 提取正文、标题和块级段落 |
| 旧版 Word（`.doc`） | 不支持；请另存为 `.docx` 或 PDF |
| 加密 PDF / 扫描 PDF | 不支持；请先移除密码或使用文字版 PDF |

## 下载与安装

### Android APK

当前版本 **1.1.0**。仓库内提供：

- [`release/shici-reader-v1.1.0.apk`](release/shici-reader-v1.1.0.apk)
- [`release/shici-reader-web-v1.1.0.zip`](release/shici-reader-web-v1.1.0.zip)（PWA 静态站点）

安装 APK：

1. 把 APK 传到 Android 手机。
2. 打开 APK，按系统提示允许“安装未知应用”。
3. 安装后打开“拾词”。

说明：

- 最低系统：Android 8.0（API 26）。当前版本以自签名 release 包分发，尚未上架应用商店；后续版本会发布在 GitHub Releases。
- 只需网络权限，不读取通讯录、短信或相册。
- 朗读使用手机系统自带的 TTS 引擎；如果无法朗读，请在系统设置里安装或启用英语语音包。
- 在线翻译需要网络；离线时仍可使用内置词典和已缓存的查询结果。

### PWA

把 [`release/shici-reader-web-v1.1.0.zip`](release/shici-reader-web-v1.1.0.zip) 解压后部署到任意 HTTPS 静态托管（GitHub Pages、Cloudflare Pages、Vercel、Nginx 等）。

- 不能直接双击 `index.html`，请通过 HTTP(S) 访问。
- 在手机 Chrome 中打开后，可从浏览器菜单选择“安装应用”或“添加到主屏幕”。
- 如果要部署到 GitHub Pages，可把 `dist/` 作为发布目录。

### 从源码运行

克隆仓库或下载源码 ZIP 后，在项目目录中运行：

```powershell
git clone https://github.com/A123456s-gitch/shici-reader.git
cd shici-reader
npm ci
npm run dev
```

需要 Node.js 24 或更新版本。

## 使用说明

1. **导入**：首页点击“导入文章”。粘贴文本时标题可以留空，会自动使用正文第一行；一次粘贴多篇用单独一行 `---` 分隔。上传文件时每个文件成为一篇文章。
2. **阅读**：点开文章后，顶部可在“点词 / 整句”之间切换。点词模式下轻点单词；整句模式下轻点句子。
3. **反复听**：查询面板中点击“播放”按当前次数重复；“重复 ×3”可切换重复次数；`∞` 会一直循环到点击“停止”；“常速 / 慢速”可切换语速。
4. **收藏**：查询面板底部“加入生词本 / 收藏这句话”，之后在“生词本”标签页复习。
5. **AI 翻译**：设置 → 翻译 → AI 翻译，填写接口地址、模型和 API Key，点击“测试 AI 连接”。接口需允许浏览器跨域请求（CORS）。

## AI 翻译配置

- DeepSeek：接口地址 `https://api.deepseek.com`，模型 `deepseek-chat`
- OpenAI：接口地址 `https://api.openai.com/v1`，模型 `gpt-4o-mini` 或其他可用模型
- 其他兼容接口：填到 `/v1` 即可，应用会自动补全 `/chat/completions`

常见词优先使用内置离线词典；AI 主要用于整句翻译和离线词典里没有的词。未配置完整或 AI 请求失败时会自动回退到免费在线翻译。

API Key 只保存在本机应用数据中，并且只会发送给你填写的接口地址。本应用没有自己的服务器，不会把文章或密钥上传给项目维护者。请不要在公共设备上保存 API Key。

## 隐私与安全

- 不登录、不统计、不投放广告；
- 文章、生词、句子、进度和设置保存在本地；
- 仅在需要在线翻译、英文释义或 AI 翻译时把相应文本发送到对应第三方服务；
- 详细说明见 [PRIVACY.md](PRIVACY.md)；
- 发现安全问题时，请阅读 [SECURITY.md](SECURITY.md) 后私下报告，不要公开提交 Issue。

## 技术栈

React 19、TypeScript、Vite、Capacitor 9、PDF.js、JSZip、ECDICT、Service Worker、Web Speech API / Android 系统 TTS。

## 开发

### 环境要求

- Node.js 24+（见 `.nvmrc`）
- JDK 21 和 Android SDK Platform `android-37.0`、Build-Tools `37.0.0`、Platform-Tools（仅 Android 构建需要）
- 端到端测试：Microsoft Edge 或 Chrome；可通过 `BROWSER_CHANNEL` 切换

### 常用命令

```powershell
npm ci                 # 安装依赖
npm run dev            # 开发服务器
npm test               # 33 个单元测试（Vitest）
npm run build          # 类型检查 + 生产构建 + 生成 dist/sw.js
npm run preview        # 预览 dist
npm run smoke          # 浏览器端到端测试 + 更新 screenshots/（需先启动 preview）
npm run notices        # 重新生成 THIRD_PARTY_NOTICES.md
npm run apk:debug      # 构建 debug APK
npm run apk:release    # 构建 release APK（需本地签名配置）
npm run icons          # 重新生成 PWA 图标
npm run android:assets # 重新生成 Android 启动图和图标
```

### 端到端测试

```powershell
npm run preview -- --host 127.0.0.1 --port 4173
# 另开一个终端
npm run smoke
```

`scripts/smoke.mjs` 用无头浏览器覆盖：多篇粘贴导入、TXT / Markdown / PDF / Word 文件导入、点词、整句在线翻译、重复播放、收藏、设置、离线打开、离线查词和断网时解析文档，并更新 `screenshots/`。默认使用本机 Edge；没有 Edge 时：

```powershell
$env:BROWSER_CHANNEL = "chrome"
npm run smoke
```

在线翻译步骤需要联网。测试通过后会输出 `Smoke test passed.`。图标的重新生成脚本也支持 `BROWSER_CHANNEL`。

### Android 打包

先设置本机的 JDK 和 Android SDK 路径：

```powershell
$env:JAVA_HOME = "C:\path\to\jdk-21"
$env:ANDROID_HOME = "C:\path\to\android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
npm run apk:debug   # 不需要 release 签名，适合开发
# 或
npm run apk:release # 需要下面的签名配置
```

产物位于 `android/app/build/outputs/apk/release/app-release.apk`。`scripts/build-android.mjs` 在 Windows 使用 `gradlew.bat`，在 macOS/Linux 使用 `sh gradlew`，所以同一组 npm 命令可以跨平台使用。macOS/Linux 首次使用可不关心 `gradlew` 的执行权限问题。

Gradle wrapper 使用官方 `services.gradle.org` 地址。如果下载很慢，可临时把 `android/gradle/wrapper/gradle-wrapper.properties` 的 `distributionUrl` 换成 `https://mirrors.cloud.tencent.com/gradle/gradle-9.8.2-bin.zip`。

### 配置 release 签名

仓库**不包含** release keystore 或真实密码。打包 release APK 前，在本机创建自己的 keystore，并创建 `android/keystore.properties`：

```properties
storeFile=my-release.keystore
storePassword=your-store-password
keyAlias=your-key-alias
keyPassword=your-key-password
```

字段参考 [`android/keystore.properties.example`](android/keystore.properties.example)。`keystore.properties` 和 `*.keystore` 已被 `.gitignore` 排除，请勿提交或上传。同一个应用后续升级必须使用同一个签名密钥。

`android/app/build.gradle` 中 release 关闭了代码压缩，以避免 Capacitor 插件在 R8 下被误删；当前应用体积很小，关闭压缩不影响使用。

### 依赖与许可证

- 修改依赖后运行 `npm run notices` 更新 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)。
- 新增依赖前请确认许可证与 MIT 兼容。
- `public/data/ECDICT-LICENSE.md` 随 PWA 和 Android 构建一起分发。

## 项目结构

```text
.
├─ src/
│  ├─ components/       书架、阅读、查词面板、生词本、设置、导入面板
│  ├─ lib/              文章/PDF/Word 解析、词典、翻译、语音、存储与缓存
│  ├─ hooks/            朗读状态与返回键
│  ├─ data/             示例文章
│  ├─ App.tsx
│  ├─ state.tsx         应用状态与 localStorage 持久化
│  └─ styles.css
├─ public/              PWA 图标、manifest、离线词典与许可证
├─ scripts/             构建、通知生成、图标生成、Android 构建、冒烟测试
├─ fixtures/            PDF / Word 导入测试文件与生成脚本
├─ android/             Capacitor Android 工程
├─ docs/                架构说明与发布指南
├─ .github/             CI、Dependabot、Issue/PR 模板
├─ release/             可安装 APK、PWA 包与校验值
├─ screenshots/         390×844 手机视口截图
├─ THIRD_PARTY_NOTICES.md
├─ LICENSE
└─ README.md / README.en.md
```

## 架构与实现

- **分词**：`Intl.Segmenter` 切分句子，再用正则生成可点击单词和标点；保留缩写、连字符和所有格。
- **文档解析**：`src/lib/documents.ts` 按需加载 PDF.js 和 JSZip；PDF 按基线、字号、行距和缩进重建段落，Word 直接解析 `word/document.xml`。全部在浏览器/WebView 本地完成，不需要服务端。
- **词典**：ECDICT 核心词典由 [FluentRead](https://github.com/FluentRead/FluentRead) 从 [ECDICT](https://github.com/skywind3000/ECDICT) 生成的 2 万高频词条（MIT）；词形还原不依赖外部服务。
- **翻译**：`src/lib/translate.ts` 依次检查本地词典、缓存、在线 AI / 免费翻译，带超时、取消、回退和中文错误提示。
- **语音**：Android 使用 `@capacitor-community/text-to-speech`，浏览器使用 Web Speech API；统一封装在 `src/lib/speech.ts`，重复和停止由 `useSpeechPlayer` 管理。
- **PWA**：自定义 `scripts/build-sw.mjs` 根据构建产物生成内容指纹版本和 precache 列表，同源请求 cache-first。
- 更详细的模块图和数据流见 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)。

## 已知限制

- 扫描版 PDF 不支持 OCR；旧版 `.doc` 不支持。
- 尚未提供 iOS 原生应用；目前是 Android + PWA。
- 没有账号和跨设备同步，数据只在本机。
- 在线翻译依赖 MyMemory / Free Dictionary API 的免费额度与网络；结果质量由第三方服务决定。
- 系统 TTS 的音色和口音取决于设备安装的语音包。
- 尚未上架应用商店；目前通过源码、GitHub Releases 和静态部署分发。

## 参与贡献

欢迎提交 Issue 和 Pull Request。

- 参与前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)；
- 社区行为规范见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)；
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告；
- 发布与维护步骤见 [docs/PUBLISHING.md](docs/PUBLISHING.md)；
- 版本变化见 [CHANGELOG.md](CHANGELOG.md)。

## 许可证与致谢

项目代码以 [MIT License](LICENSE) 发布。第三方组件、词典、字体和图标许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

特别感谢：

- [ECDICT](https://github.com/skywind3000/ECDICT) 与 [FluentRead](https://github.com/FluentRead/FluentRead) 提供的离线词典数据
- [PDF.js](https://github.com/mozilla/pdf.js)、[JSZip](https://github.com/Stuk/jszip)、[Lora](https://fonts.google.com/specimen/Lora)、[Lucide](https://lucide.dev/)、[Capacitor](https://capacitorjs.com/)、[React](https://react.dev/) 等开源项目
- 所有愿意试用、反馈和改进拾词的同学

## 第三方服务说明

MyMemory、Free Dictionary API 和用户自行配置的 AI 接口是独立的第三方服务，本项目与其运营方没有关联。它们可能存在额度、网络、隐私政策和服务条款方面的限制。文章内容由用户自行导入，本项目不提供文章内容源。
