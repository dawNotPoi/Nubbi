# 文件管理讨论记录

## [2026-11-22] 第 1 轮：文件存储统一使用 S3

### 已决策

| 决策 | 理由 |
| --- | --- |
| 文件管理采用 S3 作为唯一运行时文件存储后端，不保留 local / s3 双后端或失败后落盘兜底。 | 用户明确选择 S3，并要求放弃本地存储方案。 |
| 项目处于开发阶段，直接切换 S3，不处理历史文件迁移或旧上传任务兼容。 | 用户明确说明无需处理旧文件。 |
| 存储以 S3 Bucket 协议兼容为边界，不再要求服务端自带同品牌 SDK。 | 用户第 6 轮明确放宽 SDK 归属要求，要求对比常见与新兴开源方案。 |

### 拟议实施方案（尚未实施）

- 先更新文件 PRD 和 S3 实施方案，再改代码。本次仅讨论方案，未修改业务代码。
- 浏览器直接向私有 Bucket 上传分片；服务端负责鉴权、配额预留、对象 key 分配、签名、完成上传及持久化任务恢复，不再接收文件分片并落盘合并。
- 以 S3 协议封装实际需要的对象操作，不引入本地适配器或多后端插件体系；具体服务商及兼容能力待确认。
- 文件记录保存 bucket / objectKey 等对象定位信息，不持久化过期签名 URL；目录和文件名仍由 MongoDB 管理。对象 key 使用服务端生成的唯一标识，不依赖目录名称或客户端抽样哈希。
- 上传任务保存对象定位、S3 uploadId、分片信息及完成状态；签名刷新、暂停恢复、配额、用户隔离、目标目录复核与现有业务约定衔接。恢复和完成时由服务端向 S3 核实分片，不只相信客户端提交结果。
- 非空文件优先采用统一的原生 Multipart 流程，由服务端完成上传，避免可重复使用的普通 PUT 签名改写已发布对象；零字节文件行为须按现有请求校验另行明确。
- 将完整性 checksum 与秒传指纹分开处理，不能把抽样 MD5 或 Multipart ETag 当成完整文件 MD5。
- 完成上传与 MongoDB 落库采用可恢复、幂等的状态转换；处理完成请求超时、服务端重启、取消与完成竞争、孤儿对象及分片清理。S3 与数据库不存在跨系统原子事务。
- 预览和下载在 Nubbi 校验归属后签发短期访问链接；分享仍由 Nubbi 入口校验。保留 Range、下载文件名与响应类型语义，明确已经签发的 URL 的有效窗口。
- 删除队列改为对象清理队列，按对象定位检查引用后删除，失败重试；取消和过期任务终止 Multipart，Bucket 生命周期清理未完成分片作为兜底。
- 开发、预发布和生产隔离 Bucket；配置最小权限、CORS 与必要响应头。缺失配置或 S3 不可用时显式报错，不回退到本地文件。
- 直接按 S3 设计文件和上传任务模型，不编写历史文件迁移脚本、本地读取兼容或旧上传任务转换逻辑。
- S3 功能验收后移除文件模块的本地存储实现和运行时存储卷挂载；无需处理旧文件不代表授权清空数据库、删除已有 Docker 卷或备份，本次不执行这些操作。
- 执行 lint、类型检查、构建和真实 S3/浏览器验收，不新增自动化测试文件。覆盖续传、重启恢复、权限、分享、视频拖动、删除重试、配额及账号注销。

### 待明确的部署及范围信息

- 使用 AWS S3 还是具体的 S3 兼容服务，部署地区、endpoint、bucket 与凭证配置方式。
- 笔记图片当前是独立的 GitHub 图床链路；是否同批迁往 S3 尚未确认，不将文件管理后端决策自动扩大为图片内容迁移授权。

### 关键上下文

- 当前方案入口：`docs/file/PRD.md`；图片独立方案：`docs/image/PRD.md`。
- 当前代码的上传、合并、秒传存在性检查、交付和清理均依赖本地文件系统；PRD 中的 COS 描述不能作为已实现依据。
- 当前工作区已有大量未提交改动，其中包括上传与认证调用方；实现时须基于现有改动增量调整，不覆盖其他工作。
- 本记录区分用户已确认方向与 Agent 的实施建议，不能视为 S3 已接入或迁移已执行。

## [2026-11-22] 第 2 轮：开发阶段直接切换

- 用户确认项目仍在开发阶段，不需要处理旧文件。
- 上文实施建议已移除历史迁移和兼容步骤，该决定取代第 1 轮提出的条件式迁移建议。
- 本轮仅更新方案记录，尚未修改业务代码或删除已有数据。

## [2026-11-22] 第 3 轮：自托管 S3 与项目 Docker 部署

### 用户补充

- 用户考虑本地部署 S3，要求推荐合适的项目/库及跟随现有 Docker 的部署方案。

### 第 3 轮历史推荐（未采用，当前选型以第 6 轮为准）

