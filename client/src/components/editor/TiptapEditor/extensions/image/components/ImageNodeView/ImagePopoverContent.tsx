import { Button } from "@base-ui/react/button";
import { Tabs } from "@base-ui/react/tabs";
import { useEditorMode } from "../../../../editorModeContext";
import { useRef, useState, type ReactElement } from "react";
import { formatImageFileSize, isValidImageUrl } from "../../upload";

interface ImageSourceProps {
  maxFileSize?: number;
  multiple: boolean;
  onFiles: (files: File[]) => void;
  onLinks: (urls: string[]) => void;
}

/**
 * 新增与替换图片共用的来源选择器，两个来源都直接呈现在面板首层。
 * @param props 文件大小上限，以及选择文件或确认链接后的处理函数。
 * @returns 支持键盘切换来源的面板。
 */
export default function ImagePopoverContent({
  maxFileSize,
  multiple,
  onFiles,
  onLinks,
}: ImageSourceProps): ReactElement {
  const fileInput = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [invalid, setInvalid] = useState(false);
  const { onUploadImage, imageUploadTypes } = useEditorMode();
  const LinkInput = multiple ? "textarea" : "input";

  return (
    <Tabs.Root
      key={onUploadImage ? "files" : "links"}
      defaultValue={onUploadImage ? "upload" : "link"}
    >
      <Tabs.List aria-label="图片来源" className="grid grid-flow-col auto-cols-fr">
        {onUploadImage && <Tabs.Tab value="upload">本地上传</Tabs.Tab>}
        <Tabs.Tab value="link">图片链接</Tabs.Tab>
      </Tabs.List>
      {onUploadImage && (
        <Tabs.Panel value="upload" className="grid gap-2 px-3 py-4">
          <Button className="dn-editor__image-apply" onClick={() => fileInput.current?.click()}>
            选择图片文件
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={imageUploadTypes ? Array.from(imageUploadTypes).join(",") : "image/*"}
            multiple={multiple}
            hidden
            aria-label="本地图片文件"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) onFiles(files);
            }}
          />
          {maxFileSize && (
            <p className="text-center text-xs text-text-muted">
              单张图片最大 {formatImageFileSize(maxFileSize)}
            </p>
          )}
        </Tabs.Panel>
      )}
      <Tabs.Panel value="link" className="px-3 py-4">
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const urls = url
              .split(/\r?\n/)
              .map((value) => value.trim())
              .filter(Boolean);
            if (urls.length && urls.every(isValidImageUrl)) onLinks(urls);
            else setInvalid(true);
          }}
        >
          <LinkInput
            aria-label="图片链接地址"
            inputMode="url"
            placeholder={multiple ? "粘贴图片链接，每行一个" : "粘贴图片链接"}
            aria-invalid={invalid}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              setInvalid(false);
            }}
          />
          {invalid && (
            <p role="alert" className="text-xs text-danger-text">
              请输入 http 或 https 图片地址
            </p>
          )}
          <Button type="submit" className="dn-editor__image-apply" disabled={!url.trim()}>
            使用此链接
          </Button>
        </form>
      </Tabs.Panel>
    </Tabs.Root>
  );
}
