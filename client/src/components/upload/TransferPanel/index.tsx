import { useRef, useState, type ReactElement } from "react";
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CloudUpload,
  Pause,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { useAtomValue, type ExtractAtomValue } from "jotai";
import { useUploadTaskActions } from "../hooks/useUploadTaskActions";
import { transferSummaryAtom } from "./transferModel";
import TransferRow from "./TransferRow";
import "./style.css";

type Transfers = ExtractAtomValue<typeof transferSummaryAtom>;

interface TransferPanelProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onUpload: () => void;
}

/**
 * 收起后仍显示未完成数量及整体上传进度，失败和全部暂停各有独立符号。
 * @param props 由传输队列提供的汇总状态。
 * @returns 工具栏的小尺寸进度指示。
 */
function TransferIndicator({ transfers }: { transfers: Transfers }): ReactElement {
  const { pending, progress, running, failed } = transfers;
  if (!pending.length) return <CloudUpload />;
  if (failed && !running) return <CircleAlert className="transferAlert" />;
  return (
    <span
      className="transferMeter"
      data-running={!!running}
      aria-hidden="true"
      style={{
        backgroundImage: "conic-gradient(currentColor " + progress + "%, var(--border-default) 0)",
      }}
    >
      <span>{running ? <ArrowUp /> : <Pause />}</span>
    </span>
  );
}

/**
 * 未完成项目保持原有顺序，完成记录可折叠或单独清除。
 * @param props 上传任务、目录来源和与页头共用的文件选择器。
 * @returns 局部传输面板和工具栏入口。
 */
export default function TransferPanel({
  open,
  setOpen,
  onUpload,
}: TransferPanelProps): ReactElement {
  const transfers = useAtomValue(transferSummaryAtom);
  const { pending, done, running, failed, summary, status } = transfers;
  const { cancelTask, removeTask, clearFinished } = useUploadTaskActions();
  const [expanded, setExpanded] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const empty = !pending.length && !done.length;
  return (
    <Popover
      ariaLabel="上传任务"
      open={open}
      offset={8}
      initialFocus={heading}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      className="transferPanel"
      trigger={
        <Button
          size="toolbar"
          variant="ghost"
          className="transferButton"
          aria-label="传输"
          title={summary}
          aria-description={summary}
        >
          <TransferIndicator transfers={transfers} />
          传输
          {pending.length > 0 && (
            <span className="transferCount" data-issue={!!failed && !!running && !open}>
              {pending.length}
            </span>
          )}
        </Button>
      }
    >
      <header className="transferHeading">
        <h2 ref={heading} tabIndex={-1}>
          上传任务
        </h2>
        {!empty && (
          <span role="status" aria-label={summary}>
            {status}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="关闭上传任务"
          title="关闭"
          onClick={() => setOpen(false)}
        >
          <X />
        </Button>
      </header>
      <div className="transferBody">
        {empty && (
          <div className="transferEmpty">
            <span>
              <CloudUpload />
            </span>
            <p>暂无上传任务</p>
            <Button variant="outline" size="sm" onClick={onUpload}>
              选择文件
            </Button>
          </div>
        )}
        {pending.length > 0 && (
          <ul className="transferPending" aria-label="未完成">
            {pending.map((task) => (
              <TransferRow key={task.id} task={task} onCancel={cancelTask} onRemove={removeTask} />
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <section className="transferHistory">
            <div className="historyHeader">
              <Button
                variant="ghost"
                size="xs"
                className="historyToggle"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? <ChevronDown /> : <ChevronRight />}已完成 <span>{done.length}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                className="clearTransfers"
                title="只清除已完成记录，保留文件"
                onClick={() => {
                  clearFinished();
                  setExpanded(true);
                  heading.current?.focus();
                }}
              >
                清除记录
              </Button>
            </div>
            {expanded && (
              <ul aria-label="已完成的上传">
                {done.map((task) => (
                  <TransferRow
                    key={task.id}
                    task={task}
                    onCancel={cancelTask}
                    onRemove={removeTask}
                  />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </Popover>
  );
}
