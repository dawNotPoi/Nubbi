
/** 笔记私有查询 key；每次调用都必须显式传入 ownerId。 */
export const noteKeys = {
  all: (ownerId: string) => ["account", ownerId, "notes"] as const,
  lists: (ownerId: string) =>
    ["account", ownerId, "notes", "list"] as const,
  allLists: (ownerId: string) =>
    ["account", ownerId, "notes", "list", "all"] as const,
  treeRoot: (ownerId: string) =>
    ["account", ownerId, "notes", "list", "tree"] as const,
  tree: (ownerId: string, parentId: string | null) =>
    ["account", ownerId, "notes", "list", "tree", parentId ?? "root"] as const,
  recentRoot: (ownerId: string) =>
    ["account", ownerId, "notes", "recent"] as const,
  recent: (ownerId: string) =>
    ["account", ownerId, "notes", "recent"] as const,
  detailRoot: (ownerId: string) =>
    ["account", ownerId, "notes", "detail"] as const,
  detail: (ownerId: string, noteId: string) =>
    ["account", ownerId, "notes", "detail", noteId] as const,
  ancestorsRoot: (ownerId: string) =>
    ["account", ownerId, "notes", "ancestors"] as const,
  ancestors: (ownerId: string, noteId: string) =>
    ["account", ownerId, "notes", "ancestors", noteId] as const,
  searchRoot: (ownerId: string) =>
    ["account", ownerId, "notes", "search"] as const,
  search: (ownerId: string, keyword: string) =>
    ["account", ownerId, "notes", "search", keyword] as const,
};
