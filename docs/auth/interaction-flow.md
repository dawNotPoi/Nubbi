# NUBBI 登录系统交互流程

基于 2026-11-04 当前工作区实现；本文件是交互说明，需求以 [认证 PRD](./PRD.md) 为准。

## 完整流程

矩形表示用户操作或反馈，菱形表示结果分支，绿色终点表示已确认登录。表单中“邮箱发码、填写验证码和密码”均在同一屏完成，不是分页步骤。

```mermaid
flowchart LR
  entry(["外部链接或受保护页面"]) --> session{"会话状态"}
  session -->|"已登录"| destination(["进入安全回跳地址或首页"])
  session -->|"未登录"| route{"访问的入口"}
  session -->|"暂时无法确认"| reconnect["保留原地址，展示认证表单"]
  reconnect --> route

  subgraph loginFlow ["登录 /login"]
    login["填写邮箱和密码"] --> loginResult{"提交登录"}
    loginResult -->|"失败"| loginError["表单内提示，保留输入；修改后清除错误"]
    loginError --> login
    oauth["Google 或 GitHub 授权"] --> oauthResult{"授权及会话确认"}
    oauthResult -->|"取消：静默返回"| login
    oauthResult -->|"失败：提示后重试"| login
  end

  subgraph registerFlow ["注册 /register"]
    register["邮箱发码，填写验证码和密码"] --> registerResult{"创建账号并自动登录"}
    registerResult -->|"明确失败"| register
    registerResult -->|"结果未知"| uncertain["锁定注册，提示先尝试登录"]
    registerResult -->|"已创建但未登录"| registered["提示账号已创建"]
  end

  subgraph resetFlow ["重置密码 /reset-password"]
    reset["邮箱发码，填写验证码和新密码"] --> resetResult{"提交重置"}
    resetResult -->|"失败或结果未知：提示并保留输入"| reset
    resetResult -->|"明确成功"| resetDone["返回登录并提示成功"]
  end

  subgraph verifyFlow ["内部邮箱验证"]
    verify["显式发码并输入验证码"] --> verifyResult{"验证邮箱"}
    verifyResult -->|"失败：提示后重试"| verify
    verifyResult -->|"成功"| verified["邮箱已验证，返回登录"]
  end

  route -->|"/login"| login
  route -->|"/register"| register
  route -->|"/reset-password"| reset
  login -->|"创建账号"| register
  login -->|"重置密码"| reset
  login -->|"第三方登录"| oauth
  register -->|"返回登录"| login
  reset -->|"返回登录"| login
  verify -->|"返回登录"| login
  register -->|"发码发现已注册且未验证"| verify
  loginResult -->|"成功"| destination
  oauthResult -->|"成功"| destination
  registerResult -->|"已登录"| destination
  uncertain -->|"用户选择登录"| login
  registered --> login
  resetDone --> login
  verified --> login

  style loginFlow fill:#EFF6FF,stroke:#93C5FD
  style registerFlow fill:#F0FDF4,stroke:#86EFAC
  style resetFlow fill:#FFF7ED,stroke:#FDBA74
  style verifyFlow fill:#F5F3FF,stroke:#C4B5FD
  style destination fill:#CDF4D3,stroke:#66D575
  style uncertain fill:#FFECBD,stroke:#FFC943
```

## 页面与交互规则

| 页面 | 填写内容 | 主要交互 |
| --- | --- | --- |
| /login | 邮箱、密码 | 邮箱登录、Google / GitHub 登录、创建账号、重置密码 |
| /register | 邮箱、验证码、密码 | 邮箱和验证码同一区域；发码、创建账号、返回登录 |
| /reset-password | 邮箱、验证码、新密码 | 发码、重置密码、返回登录 |
| 内部邮箱验证 | 六位验证码 | 进入时显式请求发码；验证、重新发送、返回登录 |

