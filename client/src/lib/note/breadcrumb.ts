import type { NotePathItem } from "@shared/contracts/note";

/** 当前笔记还未加载全部详情时，路径只需要标题和标识。 */
export type NoteBreadcrumbCurrent = {
  _id: string;
  title: string;
};

/** 省略项保留隐藏的路径，供页面展开或导航。 */
export type NoteBreadcrumbDisplayItem =
  | {
      type: "note";
      item: NotePathItem | NoteBreadcrumbCurrent;
      current?: boolean;
    }
  | {
      type: "ellipsis";
      key: string;
      hiddenItems: NotePathItem[];
    };

/**
 * 路径超过三级时保留起点、直接父级和当前项，其余祖先折叠到一个省略项中。
 * @param ancestors 从根节点到直接父级的有序路径。
 * @param current 当前展示的笔记或目录。
 * @returns 按显示顺序排列的路径与可展开的省略项。
 */
export const getNoteBreadcrumbItems = (
  ancestors: NotePathItem[],
  current: NoteBreadcrumbCurrent,
): NoteBreadcrumbDisplayItem[] => {
  if (ancestors.length === 0) {
    return [{ type: "note", item: current, current: true }];
  }

  if (ancestors.length === 1) {
    return [
      { type: "note", item: ancestors[0] },
      { type: "note", item: current, current: true },
    ];
  }

  const root = ancestors[0];
  const parent = ancestors[ancestors.length - 1];
  const hiddenItems = ancestors.slice(1, -1);

  return [
    { type: "note", item: root },
    ...(hiddenItems.length > 0
      ? [{ type: "ellipsis" as const, key: "collapsed", hiddenItems }]
      : []),
    { type: "note", item: parent },
    { type: "note", item: current, current: true },
  ];
};
