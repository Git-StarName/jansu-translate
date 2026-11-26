> [!IMPORTANT]
> **本项目基于 [Read Frog](https://github.com/mengxi-ream/read-frog) 修改，并非 Read Frog 官方项目。**
>
> This project is a modified fork of Read Frog and is not affiliated with the original project.

# 简数翻译 · Jansu Translate

<img src="./src/assets/icons/jansu.png" width="96" alt="Jansu Translate icon" />

一款本地优先的浏览器翻译扩展：网页双语翻译、划词翻译、输入框翻译和视频字幕翻译。默认使用 Google / Microsoft 免费翻译，也可以接入你自己的大模型服务。

> Jansu Translate is a local-first browser translation extension for bilingual web pages, selected text, input boxes and video subtitles. It works out of the box with free Google / Microsoft translation, and can optionally use your own LLM provider.

## 功能

- **网页翻译**：双语对照或仅译文，按需翻译可视区域。
- **划词翻译**：工具栏、右键菜单和快捷键。
- **输入框翻译**：在任意输入框中快速翻译。
- **视频字幕**：YouTube、Netflix、X 等站点的双语字幕。
- **自定义 AI 动作**：用你自己的提示词和输出结构扩展划词工具栏。
- **术语库**：为特定词语固定译法，并按网站生效。
- **朗读**：使用浏览器自带的语音合成朗读选中的文本。
- **本地诊断**：导出不含 API 密钥的本地日志，方便排查问题。

## 翻译服务

- 全新安装默认使用 **Google 翻译** 和 **Microsoft 翻译**，无需账号或 API 密钥。
- 需要更强的翻译或大模型能力时，可在设置中自行添加第三方服务（OpenAI、DeepSeek、OpenRouter、Ollama 等）并填入自己的 API 密钥。
- 本项目不提供官方托管 AI、账号系统、套餐、额度或订阅。

## 隐私

- 不登录、不注册、不上传遥测。
- 不包含官方服务器、云同步、笔记库或复习功能。
- 配置、术语库和诊断日志都保存在浏览器本地。
- 只有你主动配置的第三方翻译服务会收到待翻译文本。

## 开发

需要 Node.js 和 pnpm。

```bash
pnpm install
pnpm dev          # Chrome 开发模式
pnpm build        # 构建 Chrome MV3
pnpm type-check   # 类型检查
SKIP_FREE_API=true pnpm test
```

`pnpm build:firefox` 构建 Firefox 版本，`pnpm build:edge` 构建 Edge 版本。

## 发布

推送 `v*` 标签会触发 GitHub Actions，自动构建 Chrome、Edge、Firefox 三个 zip 并创建 GitHub Release：

```bash
git tag v2.0.1
git push origin v2.0.1
```

也可以在 GitHub Actions 页面手动运行 `Release` 工作流并填写标签。工作流会用标签中的版本号覆盖构建版本，无需手动修改 `package.json`。

## 贡献者

- **Read Frog 原作者与社区贡献者** — 原始项目与基础实现
- **DeepSeek V4.1 Flash** — 简数翻译的品牌改造、功能裁剪、测试修复、构建与发布自动化
- **Git-StarName** — 项目维护与发布

感谢每一位贡献者。

## 许可证

本项目基于 [Read Frog](https://github.com/mengxi-ream/read-frog) 修改，按 **GNU General Public License v3.0** 发布，详见 [LICENSE](./LICENSE) 和 [NOTICE](./NOTICE.md)。

Jansu Translate 与 Read Frog 的原作者及官方项目没有隶属关系。
