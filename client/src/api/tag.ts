import { collectPages } from "./collectPages";
import request, { getJson } from "./request";
import { getDefaultTagColor, type NoteTagDefinition } from "@shared/note-tag-color";

/**
 * @returns 标签名称与色组，兼容只提供名称的旧服务端。
 */
export async function getTags(): Promise<NoteTagDefinition[]> {
  const tags = await collectPages<string | NoteTagDefinition>((pagination) =>
    getJson("tag/list", {
      ...pagination,
      includeColor: "1",
    }),
  );
  return tags.map((item) =>
    typeof item === "string" ? { name: item, color: getDefaultTagColor(item) } : item,
  );
}

/**
 * 为当前账号创建标签。
 * @param name 新标签名称。
 * @returns 服务端确认的标签名。
 */
export function createTag(name: string): Promise<string> {
  return request("tag/create", { name });
}

/**
 * 按名称移除当前账号的标签。
 * @param name 待删除的标签名。
 * @returns 删除操作的确认响应。
 */
export function deleteTag(name: string): Promise<null> {
  return request("tag/delete", { name }, "delete");
}

/**
 * @param definition 标签名称和目标色组。
 * @returns 已保存的目录项。
 */
export function updateTagColor(definition: NoteTagDefinition): Promise<NoteTagDefinition> {
  return request("tag/color", definition, "put");
}
