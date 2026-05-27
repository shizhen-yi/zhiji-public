# 智记 (Zhiji)

<p align="center">
  <img src="assets/icon.png" alt="智记图标" width="128">
</p>

> 一个用 AI 把"随手记一句话"变成结构化日程的个人备忘录。单文件 HTML，零依赖，可部署在任何静态托管。

## 它能做什么

- **随手记一条**：在主输入框写一段话（比如「明天 9 点开晨会，下午 3 点取快递」）
- **AI 自动解析**：用 DeepSeek / Dify 把这段话拆成事项（标题、时间、优先级、类型）
- **结构化日程**：今天 / 即将到来 / 月历视图，事项按时间排序
- **笔记保留**：解析结果挂在原始笔记下，点事项可跳回笔记原文
- **云同步**：用 Supabase 当后端，多端同步（电脑、手机、平板）
- **添加到主屏幕**：iOS / Android 都支持，像 App 一样用

## 使用流程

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

    classDef start fill:#fde2e2,stroke:#e15554,color:#000
    classDef ai fill:#fef3c7,stroke:#f59e0b,color:#000
    classDef cloud fill:#dbeafe,stroke:#3b82f6,color:#000
    classDef view fill:#e9d5ff,stroke:#9333ea,color:#000

    class Start start
    class AI ai
    class Cloud cloud
    class View view
```

## 截图

> 等待补充

## 快速开始

### 1. 拿到这份 `index.html`

```bash
# 克隆仓库
git clone https://github.com/<你的用户名>/zhiji.git
cd zhiji

# 或者直接下载 index.html 单文件
```

也可以**双击本地 `index.html` 直接打开**——就能用了（数据存浏览器本地）。

### 2.（可选）配置 AI 服务

打开后点右上角 ⚙ 设置：

**AI 提供商**：选 DeepSeek 或 Dify，填上自己的 API key。

- DeepSeek：去 https://platform.deepseek.com 注册账号、充值（最低 1 元），生成 API key
- Dify：自己搭一个工作流，把它的 endpoint + key 填进来

### 3.（可选）配置云同步

如果想多端同步，需要自己开一个 Supabase 项目：

1. 去 https://supabase.com 注册（免费档够用）
2. 新建 Project，选东京区域（中国大陆访问最快）
3. 进 Project Settings → API Keys → 复制：
   - Project URL（`https://xxxxx.supabase.co`）
   - **Publishable key**（`sb_publishable_...` 开头，**不是** `anon` 那个旧 JWT！）
4. 进 SQL Editor，执行下面的建表脚本：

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

-- 开放 RLS（自用项目用，正式上线请配合鉴权）
alter table notes enable row level security;
alter table items enable row level security;
alter table folders enable row level security;
create policy "allow all" on notes for all using (true) with check (true);
create policy "allow all" on items for all using (true) with check (true);
create policy "allow all" on folders for all using (true) with check (true);
```

5. 回到智记，进设置，把 URL 和 publishable key 填进去 → 保存。

### 4. 部署到云端（推荐 Cloudflare Pages）

1. 注册 Cloudflare 账号（免费）
2. 进 Workers & Pages → Create → Pages → Upload assets
3. 把整个项目文件夹拖上去（要包含 `index.html`）
4. 部署完后会给你一个 `xxx.pages.dev` 网址
5. iPhone 用 Safari 打开这个网址 → 分享按钮 → 添加到主屏幕

## 数据安全说明

⚠️ **重要**：

- 本项目代码里**不包含**任何 API key 或 Supabase 配置
- 所有 key 都存在**你自己浏览器的 localStorage** 里（不上传）
- 如果你自己 fork 了项目并改了顶部的 `SUPABASE_URL_DEFAULT` / `SUPABASE_KEY_DEFAULT` 常量来写死配置——**千万别再 push 回 GitHub**，否则别人就能读写你的数据库
- 你的笔记内容存在你自己的 Supabase 数据库里，作者看不到、改不了

## 技术栈

- 纯 HTML/CSS/JS（无构建步骤、无依赖管理）
- Supabase（PostgreSQL）做云端存储
- AI 调用：兼容 OpenAI 格式的接口（DeepSeek / Dify 等）
- 响应式：单一布局适配桌面 + 手机 + 平板

## 文件结构

```
zhiji/
├── index.html       # 整个应用就一个文件
└── README.md        # 你正在看的
```

## 已知限制

- 没有用户系统：任何能访问你 Supabase URL + key 的人都能读写——不要把你的 key 发到 GitHub
- 没有同步冲突解决：多端同时改同一条笔记会以最后一次保存为准
- iOS Safari 和"主屏图标"是**两个独立的 localStorage**：换浏览器/换入口都得重新填配置

## 开发与定制

代码全在 `index.html` 一个文件里，可以直接用编辑器打开改：

- 改主题色：搜 `--accent`、`--rose`、`--teal`
- 加新视图：在 `renderMain()` 里加 case
- 改 AI 提示词：搜 `function buildPrompt`

## License

MIT License — 想干啥干啥，不保证质量。

## 致谢

灵感来自 Things 3、滴答清单、Apple Notes，以及对"少点交互、多点结构"的执念。
