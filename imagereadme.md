# 智记（Zhiji）开发记录

> 一个用 AI 把"随手记一句话"变成结构化日程的个人备忘录。
> 单文件 HTML 应用，约 122 KB，已部署在 Cloudflare Pages。

## 项目概述

| 维度 | 内容 |
|---|---|
| **形态** | 单文件 HTML 应用（无构建步骤、无打包工具） |
| **大小** | 约 122 KB |
| **前端** | 原生 HTML + CSS + JS，响应式适配桌面 / 手机 / iOS 主屏图标 |
| **后端** | Supabase（PostgreSQL）做云端存储 |
| **AI** | DeepSeek（默认）/ Dify，兼容 OpenAI 格式 |
| **部署** | Cloudflare Pages（`zhiji3.pages.dev`） |
| **数据表** | `notes`、`items`、`folders` 三张表，RLS 配置为"允许所有" |

## 核心使用流程

```mermaid
flowchart TD
    Start([📱 打开智记]) --> Input["✍️ 写一句话<br/>明天9点开晨会<br/>下午3点取快递"]
    Input --> AI{🤖 AI 解析}

    AI -->|成功| Parse["识别为事项<br/>标题 / 时间 / 优先级 / 类型"]
    AI -->|失败/没识别| Manual["✋ 手动添加"]

    Parse --> Save[(💾 保存)]
    Manual --> Save

    Save --> Local[本地浏览器]
    Save --> Cloud[("☁️ Supabase 云端")]

    Local --> View{📅 查看视图}
    Cloud --> View

    View --> Today[今天]
    View --> Upcoming[即将到来]
    View --> Calendar[月历]
    View --> Notes[笔记]

    Today --> Tap{点击事项}
    Upcoming --> Tap
    Calendar --> Tap

    Tap -->|主体| OpenNote[跳到原始笔记]
    Tap -->|✓ 按钮| Done[标记完成]
    Tap -->|🗑 按钮| Delete[删除]

    OpenNote --> Edit[编辑笔记]
    Edit --> Save

    Cloud -.多端同步.-> Phone[📱 手机]
    Cloud -.多端同步.-> Desktop[💻 电脑]
```

## 本次开发完成的功能

### 1. 云同步（Supabase）

- 接入 Supabase 作为云端数据库
- 启动时自动从云端拉取数据，编辑时 500ms 防抖自动同步
- 三张表：`notes`、`items`、`folders`
- 多端数据实时同步（电脑、手机、平板）

### 2. 手机端紧凑布局

针对手机屏幕重新设计了事项卡片：

| | 改造前 | 改造后 |
|---|---|---|
| 时间显示 | 左侧独立一列 | 隐藏，并入下方小字 |
| 标题 | 被右侧标签挤成 3 行 | 独占一行，最长能显示 20+ 字 |
| 优先级/类型 | 右侧大标签 | 左侧 3px 色条（红=高优先级 / 青=日程）|
| 单条高度 | ~140px | ~52px |
| 一屏显示数 | 3 条 | 8-10 条 |

### 3. 底部 Tab 栏（手机端）

- 移除了侧边栏抽屉
- 改用底部四个 Tab：**今天 / 日历 / 笔记 / 设置**
- "今天"Tab 合并显示今天 + 即将到来

### 4. 事项跳转笔记

- 点击事项主体区域 → 打开对应笔记的编辑弹窗
- 点击 ✓ 按钮 → 只标记完成，不跳转
- 点击 🗑 按钮 → 只删除，不跳转
- 手动添加的事项（无关联笔记） → 提示"没有关联笔记"

### 5. 笔记编辑保存

- 笔记标题、正文、文件夹都可编辑
- 输入时实时保存到本地
- 500ms 防抖后自动同步云端
- 关闭弹窗时刷新所有视图（标题修改立刻反映）

### 6. Supabase 配置硬编码（自用版）

为了减少多端配置麻烦，把 URL 和 key 直接写死在代码顶部：

```javascript
const SUPABASE_URL_DEFAULT = 'https://xxxxx.supabase.co';
const SUPABASE_KEY_DEFAULT = 'sb_publishable_xxx';
```

- 任何端打开应用直接连云，无需手动填配置
- 设置面板的 Supabase 输入框隐藏（防止误操作）

### 7. 公开分享版

为了能上传到公开 GitHub，做了一份"分享版"：

- 删除硬编码的 URL 和 key
- 恢复设置面板的 Supabase 输入框
- 加上 README、LICENSE、`.gitignore`
- 用户首次打开后自行注册 Supabase 并填配置

## 解决的关键问题

### 问题 1：Supabase JWT key 失效

**现象**：手机 Safari 报错 "Invalid API key"，但电脑能用。

**根因**：Supabase 在 2025 年 11 月强制升级 API key 体系：
- **旧版** `anon` JWT key（`eyJhbGci...` 开头）→ 已被废弃
- **新版** `sb_publishable_xxx` key → 必须使用这个

**解决**：去 Supabase 后台 → API Keys → 切换到 "Publishable and secret API keys" 标签，复制 `sb_publishable_` 开头的 key。

### 问题 2：手机网页和手机主屏图标数据不同步

**现象**：iPhone Safari 里填了 key 能用，但主屏图标点开是另一份数据。

