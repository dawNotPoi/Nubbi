const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_DOMAIN_CORRECTIONS: Record<string, string> = {
  "foxmai.com": "foxmail.com", "gamil.com": "gmail.com", "gmail.con": "gmail.com",
  "hotmial.com": "hotmail.com", "outlok.com": "outlook.com", "qq.con": "qq.com",
};

/**
 * 统一认证表单邮箱校验，登录不额外限制已有邮箱域名。
 * @param email 待检查邮箱。
 * @param checkDomain 是否沿用发码接口的域名纠错规则。
 * @returns 字段错误，无错误时为空字符串。
 */
export function validateAuthEmail(email: string, checkDomain = true): string {
  if (!email.trim()) return "请输入邮箱";
  if (!EMAIL_PATTERN.test(email.trim())) return "请输入有效的邮箱地址";
  const domain = email.trim().split("@")[1]?.toLowerCase();
  const correction = checkDomain && EMAIL_DOMAIN_CORRECTIONS[domain];
  return correction ? `邮箱域名是否应为 ${correction}？` : "";
}

/**
 * 检查重置与注册共用的密码约束。
 * @param password 新密码。
 * @param confirmation 确认密码。
 * @returns 对应字段错误。
 */
export function validateNewPassword(password: string, confirmation: string): { password?: string; confirmation?: string } {
  return {
    password: password.length < 8 ? "密码至少 8 位" : undefined,
    confirmation: password !== confirmation ? "两次输入的密码不一致" : undefined,
  };
}
