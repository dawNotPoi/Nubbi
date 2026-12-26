// 生成 CI 部署环境文件；TURN 专用密钥由服务器配置保留，不进入此生成流程。
const fs = require('fs');
const path = require('path');

const serialize = (value) => JSON.stringify(String(value ?? ''));
const render = (env) =>
  Object.entries(env)
    .map(([key, value]) => `${key}=${serialize(value)}`)
    .join('\n') + '\n';

// Compose 默认也会展开服务 env_file 中的双引号值，字面美元符号必须成对写入。
const escapeDollars = (value) => value.replaceAll('$', () => '$$');

// 用新建的私有文件替换旧文件，避免沿用已有文件的宽松权限。
const writeEnv = (name, content) => {
  const target = path.join(process.env.RUNNER_TEMP, `nubbi.${name}.env`);
  const pending = `${target}.${process.pid}`;
  fs.writeFileSync(pending, content, { mode: 0o600, flag: 'wx' });
  fs.renameSync(pending, target);
};

if (process.argv[2] === 'blog') {
  const key = process.env.BLOG_NUBBI_API_KEY;
  if (!key?.trim()) {
    console.error('[deploy] missing required env: BLOG_NUBBI_API_KEY');
    process.exit(1);
  }
  // Actions 把缺省和空变量都传成空串，只有显式的短横线才覆盖博客的默认用户名。
  const github = process.env.BLOG_GITHUB?.trim();
  const hideGithub = github === '-';
  const blogEnv = {
    NUBBI_API_URL: process.env.BLOG_NUBBI_API_URL || 'http://server:4000',
    NUBBI_API_KEY: key,
    NUBBI_ROOT_NOTE_ID: process.env.BLOG_NUBBI_ROOT_NOTE_ID,
    NUBBI_TAG: process.env.BLOG_NUBBI_TAG,
    BLOG_SITE_URL: process.env.BLOG_SITE_URL,
    BLOG_SITE_NAME: process.env.BLOG_SITE_NAME,
    BLOG_SITE_DESCRIPTION: process.env.BLOG_SITE_DESCRIPTION,
    BLOG_GITHUB: hideGithub ? undefined : github,
  };
  const values = Object.entries(blogEnv)
    .filter(([, value]) => value)
    .map(([name, value]) => [name, escapeDollars(value)]);
  writeEnv('blog', render(Object.fromEntries(values)) + (hideGithub ? 'BLOG_GITHUB=\n' : ''));
  return;
}

const appEnv = {
  VITE_API_URL: process.env.VITE_API_URL,
  VITE_AUTH_URL: process.env.VITE_AUTH_URL,
  VITE_SOCKET_URL: process.env.VITE_SOCKET_URL,
  MONGO_URI: process.env.MONGO_URI,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  CLIENT_URL: process.env.CLIENT_URL,
  AUTH_GITHUB_ID: process.env.AUTH_GITHUB_ID,
  AUTH_GITHUB_SECRET: process.env.AUTH_GITHUB_SECRET,
  AUTH_GOOGLE_ID: process.env.AUTH_GOOGLE_ID,
  AUTH_GOOGLE_SECRET: process.env.AUTH_GOOGLE_SECRET,
  AUTH_GOOLE_ID: process.env.AUTH_GOOLE_ID || '',
  AUTH_GOOLE_SECRET: process.env.AUTH_GOOLE_SECRET || '',
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_PASS: process.env.EMAIL_PASS,
  EMAIL_FROM: process.env.EMAIL_FROM || '',
  EMAIL_SERVICE: process.env.EMAIL_SERVICE || '',
  AI_CONFIG_SECRET: process.env.AI_CONFIG_SECRET || '',
  GH_IMAGE_REPO: process.env.GH_IMAGE_REPO || '',
  GH_IMAGE_TOKEN: process.env.GH_IMAGE_TOKEN || '',
  GH_IMAGE_BRANCH: process.env.GH_IMAGE_BRANCH || 'main',
  WEB_SEARCH_PROVIDER: process.env.WEB_SEARCH_PROVIDER || '',
  WEB_SEARCH_API_KEY: process.env.WEB_SEARCH_API_KEY || '',
  WEB_SEARCH_BASE_URL: process.env.WEB_SEARCH_BASE_URL || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: process.env.SMTP_PORT || '',
  SMTP_SECURE: process.env.SMTP_SECURE || '',
};

// 端口映射只由根配置控制，服务端进程始终监听 Compose 指定的容器端口。
const serverEnv = { ...appEnv, SERVER_PORT: '4000', SOCKET_PORT: '4040' };
const composeEnv = { ...appEnv };
for (const key of [
  'WEB_PORT',
  'SERVER_PORT',
  'SOCKET_PORT',
  'MCP_PORT',
  'MCP_BIND_ADDRESS',
  'MCP_ALLOWED_HOSTS',
  'MCP_ALLOWED_ORIGINS',
]) {
  if (process.env[key]) composeEnv[key] = process.env[key];
}

// 对象存储管理凭据只进入 Compose 配置，应用凭据由 Compose 显式注入。
for (const key of [
  'RUSTFS_ACCESS_KEY',
  'RUSTFS_SECRET_KEY',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
  'S3_PUBLIC_ENDPOINT',
  'S3_REGION',
  'S3_BUCKET',
  'S3_CORS_ORIGINS',
  'RUSTFS_BIND_ADDRESS',
  'RUSTFS_PORT',
  'RUSTFS_API_STALE_UPLOADS_EXPIRY',
]) {
  if (process.env[key]) composeEnv[key] = escapeDollars(process.env[key]);
}

writeEnv('root', render(composeEnv));
writeEnv('server', render(serverEnv));