**根因**：iOS "添加到主屏幕"会创建**独立的 localStorage**，跟 Safari 完全不共享：

```
iPhone:
├─ Safari 访问 zhiji3.pages.dev → 独立 localStorage
└─ 主屏图标点开 → 另一份独立 localStorage
```

**解决**：把配置写死在代码里（自用版方案），任何打开方式都用同一份 Supabase 配置。

### 问题 3：滑动删除调试失败

尝试实现微信式"向左滑动 → 露出删除按钮"，调试了 4 轮都无法解决误触发问题：

| 版本 | 参数 | 问题 |
|---|---|---|
| v1 | `minStart=10, ratio=1.5` | 太敏感，长按误触发 |
| v2 | `minStart=18, ratio=2, maxLongPress=250ms` | 仍会误触发 |
| v3 | `minStart=40, ratio=3, minSpeed=0.4 px/ms` | 反向偏紧 |
| v4 | 还是有 | 最终决定**移除该功能** |

**结论**：手机端事项删除回到"点 🗑 按钮 + 二次确认"的稳定方式。

## 安全说明

⚠️ **如果你使用自用版**（含写死的 key）：

- 任何能访问你网址的人都能读写你的 Supabase 数据库（因为 RLS 是"允许所有"）
- **不要把自用版的 `index.html` 上传到公开的 GitHub**
- 如果不小心泄露 key：去 Supabase 后台 rotate 一次，旧 key 立即作废

⚠️ **关于 AI Key**：

- DeepSeek / Dify 的 key 存在浏览器 localStorage 里（不在代码里）
- 不会随项目代码上传 GitHub
- 但如果你哪天为了"也写死"把它写进代码——上传后会被爬虫扫到、余额刷光、信用卡欠费

## 技术架构

```
┌────────────────────────────────────────┐
│  前端：单文件 index.html (122 KB)        │
│  ┌──────────────────────────────────┐  │
│  │  原生 HTML + CSS + JS            │  │
│  │  · 响应式布局（< 768px = 手机）  │  │
│  │  · 触摸事件、底部 Tab            │  │
│  │  · localStorage 本地存储         │  │
│  └──────────────────────────────────┘  │
└──────────┬─────────────────────┬───────┘
           │                     │
           ▼                     ▼
┌─────────────────┐     ┌──────────────────┐
│  Supabase 云端  │     │  AI 服务         │
│  (REST API)     │     │  · DeepSeek      │
│  · notes        │     │  · Dify          │
│  · items        │     │  (OpenAI 兼容)   │
│  · folders      │     └──────────────────┘
│  · 允许所有 RLS  │
└─────────────────┘
```

## 文件清单

| 文件 | 说明 | 大小 |
|---|---|---|
| `index.html` | 主程序（自用版含 key / 分享版不含 key） | ~122 KB |
| `README.md` | 本文件 | - |
| `LICENSE` | MIT 协议 | 1 KB |
| `.gitignore` | Git 忽略规则 | 240 B |

## 部署步骤

1. **注册 Supabase**：https://supabase.com → 新建项目 → 选东京区域
2. **建表**：进 SQL Editor，执行下面的 SQL：

```sql
create table notes (
  id text primary key,
  title text,
  content text,
  folder text,
  "itemIds" jsonb default '[]'::jsonb,
  "createdAt" bigint,
  "updatedAt" bigint
);

create table items (
  id text primary key,
  title text,
  type text,
  priority text,
  datetime timestamptz,
  done boolean default false,
  notes jsonb default '[]'::jsonb,
  "noteId" text,
  "createdAt" bigint,
  "updatedAt" bigint
);

create table folders (
  name text primary key,
  "createdAt" bigint
);

alter table notes enable row level security;
alter table items enable row level security;
alter table folders enable row level security;
create policy "allow all" on notes for all using (true) with check (true);
create policy "allow all" on items for all using (true) with check (true);
create policy "allow all" on folders for all using (true) with check (true);
```

3. **复制 Publishable key**：Settings → API Keys → "Publishable and secret API keys" 标签 → 复制 `sb_publishable_xxx`
4. **填到 index.html**：进设置或直接改代码顶部常量
5. **部署到 Cloudflare Pages**：注册 → Create → Pages → Upload assets → 拖整个文件夹

## 已知限制

- 没有用户系统：任何能访问 URL + key 的人都能读写
- 没有同步冲突解决：多端同时改同一条以最后一次保存为准
- iOS Safari 和"主屏图标"是独立 localStorage（已通过硬编码 key 绕过）
- 不支持文件上传、附件、图片笔记

## 开发心得

1. **iOS 主屏图标的独立沙箱**是最大的坑——任何依赖 localStorage 的多端项目都要注意
2. **Supabase 2025 年的 key 升级**没有特别明显的提示，旧 JWT 突然失效会让人摸不着头脑
3. **滑动手势在 mobile web 上不好做**——容易和原生上下滚动冲突，靠 JS 完美模拟微信体验需要大量调参
4. **单文件 HTML** 是个简单到极致但又意外强大的形态——零构建、零依赖、好分发

## License

MIT License — 想干啥干啥，不保证质量。

---

*本文件由开发对话整理生成 · 2026-05-14*
