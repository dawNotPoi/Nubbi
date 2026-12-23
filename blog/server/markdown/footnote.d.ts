// 社区声明只引用 CommonJS 版解析器类型，这里使用服务端实际加载的 ESM 接口。
declare module "markdown-it-footnote" {
  import type { PluginSimple } from "markdown-it";

  /** 安装脚注语法与相互跳转的引用链接。 */
  const footnote: PluginSimple;
  export default footnote;
}
