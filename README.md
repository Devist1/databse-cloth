# 衣序 · 个人衣橱与穿搭方案管理系统

基于 **MySQL 8 + Node.js/Express + Vue3 + Vite + Element Plus** 实现的数据库课程应用系统，支持多用户注册登录、衣橱与穿搭数据按用户隔离。

## 目录结构

```text
wardrobe-system/
  backend/             # Express + mysql2 + multer 后端与 SQL 脚本
    sql/
      schema.sql       # 建表、约束、索引、视图、触发器、存储过程
      seed.sql         # 默认用户、分类、标签、示例单品与穿搭
      queries.sql      # 课程实验常用 SQL 查询汇总
    scripts/
      initDb.js        # 一键初始化数据库脚本
    src/
      config/          # 数据库连接池、JWT 鉴权
      routes/          # auth / clothes / outfits / meta / upload 路由
      utils/           # 数据装配、完成度计算、图片回收
  frontend/            # Vue3 + Vite + Element Plus 前端
  uploads/clothes/     # 衣物主图存储目录
  docs/                # ER 图、报告与演示素材目录
```

## 快速启动步骤

### 1. 配置并初始化 MySQL 数据库

在 `backend/` 目录下复制 `.env.example` 为 `.env`，填入本机 MySQL 8 账号与密码：

```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的MySQL密码
DB_NAME=wardrobe_db
JWT_SECRET=随便填一串随机字符串
```

安装后端依赖并一键建库建表灌入初始数据：

```bash
cd wardrobe-system/backend
npm install
npm run init-db
npm run dev
```

后端默认运行在 `http://127.0.0.1:3000`。

### 2. 启动前端

新开一个终端窗口：

```bash
cd wardrobe-system/frontend
npm install
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。Vite 已内置 `/api` 与 `/uploads` 反向代理至 `http://127.0.0.1:3000`。

### 3. 登录

首次使用可直接用内置演示账号登录，也可在登录页「注册」新建账号：

```text
账号：admin
密码：123456
```

## 主要功能

- 多用户注册 / 登录，衣物与穿搭数据按用户隔离；
- 衣物增删改查、状态快捷切换、图片上传（校验真实格式，支持复制粘贴图片）；
- 分类、标签、状态从数据库动态加载，支持分类 / 标签管理（增删改、合并标签）；
- 多维度标签筛选（季节 / 风格 / 场合 / 喜欢程度 / 自定义）+ 色系筛选 + 关键词模糊搜索；
- 整套穿搭方案管理，支持「连衣裙一件式」完成度判定（连衣裙同时满足上衣与下衣）；
- 列表分页浏览。
