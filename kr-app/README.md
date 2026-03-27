# 한국어 단어장 — Korean Vocab App

韩语单词 + 语法学习 webapp，支持艾宾浩斯间隔复习、选择题/打字题/纠错题、CSV 导入扩充词库。

## 本地开发

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`

## 部署到 Vercel

### 方式一：命令行（推荐）

```bash
npm i -g vercel    # 安装 Vercel CLI
vercel login       # 登录
vercel             # 部署，按提示走
```

### 方式二：GitHub 连接

1. 把项目推到 GitHub
2. 去 [vercel.com](https://vercel.com) → New Project → Import 你的 repo
3. Framework 选 Vite → Deploy

部署完成后会给你一个 `xxx.vercel.app` 的链接。

## 项目结构

```
├── index.html          # 入口 HTML
├── package.json        # 依赖
├── vite.config.js      # Vite 配置
├── vercel.json         # Vercel 部署配置
└── src/
    ├── main.jsx        # React 入口
    └── App.jsx         # 主应用（词库+语法+SRS）
```

## 数据存储

- 所有数据存在浏览器 `localStorage` 中
- 清除浏览器数据 = 重置进度
- 换设备需要重新导入 CSV

## 导入词库

准备 CSV 文件，格式：
```
韩语,中文,罗马音,级别,课号
```

最少只需前两列。在 app 内点 📥 上传即可。

## 技术栈

- React 18 + Vite 6
- Web Speech API (TTS)
- localStorage (持久化)
- 纯前端，无后端依赖
