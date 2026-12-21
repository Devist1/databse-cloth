# 衣序 · 个人衣橱与穿搭方案管理系统

基于 **MySQL 8 + Node.js/Express + Vue3 + Vite + Element Plus** 实现的数据库课程应用系统。

## 目录结构

```text
wardrobe-system/
  backend/             # Express + mysql2 + multer 后端与 SQL 脚本
    sql/
      schema.sql       # 建表、约束、索引、视图、触发器、存储过程
      seed.sql         # 初始分类、标签、8 件示例单品与 4 套穿搭
      queries.sql      # 课程实验常用 SQL 查询汇总
    scripts/
      initDb.js        # 一键初始化数据库脚本
  frontend/            # Vue3 + Vite + Element Plus 前端
  uploads/clothes/     # 衣物主图存储目录（内置 8 张示例图）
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
```

安装后端依赖并一键建库建表灌入初始数据：

```bash
cd wardrobe-system/backend
npm install
npm run init-db
npm run dev
```

后端默认运行在 `http://127.0.0.1:3000`（也可直接将 `backend/sql/schema.sql` 与 `backend/sql/seed.sql` 导入 MySQL Workbench 执行）。

### 2. 启动前端

新开一个终端窗口：

```bash
cd wardrobe-system/frontend
npm install
npm run dev
```

浏览器访问 `http://127.0.0.1:5173`。Vite 已内置 `/api` 与 `/uploads` 反向代理至 `http://127.0.0.1:3000`。
