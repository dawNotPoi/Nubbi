/** 认证页展示文案；品牌短句中的换行由页面保留，空说明不渲染。 */
export const authText = {
  brand: {
    name: "NUBBI",
    tagline: "记录下你的想法吧",
    description: "随手记下，也留着慢慢看。",
    keywords: ["记录", "整理", "分享"],
  },
  pages: {
    login: {
      title: "欢迎回来",
      description: "让我们继续吧~",
      documentTitle: "登录 - NUBBI",
    },
    register: {
      title: "给灵感一个家",
      description: "创建账号，开始记录你的好想法。",
      documentTitle: "注册 - NUBBI",
    },
    verify: {
      title: "验证你的邮箱",
      description: "请验证",
      documentTitle: "验证邮箱 - NUBBI",
    },
    reset: {
      title: "重置密码",
      description: "通过邮箱验证，设置新的登录密码。",
      documentTitle: "重置密码 - NUBBI",
    },
  },
  resetPassword: {
    success: "密码已更新，请使用新密码登录。",
  },
  login: {
    emailDivider: "或使用邮箱登录",
    emailLabel: "邮箱",
    emailPlaceholder: "你的邮箱地址",
    passwordLabel: "密码",
    passwordPlaceholder: "请输入密码",
    resetPassword: "重置密码",
    submit: "登录",
    submitting: "正在登录…",
    redirecting: "正在进入…",
    registerPrompt: "还没有账号？",
    register: "创建账号",
  },
} as const;
