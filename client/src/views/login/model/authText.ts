/** 认证步骤标题、必要说明及登录表单文案。 */
export const authText = {
  pages: {
    login: {
      title: "登录 NUBBI",
      documentTitle: "登录 - NUBBI",
    },
    register: {
      title: "创建 NUBBI 账号",
      documentTitle: "注册 - NUBBI",
    },
    verify: {
      title: "验证邮箱",
      description: "收件邮箱",
      documentTitle: "验证邮箱 - NUBBI",
    },
    reset: {
      title: "重置密码",
      description: "输入注册邮箱，验证后设置新密码。",
      documentTitle: "重置密码 - NUBBI",
    },
  },
  resetPassword: {
    success: "密码已更新，请使用新密码登录。",
  },
  login: {
    socialDivider: "或",
    emailLabel: "邮箱",
    emailPlaceholder: "请输入邮箱地址",
    passwordLabel: "密码",
    passwordPlaceholder: "请输入密码",
    resetPassword: "重置密码",
    submit: "登录",
    submitting: "正在登录…",
    registerPrompt: "还没有账号？",
    register: "创建账号",
  },
} as const;
