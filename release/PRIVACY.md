# 隐私说明 / Privacy Policy

**适用版本：Shici Reader（拾词）1.1.0 及之后的当前版本**  
**最后更新：2026-12-21**

Shici Reader 是一个本地优先的英语精读工具：不需要账号，没有开发者运营的
后端服务器，也没有内置统计、广告或用户画像功能。

English summary: Shici Reader stores your library and settings locally on your
device. The developer does not receive your articles, vocabulary or API key.
Text is sent to third-party translation/dictionary services only when you use
those features, and to an AI endpoint only if you configure one.

## 本机保存的数据

应用会把以下内容保存在当前浏览器或 Android 应用的数据目录中：

- 你导入的文章、收藏的单词和句子；
- 阅读进度、字号、口音、语速等设置；
- 查词和翻译结果的本地缓存；
- 如果你主动填写了 AI 翻译接口，所填写的接口地址、模型名称和 API Key。

这些数据不会由本项目的开发者收集或上传。清除浏览器站点数据、清除 Android
应用数据或卸载应用会删除它们。

## 何时会联网

只有在对应的功能被使用时，应用才会向第三方发送必要的文本：

| 功能 | 接收方 | 发送内容 |
| --- | --- | --- |
| 查询内置词典没有的单词/整句翻译 | MyMemory Translation API | 被查询的单词或句子 |
| 获取英文释义、例句 | Free Dictionary API | 被查询的单词 |
| 可选的 AI 翻译 | 你在设置中填写的接口地址 | 被翻译的单词/句子，以及用于鉴权的 API Key |

这些请求直接从你的设备发往对应服务，不经过本项目的服务器。第三方服务会按其
各自的隐私政策和服务条款处理请求。导入的文档在设备本地解析，不会上传给开发者。

PWA 部署在静态托管服务上时，托管方可能按其通常方式记录访问日志；这部分由
托管方控制。

## 你的选择

- 不填写 API Key 也可以使用离线词典和免费翻译；
- 不使用在线翻译时，可以不触发相关网络请求；
- 可以在系统/浏览器中清除本应用的数据，或卸载应用；
- 如果不想让文章内容发送给第三方，请不要对需要联网的内容使用翻译功能。

## 联系方式

对本隐私说明有疑问，可以在本仓库的 GitHub Issues 中提出（请勿在公开 Issue
中粘贴 API Key 或私人文章）。安全相关问题请按 [SECURITY.md](SECURITY.md)
中的方式私下报告。
