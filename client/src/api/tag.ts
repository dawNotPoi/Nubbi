import { collectPages } from "./collect-pages";
import type { PaginatedResult } from "./pagination";
import type { ApiResponse } from "./request";
import request, { Get } from "./request";
import { getDefaultTagColor, type NoteTagDefinition } from "../../../shared/note-tag-color";

/** @returns 标签名称与色组，兼容只提供名称的旧服务端。 */
export async function getTags(): Promise<ApiResponse<NoteTagDefinition[]>> {
  const response = await collectPages((pagination) => Get<PaginatedResult<string | NoteTagDefinition>>(
    "tag/list", { ...pagination, includeColor: "1" },
  ));
  return { ...response, data: response.data.map((item) =>
    typeof item === "string" ? { name: item, color: getDefaultTagColor(item) } : item,
  ) };
}

export async function createTag(name: string) {
  return request<string>("tag/create", { name }, "post");
}

export async function deleteTag(name: string) {
  return request<null>("tag/delete", { name }, "delete");
}

/** @param definition 标签名称和目标色组。@returns 已保存的目录项。 */
export function updateTagColor(definition: NoteTagDefinition): Promise<ApiResponse<NoteTagDefinition>> {
  return request("tag/color", definition, "put");
}
