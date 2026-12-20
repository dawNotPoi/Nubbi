import { httpError } from "@/common/http-error";
import Note, { type NoteEntity } from "@/models/note";
import type { FilterQuery } from "mongoose";

/** 认证完成后取得的固定归属和目录，均不能由读取请求指定。 */
export interface PublicationGrant {
  userId: string;
  rootNoteId: string;
}

/** 可选参数只允许核对或缩小已经签发的授权。 */
export interface PublicationScopeInput {
  rootNoteId?: string;
  requiredTag?: string;
}

/** 限制单次开放查询占用数据库的时间。 */
export const PUBLICATION_QUERY_TIMEOUT = 5_000;

/** 上锁、回收和跨账号节点同时切断其下全部分支。 */
function traversableNotes(userId: string): FilterQuery<NoteEntity> {
  return { userId, deletedAt: null, password: { $in: [null, ""] } };
}

/**
 * 一次读取账号内的连接关系。签发和读取均检查根直至顶层的完整路径，
 * 无需逐级查询，也不把私密笔记的标题、正文或其他属性带到应用层。
 * @param grant 已认证账号和待验证的目录根。
 * @returns 仅含可连接节点的子到父映射。
 */
export async function loadPublicationTree(
  grant: PublicationGrant,
): Promise<Map<string, string | null>> {
  const { userId, rootNoteId } = grant;
  if (!userId || !rootNoteId) throw httpError(403, "缺少目录授权");
  const links = await Note.find(traversableNotes(userId))
    .select({ _id: 1, parentId: 1 })
    .maxTimeMS(PUBLICATION_QUERY_TIMEOUT)
    .lean();
  const parents = new Map<string, string | null>();
  for (const { _id, parentId } of links) {
    parents.set(String(_id), parentId == null ? null : String(parentId));
  }

  const visited = new Set<string>();
  let id: string | null = rootNoteId;
  while (id !== null) {
    const parent = parents.get(id);
    if (parent === undefined || visited.has(id)) {
      throw httpError(403, "授权目录不可用");
    }
    visited.add(id);
    id = parent;
  }
  return parents;
}

/**
 * 迭代遍历避免深层目录递归溢出，查询只需包含有子节点的目录，排除大量叶节点。
 * @param parents 已检查根路径的层级关系。
 * @param rootNoteId 授权根。
 * @returns 可以直接挂载公开笔记的目录标识。
 */
function reachableParents(parents: Map<string, string | null>, rootNoteId: string): string[] {
  const children = new Map<string, string[]>();
  for (const [id, parent] of parents) {
    if (parent === null) continue;
    const siblings = children.get(parent);
    if (siblings) siblings.push(id);
    else children.set(parent, [id]);
  }

  const directories = new Set([rootNoteId]);
  for (const id of directories) {
    for (const child of children.get(id) ?? []) {
      if (children.has(child)) directories.add(child);
    }
  }
  return [...directories];
}

/**
 * 所有内容、计数及父标题查询都必须重新验证当前账号、公开标记、状态和父目录。
 * @param grant 只读密钥绑定的信息。
 * @param input 请求声明的目录和必需标签。
 * @returns 数据库查询的固定授权条件。
 */
export async function publicationFilter(
  grant: PublicationGrant,
  input: PublicationScopeInput,
): Promise<FilterQuery<NoteEntity>> {
  if (input.rootNoteId !== undefined && input.rootNoteId !== grant.rootNoteId) {
    throw httpError(403, "授权目录不匹配");
  }
  const parents = await loadPublicationTree(grant);
  return {
    ...traversableNotes(grant.userId),
    published: true,
    parentId: { $in: reachableParents(parents, grant.rootNoteId) },
    $nor: [{ _id: grant.rootNoteId }],
    ...(input.requiredTag && { tags: input.requiredTag }),
  };
}
