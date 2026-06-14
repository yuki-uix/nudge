# Week 1 踩坑记录

> Supabase + Prisma + Clerk 初始化过程中遇到的真实问题，留给未来的自己。

---

## 坑 1：`.env` vs `.env.local` 优先级

**现象：** 在 `.env.local` 里改了 `DATABASE_URL`，Prisma CLI 报错说找不到变量。

**原因：**
- `Prisma CLI`（`migrate`、`studio`、`generate`）只读 `.env`
- `Next.js` 读 `.env.local`，优先级高于 `.env`
- 两个工具看的是不同的文件

**规则：**
```
Next.js 环境变量优先级（高 → 低）：
.env.local        ← 本地开发专用，不提交 git
.env.development  ← 开发环境
.env              ← 所有环境通用
```

**解法：** 两个文件都要维护。Prisma 相关变量（`DATABASE_URL`、`DIRECT_URL`）在 `.env` 和 `.env.local` 里都要有，且保持一致。

---

## 坑 2：Supabase 免费套餐不支持 IPv4 直连

**现象：** `prisma migrate dev` 报 `P1001: Can't reach database server at db.xxx.supabase.co:5432`。

**原因：** Supabase 免费套餐的直连地址（`db.xxx.supabase.co:5432`）只支持 IPv6。大多数家庭/办公网络是 IPv4，连不上。付费套餐才有专属 IPv4 地址。

**解法：** 改用 Supabase 的连接池地址，支持 IPv4：

```
# 直连（IPv6 only，免费套餐不可用）
postgresql://postgres:密码@db.xxx.supabase.co:5432/postgres

# Session 模式连接池（IPv4 可用，Prisma 推荐）
postgresql://postgres.xxx:密码@aws-0-区域.pooler.supabase.com:5432/postgres
```

Prisma schema 需要同时配置两个 URL：

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")   // 日常查询
  directUrl = env("DIRECT_URL")     // migrate 专用
}
```

---

## 坑 3：密码里有特殊字符必须 URL encode

**现象：** 换用连接池地址后，`migrate` 成功了，但 Next.js 运行时始终报 `Can't reach database server`。

**原因：** 数据库密码里有 `&`、`*`、`$` 等字符。`.env` 文件里读取正常，但 Prisma Client 在解析连接 URL 时，`&` 会被当成 URL 查询参数分隔符，导致密码被截断，连接串变成无效 URL。

**规则：** 密码里的特殊字符在 URL 里必须 percent-encode：

| 原字符 | URL 编码 |
|--------|---------|
| `&` | `%26` |
| `*` | `%2A` |
| `$` | `%24` |
| `@` | `%40` |
| `#` | `%23` |
| `%` | `%25` |

**解法：** 把密码里的特殊字符替换成编码版本：

```
# 原密码：S48&xFwf*7g$F9P
# encode 后：S48%26xFwf%2A7g%24F9P

DATABASE_URL='postgresql://postgres.xxx:S48%26xFwf%2A7g%24F9P@aws-0-区域.pooler.supabase.com:5432/postgres'
```

> Supabase Dashboard 复制出来的连接串里密码是 `[YOUR-PASSWORD]` 占位符，不会自动 encode，需要手动替换。

---

## 坑 4：Clerk Webhook payload 结构与预期不符

**现象：** Webhook 到达服务器，签名验证通过，但返回 `400 No primary email`。

**原因：** 假设 email 对象上有 `primary: boolean` 字段，但 Clerk 实际的数据结构不是这样的：

```typescript
// ❌ 错误假设
event.data.email_addresses.find(e => e.primary)

// ✅ 实际结构：用 primary_email_address_id 匹配
event.data.email_addresses.find(
  e => e.id === event.data.primary_email_address_id
)
```

**Clerk `user.created` 实际结构：**
```json
{
  "data": {
    "id": "user_xxx",
    "primary_email_address_id": "idn_xxx",
    "email_addresses": [
      { "id": "idn_xxx", "email_address": "user@example.com" }
    ]
  }
}
```

**教训：** 第三方 API 的数据结构要以实际 webhook 日志为准，不要凭直觉猜。Clerk Dashboard → Webhooks → Message Logs 可以看到完整的请求体。

---

## 调试工具备忘

| 问题类型 | 去哪里看 |
|---------|---------|
| Webhook 有没有发出 | Clerk Dashboard → Webhooks → Message Logs |
| Webhook 有没有送达 | 点具体事件 → Webhook Attempts |
| 数据有没有写进 DB | Supabase Dashboard → Table Editor |
| 本地服务器报了什么错 | `npm run dev` 的终端输出 |