- 三个公开页面可从外部链接直接访问；已有会话时跳到安全站内目标，否则默认 /home。首次会话确认只显示顶部细进度；暂时无法确认时保留认证入口和原始地址，不展示连接提示或重试连接入口。
- 登录、注册和重置均为单步表单，不随屏幕高度拆分；共用卡片整体居中，标题采用共同起点、常规错误预留空间，极短视口由页面滚动保障操作可达，卡片不内部滚动。
- 注册不再要求用户名和确认密码；服务端使用标准化邮箱的 @ 前缀作为初始昵称，允许重名，不改变已有账号昵称。重置也只输入一次新密码，密码可显示或隐藏。
- 注册和重置密码提交前检查邮箱、六位数字验证码和至少八位密码；格式错误就地展示并聚焦首个无效字段，不发送提交请求。登录只检查邮箱格式及密码非空，不对已有密码增加新规则。
- 发码先检查邮箱，成功接受请求后通知“已请求发送，请查收邮箱”，不声称邮件已经送达。冷却期间按钮倒计时；冷却按邮箱和用途隔离，并以服务端限流为准。
- 修改邮箱清空验证码及其旧错误；注册时发码发现邮箱已注册但未验证，会转入内部邮箱验证。已验证的已有账号则提示错误，不重复创建。
- 请求中禁用相关输入与操作，防止重复提交。注册结果未知时隐藏提交表单，展示说明与前往登录；已明确创建但自动登录失败时直接返回登录并提示账号已创建。
- 重置结果只有明确成功才返回登录；结果未知时保留页面并显示错误反馈，不自动重试，也不显示“重置成功”。成功返回后重新输入邮箱，使用新密码登录。
- 正常注册创建已验证账号，邮箱登录不再进入验证步骤；历史账号若被服务端拒绝，表单提示通过已有创建账号入口完成验证。注册发码仍可识别已有未验证账号，验证成功返回登录，不传递密码或自动登录。
- 邮箱登录失败复用密码下方的一行反馈空间，不重复 Toast、不清空输入；修改任一凭证清除旧错误，长文本自然换行。登录成功不提示，由 PublicOnlyRoute 根据共享会话统一跳转。
- OAuth 取消授权静默返回，失败才提示；成功必须由认证协调器确认会话后进入业务页。
- 认证入口之间切换仅保留安全回跳地址，各页面独立填写邮箱；邮箱、密码、验证码和内部验证状态不通过路由共享。普通切换保留浏览器历史；流程成功后的返回登录替换已完成的历史项。
- 退出过程中保持表单和标题，不展示退出中间界面或独立重试入口；退出失败后恢复表单操作，再次登录由协调器先完成旧会话退出，再继续登录，失败沿用登录错误提示。

## 可编辑版本

- [交互式 HTML 流程图](./interaction-flow.html)：离线打开，按流程切换，点击节点查看交互规则和异常处理；仅用于说明，不发送认证请求。
- [Mermaid 源码](./interaction-flow.mmd)：可复制到 [Mermaid Live Editor](https://mermaid.live/edit) 编辑和预览。
- [draw.io 的 Mermaid 导入说明](https://www.drawio.com/docs/manual/mermaid/)：可将源码导入流程图编辑器。
- 已调用 FigJam 流程图插件；当前等待用户在插件组件中选择团队或组织，尚未返回已创建的 FigJam 文件链接。

## 对照实现

- [公开路由守卫](../../client/src/components/routing/auth-guards.tsx)
- [安全回跳解析与地址拼接](../../client/src/utils/auth.ts)
- [登录及第三方登录](../../client/src/views/login/components/login/LoginForm.tsx)
- [注册](../../client/src/views/login/components/register/RegisterForm.tsx)
- [邮箱验证](../../client/src/views/login/components/verification/EmailVerificationForm.tsx)
- [重置密码](../../client/src/views/login/components/resetPassword/PasswordResetForm.tsx)
- [验证码冷却](../../client/src/views/login/hooks/useVerificationCode.ts)
- [服务端昵称生成](../../server/app/controller/auth/registration.ts)

