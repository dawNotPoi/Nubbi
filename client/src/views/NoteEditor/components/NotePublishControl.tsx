import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import clsx from "clsx";
import { ChevronDown, Globe2, LockKeyhole } from "lucide-react";
import { useId, type ReactElement } from "react";
import type { NotePublication } from "../hooks/useNotePublication";

/**
 * 桌面先展开发布说明，手机复用笔记属性抽屉，说明文字不参与开关点击。
 * @param props 本篇发布状态及是否已处于手机属性面板。
 * @returns 同一开关和范围说明，桌面附带显示当前状态的入口。
 */
export default function NotePublishControl({
  publication,
  mobile = false,
}: {
  publication: NotePublication;
  mobile?: boolean;
}): ReactElement {
  const { published, protectedByPassword, pending, disabled, description, change } = publication;
  const hintId = useId();
  const Icon = protectedByPassword ? LockKeyhole : Globe2;
  const panel = (
    <div className="px-2.5 pb-3">
      <label
        className={clsx(
          "flex min-h-11 items-center gap-3 text-[15px] text-text-primary md:min-h-9 md:text-sm md:font-medium",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        {mobile && <Icon aria-hidden="true" className="size-5 text-text-subtle" />}
        <span className="flex-1">公开发布</span>
        <Switch
          aria-label="公开发布"
          aria-describedby={hintId}
          aria-busy={pending}
          checked={published}
          disabled={disabled}
          onCheckedChange={(checked) => void change(checked)}
        />
      </label>
      <p id={hintId} aria-live="polite" className="text-[13px] leading-5 text-text-muted">
        {description}
      </p>
    </div>
  );
  if (mobile) return panel;
  return (
    <Popover
      ariaLabel="公开发布设置"
      className="w-72 pb-0"
      trigger={
        <Button
          variant="ghost"
          size="toolbar"
          icon={<Icon aria-hidden="true" />}
          className={published && !protectedByPassword ? "text-[var(--accent-text)]" : undefined}
        >
          {published ? (protectedByPassword ? "密码保护" : "已公开") : "公开发布"}
          <ChevronDown aria-hidden="true" />
        </Button>
      }
    >
      {panel}
    </Popover>
  );
}