- 存储服务推荐 SeaweedFS，使用官方文档推荐的 `chrislusf/seaweedfs` 镜像和 `weed mini` 单节点模式。实施时选定并验证发行版本及镜像摘要，不直接依赖浮动 `latest` 或假定主分支文档全部适用于选定版本。
- 服务端使用 AWS SDK for JavaScript v3 的 `@aws-sdk/client-s3` 与 `@aws-sdk/s3-request-presigner`；浏览器通过签名 URL 上传，不持有存储凭证。
- 在现有 Compose 中新增 `s3` 服务、独立持久卷 `s3_data` 和可重复执行的 `s3-init` 初始化任务；初始化负责私有 Bucket、应用专用最小权限凭证、CORS 和选定版本支持的分片过期清理策略。初始化成功后再启动依赖它的应用服务。
- 本地开发直接暴露 S3 8333 端口到回环地址；远程访问使用浏览器实际可达的主机地址，HTTPS 部署通过独立存储域名和反向代理提供访问。Master、Filer、管理及其他非 S3 接口不向外发布，避免绕过 S3 权限。
- 分别配置内部操作 endpoint（例如 `http://s3:8333`）和浏览器签名 endpoint（例如本机开发的 `http://localhost:8333`）。签名时就使用外部地址，不能签名后替换主机名；反向代理保留签名相关 Host、路径和查询参数，按官方文档核验 externalUrl 配置。
- 使用 path-style 寻址并核验 region、Multipart、checksum、CORS、ETag 响应头、Range 和下载文件名行为；以实际所选发行版本的兼容性验收为准。
- Compose 凭证必须显式配置，不允许缺失凭证后进入匿名模式。初始化凭证与应用运行凭证分离，密钥不提交到仓库。
- 本地部署 S3 仍由 S3 服务将对象持久化到磁盘；Nubbi 仅通过 S3 API 访问。单宿主机部署不提供跨机器容灾，需单独备份对象数据、存储元数据及 MongoDB。
- 当前仅记录推荐；尚未修改 Compose、安装 SDK、启动容器或完成运行验证。

### 核验来源（2026-11-22）

- SeaweedFS 官方仓库与许可证：https://github.com/seaweedfs/seaweedfs
- 官方单节点及 Docker 部署说明：https://github.com/seaweedfs/seaweedfs/wiki/Quick-Start-with-weed-mini
- 官方 S3 API 支持表：https://github.com/seaweedfs/seaweedfs/wiki/Amazon-S3-API
- AWS SDK v3 官方示例：https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html
- MinIO 原社区仓库已标注归档和不再维护，因此本次不将该原仓库作为新部署首选：https://github.com/minio/minio

## [2026-11-22] 第 4 轮：优先同一项目官方 SDK

### 已确认约束

- 用户认可 MinIO 生态提供服务端和配套 SDK 的思路，要求给出对应开源项目及其自有 SDK，不接受未经说明的跨项目 SDK 搭配。
- 第 3 轮 SeaweedFS + AWS SDK 仅为此前建议，不作为已选定或可直接实施的方案；本轮未安装任何依赖。

### 已核实对应关系与限制

- MinIO 开源服务端：https://github.com/minio/minio ，仓库已于 2026-04-25 归档，README 明示不再维护。
- MinIO 官方 JavaScript/TypeScript SDK：https://github.com/minio/minio-js ，npm 包名为 `minio`，内置 TypeScript 类型；当前页面未标记归档，不能把服务端停止维护等同于 SDK 已停止维护，也不能据此保证 SDK 的维护频率。
- 官方 API 文档：https://github.com/minio/minio-js/blob/master/docs/API.md ，列有对象读写、删除、元数据查询、签名链接和 SDK 自动分片上传等能力。
- SDK 的自动分片上传不能直接等同于项目要求的浏览器直传、刷新续传和服务端可恢复完成流程。公开 API 对完整分片生命周期的覆盖仍需核实，不能擅自调用内部 API、另添 AWS SDK 或退回本地文件存储。
- 用户目前确认的是生态配套原则，尚不能视为已经选定归档版 MinIO 的具体版本、镜像及长期维护方案。

## [2026-11-22] 第 5 轮：MinIO 费用及免费许可核查

- 用户询问当前 MinIO 是否因付费而不适合项目；本轮不执行部署。
- 原 AGPLv3 社区版仍按开源许可使用，不应说成所有 MinIO 都必须付费；但官方已停止维护该版本。
- AIStor 存在免费档与商业付费档，免费档不等于开源版。当前官方法律中心将 11.X 及以后版本与历史版本协议分列。
- 当前 AIStor Free 11.X 及以后版本协议明确限定非商业开发测试、单节点、最多 10 TiB，禁止生产使用及再分发。定价页的免费档描述更宽泛，不能只据定价页承诺可免费生产部署。
- Agent 判断：原社区版维护终止，当前免费档不满足项目长期免费自托管及后续生产使用目标，因此不推荐 MinIO 作为 Nubbi 新项目的默认存储服务；官方 SDK 配套关系本身不构成选择服务端的充分理由。
- 尚未确定替代服务，保留用户要求的开源、维护状态、官方 SDK/官方明确支持关系和 Compose 部署核验约束，不自动恢复第 3 轮推荐。
- 来源：https://www.min.io/legal/aistor-free-agreement 、https://www.min.io/legal 、https://www.min.io/pricing 。以上为 2026-11-22 实际取得页面的摘要；具体版本需对应其适用协议。

