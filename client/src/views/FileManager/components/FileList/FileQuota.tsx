import type { FileStats } from "@shared/contracts/file";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { formatFileSize } from "@/lib/file/presentation";
import { HardDrive } from "lucide-react";
import type { ReactElement } from "react";

/**
 * @param props 同一服务端配额口径下的已用与预留空间。
 * @returns 简短的空间用量和可展开的明细。
 */
export default function FileQuota({ stats }: { stats: FileStats }): ReactElement {
  const { usedBytes, reservedBytes, quotaBytes } = stats;
  const total = usedBytes + reservedBytes;
  const usagePercent = quotaBytes > 0 ? Math.min(100, Math.max(0, (total / quotaBytes) * 100)) : 0;
  return (
    <Popover
      ariaLabel="存储空间"
      className="quotaDetails"
      trigger={
        <Button
          className="fileQuotaTrigger"
          variant="ghost"
          size="xs"
          aria-label="查看空间用量"
          icon={<HardDrive />}
        >
          <span>
            已用 {formatFileSize(total)} / {formatFileSize(quotaBytes)}
          </span>
          <span className="fileQuotaBar" aria-hidden="true">
            <span style={{ width: `${usagePercent}%` }} />
          </span>
        </Button>
      }
    >
      <strong>存储空间</strong>
      <progress aria-label="已使用和预留空间" value={total} max={quotaBytes} />
      <div>
        已用空间<span>{formatFileSize(usedBytes)}</span>
      </div>
      <div>
        上传中预留<span>{formatFileSize(reservedBytes)}</span>
      </div>
      <div>
        总容量<span>{formatFileSize(quotaBytes)}</span>
      </div>
    </Popover>
  );
}
