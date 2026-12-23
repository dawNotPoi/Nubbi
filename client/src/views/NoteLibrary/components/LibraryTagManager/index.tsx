import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import {
  useWorkspaceSecondaryVariant,
  type WorkspaceSecondaryVariant,
} from "@/components/layout/workspace/context";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Tags } from "lucide-react";
import type { ReactElement } from "react";
import { TagDirectory } from "./TagDirectory";

interface LibraryTagManagerProps {
  compact: boolean;
  disabled: boolean;
  variant?: WorkspaceSecondaryVariant;
  onDelete: (names: string[]) => void;
}

/**
 * @param props 工具栏外观、账号可用状态、按钮风格覆写及筛选同步回调。
 * @returns 标签管理入口与面板。
 */
export default function LibraryTagManager({
  compact,
  disabled,
  variant,
  onDelete,
}: LibraryTagManagerProps): ReactElement {
  const secondaryVariant = useWorkspaceSecondaryVariant(variant);
  return (
    <Modal
      title="标签管理"
      fixedHeader
      trigger={
        compact ? (
          <MobileHeaderActionButton label="标签管理" disabled={disabled} icon={Tags} />
        ) : (
          <Button
            aria-label="标签管理"
            disabled={disabled}
            icon={<Tags />}
            variant={secondaryVariant}
            className="h-9 rounded-control px-3.5 font-medium"
            size="lg"
          >
            标签管理
          </Button>
        )
      }
    >
      <TagDirectory onDelete={onDelete} />
    </Modal>
  );
}
