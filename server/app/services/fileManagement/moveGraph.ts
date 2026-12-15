/** 文件夹层级图：folderId → parentId */
export type FolderGraph = Map<string, string | null>;
/**
 * 在同一份目录快照中展开批量选择，嵌套选择或循环引用只访问一次。
 * @param graph 当前账号的目录及其父目录。
 * @param rootIds 请求删除的目录标识。
 * @returns 实际存在的选中目录及其全部后代。
 */
export const collectFolderSubtrees = (
  graph: FolderGraph,
  rootIds: string[],
): Set<string> => {
  const childrenMap = new Map<string, string[]>();
  for (const [id, parentId] of graph) {
    if (parentId === null) continue;
    const children = childrenMap.get(parentId) ?? [];
    children.push(id);
    childrenMap.set(parentId, children);
  }
  const selected = new Set<string>();
  for (const rootId of rootIds) {
    if (!graph.has(rootId) || selected.has(rootId)) continue;
    const queue = [rootId];
    selected.add(rootId);
    for (let i = 0; i < queue.length; i++) {
      for (const childId of childrenMap.get(queue[i]) ?? []) {
        if (selected.has(childId)) continue;
        selected.add(childId);
        queue.push(childId);
      }
    }
  }
  return selected;
};

/** 判断目标文件夹是否为源文件夹自身或其后代（不可移动） */
export const isInvalidFolderTarget = (
  sourceId: string,
  targetId: string | null,
  graph: FolderGraph,
): boolean => {
  let currentId = targetId;
  const visited = new Set<string>();
  while (currentId) {
    if (currentId === sourceId) return true;
    if (visited.has(currentId)) return true;
    visited.add(currentId);
    currentId = graph.get(currentId) ?? null;
  }
  return false;
};
