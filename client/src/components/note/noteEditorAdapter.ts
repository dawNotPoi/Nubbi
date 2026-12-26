import { uploadImage } from "@/api/fileAccess";
import { publicArticles } from "@/api/publicArticles";
import type { TiptapEditorProps } from "@/components/editor/TiptapEditor";
import { Select } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { IMAGE_UPLOAD_TYPES } from "@shared/image-formats";
import NoteImagePanel from "./NoteImagePanel";

/** 完整笔记与新建草稿共用图床、通知和项目控件，类型导入保持正文按需加载。 */
export const NOTE_EDITOR_ADAPTER = {
  articles: publicArticles,
  onUploadImage: uploadImage,
  imageUploadTypes: IMAGE_UPLOAD_TYPES,
  components: { ImagePanel: NoteImagePanel, LanguageSelect: Select },
  /** 按编辑器指定的语义显示全局通知。 */
  onNotify: ({ tone, message }) => {
    toast[tone](message);
  },
} satisfies TiptapEditorProps;
