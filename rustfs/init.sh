#!/bin/sh
set -eu
umask 077

: "${S3_PUBLIC_ENDPOINT:?缺少浏览器可访问的 S3 地址}"
: "${S3_ACCESS_KEY_ID:?缺少专用应用 access key}" "${S3_SECRET_ACCESS_KEY:?缺少专用应用密钥}"
if [ "$S3_ACCESS_KEY_ID" = "$RUSTFS_ACCESS_KEY" ] || [ "$S3_SECRET_ACCESS_KEY" = "$RUSTFS_SECRET_KEY" ]; then
  echo 'RustFS 管理凭据与 Nubbi 应用凭据必须独立。' >&2
  exit 1
fi

# 只接受明确的网站来源，允许的字符集同时排除了 XML 元字符、路径和通配符。
awk 'BEGIN {
  count = split(ENVIRON["S3_CORS_ORIGINS"], origins, ",")
  if (!count) exit 1
  print "<CORSConfiguration xmlns=\"http://s3.amazonaws.com/doc/2006-03-01/\"><CORSRule>"
  for (i = 1; i <= count; i++) {
    origin = origins[i]
    gsub(/^ +| +$/, "", origin)
    if (origin !~ /^https?:\/\/([a-zA-Z0-9.-]+|\[[0-9A-Fa-f:]+\])(:[0-9]+)?$/) exit 1
    printf "<AllowedOrigin>%s</AllowedOrigin>\n", origin
  }
  print "<AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedMethod>PUT</AllowedMethod>"
  print "<AllowedHeader>*</AllowedHeader><ExposeHeader>ETag</ExposeHeader><ExposeHeader>Content-Range</ExposeHeader>"
  print "<ExposeHeader>Accept-Ranges</ExposeHeader><MaxAgeSeconds>600</MaxAgeSeconds></CORSRule></CORSConfiguration>"
}' > /tmp/cors.xml || { echo 'S3_CORS_ORIGINS 必须是逗号分隔的 HTTP(S) Origin。' >&2; exit 1; }

# ListBucket 让应用可区分不存在的对象与权限失败；对象写入、读取和分片操作仅授权 files/。
case "$S3_BUCKET" in
  ''|*[!a-z0-9.-]*) echo 'S3_BUCKET 必须使用小写字母、数字、点或连字符。' >&2; exit 1 ;;
esac
bucket_arn="arn:aws:s3:::$S3_BUCKET"
cat > /tmp/app-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {"Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": ["$bucket_arn"]},
    {"Effect": "Allow", "Action": [
      "s3:GetObject", "s3:PutObject", "s3:DeleteObject",
      "s3:ListMultipartUploadParts", "s3:AbortMultipartUpload"
    ], "Resource": ["$bucket_arn/files/*"]}
  ]
}
EOF

endpoint=http://rustfs:9000
target="local/$S3_BUCKET"
rc alias set local "$endpoint" "$RUSTFS_ACCESS_KEY" "$RUSTFS_SECRET_KEY" --region "$S3_REGION" --bucket-lookup path >/dev/null
rc bucket create --ignore-existing "$target" --region "$S3_REGION"
rc bucket anonymous set private "$target"
rc bucket cors set "$target" /tmp/cors.xml

# 已有账号保留密钥并收敛策略；新的 access key 用于轮换。创建响应可能包含密钥。
if rc admin service-account info local "$S3_ACCESS_KEY_ID" >/dev/null 2>&1; then
  rc admin service-account update local "$S3_ACCESS_KEY_ID" --policy /tmp/app-policy.json >/dev/null
else
  # 当前服务端会校验非空账号名称，即使客户端把该选项标为可选。
  rc admin service-account create local "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" --name nubbi-files --policy /tmp/app-policy.json >/dev/null
fi
rc alias set app "$endpoint" "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" --region "$S3_REGION" --bucket-lookup path >/dev/null
# 指定应用别名和私有桶，按官方 CLI 的对象列举入口验证 ListBucket。
rc object list "app/$S3_BUCKET" >/dev/null
echo 'RustFS 私有桶、跨域规则和应用凭据已就绪。'