## [2026-11-22] 第 6 轮：标准 S3 边界与新兴开源服务选型

### 当前已确认方向

- 以 S3 Bucket 兼容为要求，取消第 4 轮的同项目自有 SDK 限制。
- 继续保持 S3 唯一存储、开发阶段不处理旧文件、随现有 Docker Compose 部署。
- 本轮请求是调查和推荐，尚未授权为某一候选执行正式部署；未修改业务代码或 Compose。

### 调研与建议

| 候选 | 已核实事实 | 对 Nubbi 的判断 |
| --- | --- | --- |
| RustFS | Apache-2.0；2026-09-16 宣布 1.0 GA；当前官方 release 为 1.0.6；提供 Docker、控制台与标准 S3 SDK 文档。 | 推荐作为当前开发阶段的首选接入候选，正式版历史短，须实际验收数据与上传生命周期。 |
| SeaweedFS | Apache-2.0；当前 release 为 4.54；官方提供 weed mini 单节点部署及 Multipart 操作。 | 历史更长的备选，功能范围更广，需管理额外组件入口。 |
| Garage | AGPLv3；定位轻量自托管；官方兼容表支持签名、Multipart、CORS，但未实现标准 Bucket Policy 和对象版本控制。 | 资源受限场景可考虑，权限配置存在供应商差异。 |
| PGSTY Silo | AGPLv3；独立维护的 MinIO 分支；官方公布 20261112 发行，提供镜像、控制台及维护修复。 | 偏向需要延续 MinIO 路线的部署，本项目无旧 MinIO 数据，对该优势依赖较低。 |

- 此处排名为 Agent 根据当前项目阶段作出的工程判断；不把 star 数、下载量或项目方生产可用声明作为独立质量证明，不声称存在可核实的全栈项目市场份额排名。
- RustFS 官方明确推荐 AWS SDK v3，且说明没有第一方 JavaScript SDK。建议 Nubbi 使用 `@aws-sdk/client-s3` 和 `@aws-sdk/s3-request-presigner`，仅通过公开标准 S3 操作访问，不自行实现签名或依赖 RustFS 内部 API。
- 文件业务仍由 MongoDB 管理；对象存储服务的创建凭证、运维和初始化可采用服务专属配置，避免将管理 API 当作 S3 通用能力。未来更换 endpoint 仍需验证兼容性，已有对象需要迁移，不能承诺只改环境变量就迁移完数据。
- Docker 设计：一个 `s3` 服务（候选 RustFS）、独立数据卷、幂等初始化任务、应用专用凭证；服务端配置内部 endpoint 和浏览器签名 endpoint，管理控制台默认仅本机可达。镜像锁定经验证发行版本与摘要，不直接使用 latest。
- 第一阶段实测：普通上传、Multipart 上传与续传、取消和过期清理、完成超时恢复、重启持久化、私有读取与删除、CORS/ETag、中文文件名、Range、预览及分享。按项目约束不创建自动化测试文件。
- RustFS 单节点单盘模式没有存储冗余；可用于当前开发验证，不能把该 Compose 拓扑描述为生产高可用。上线备份与冗余另行确定。

### 原始来源（核验日 2026-11-22）

- https://github.com/rustfs/rustfs
- https://github.com/rustfs/rustfs/releases/tag/1.0.6
- https://rustfs.com/blog/announcing-rustfs-1-0-0-ga/
- https://docs.rustfs.com/en/developer/sdk/javascript
- https://docs.rustfs.com/en/installation/container
- https://github.com/seaweedfs/seaweedfs/releases/tag/4.54
- https://github.com/seaweedfs/seaweedfs/wiki/Quick-Start-with-weed-mini
- https://github.com/deuxfleurs-org/garage/blob/main-v2/doc/book/reference-manual/s3-compatibility.md
- https://github.com/pgsty/silo

## [2026-11-22] 第 7 轮：确认 RustFS 和浏览器直传

- 已选定 RustFS 随项目 Docker Compose 部署，应用通过标准 S3 API 使用私有 Bucket。
- 浏览器先向 Nubbi 申请上传。Nubbi 校验身份、目录和配额，初始化任务并签发分片 URL。浏览器向 RustFS 上传分片后，Nubbi 核实分片、完成上传并登记文件。
- 下载、预览及分享先经过 Nubbi 鉴权或校验分享链接，再由浏览器通过短期签名 URL 读取对象。存储凭证保存在服务端。
- Compose 内部操作使用服务名。签名使用浏览器可达的 S3 地址，部署时可经 HTTPS 反向代理转发到 RustFS，文件字节无需由 Express 转发。
- 本轮确认目标架构。实现契约和接口以[文件模块 PRD](./PRD.md)为准，首次启动与验收步骤见[RustFS 部署说明](../../rustfs/README.md)。
