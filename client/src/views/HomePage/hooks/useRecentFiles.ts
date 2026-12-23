import { fetchRecentFiles, fileRecentQueryKey } from "@/api/file";
import { authClient } from "@/lib/auth/auth-client";
import type { RecentFilesData } from "@shared/contracts/file";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

/**
 * 两端始终查询同样的五条记录，手机只在展示时截取前四条。
 * @returns 按账号隔离的文件查询状态与重试入口。
 */
export function useRecentFiles(): UseQueryResult<RecentFilesData> {
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  return useQuery({
    queryKey: fileRecentQueryKey(owner),
    queryFn: () => fetchRecentFiles(5),
    enabled: Boolean(owner),
  });
}
