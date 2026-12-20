import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAllNotes } from "@/api/note";
import { noteKeys } from "@/lib/note/keys";
import { getTokenRootOptions, type TokenRootOption } from "../model";

/** 桌面和手机共享同一份候选目录及显式选择。 */
export interface TokenRootSelection {
  options: TokenRootOption[];
  selected?: TokenRootOption;
  select: (id: string | undefined) => void;
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

/**
 * 复用笔记库的账号缓存，提交时只认可当前列表中仍符合条件的选择。
 * @param ownerId 当前会话账号。
 * @param enabled 仅创建公开笔记只读密钥时加载目录。
 * @returns 不含笔记正文、密码等字段的目录选择状态。
 */
export function useTokenRoot(ownerId: string, enabled: boolean): TokenRootSelection {
  const [selectedId, select] = useState<string>();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: noteKeys.allLists(ownerId),
    queryFn: getAllNotes,
    enabled,
    retry: false,
  });
  const options = useMemo(
    () => (enabled && data && !isError ? getTokenRootOptions(data) : []),
    [data, enabled, isError],
  );

  return {
    options,
    selected: options.find((item) => item.id === selectedId),
    select,
    loading: isPending,
    failed: isError,
    retry: () => void refetch(),
  };
}
