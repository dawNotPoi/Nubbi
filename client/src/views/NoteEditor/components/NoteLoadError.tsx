import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";

/**
 * @param props 是否读取失败及重新请求笔记的入口。
 * @returns 保留导航与恢复操作的文档异常页。
 */
export default function NoteLoadError({
  failed,
  retry,
}: {
  failed: boolean;
  retry: () => void;
}): ReactElement {
  return (
    <div className="flex h-full flex-col">
      <Header>笔记</Header>
      <div className="m-auto space-y-4 px-5 text-center">
        <h1 role="alert" className="text-lg font-semibold">
          {failed ? "无法加载笔记" : "笔记不存在或已被删除"}
        </h1>
        <p className="text-sm text-text-muted">
          {failed ? "请检查网络连接后重试。" : "请确认链接是否正确，或到回收站查看。"}
        </p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to={routes.noteLib}>返回笔记库</Link>
          </Button>
          <Button variant="primary" onClick={retry}>
            重试
          </Button>
        </div>
      </div>
    </div>
  );
}
