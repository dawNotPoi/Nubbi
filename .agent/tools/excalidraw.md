# 用 Haklex 画架构图

项目中的手绘架构图、流程图和通信图默认使用 [Haklex 白板](https://github.com/dawNotPoi/haklex)。样式以[已定稿的会议图](../../docs/meeting/communication-architecture.png)为准。先核对用户材料或模块 PRD 与实现中的参与者、箭头方向和可选链路。

## 新图

在目标模块目录写一个 `<图名>.ink.json`。示例中的 `tone` 可取 `blue`、`purple`、`green`、`amber`。每个元素只需描述内容、位置和用途。命令自动应用细笔手写中文、Caveat 西文、深色墨迹、浅底和 2 像素轮廓。

```json
{
  "title": "文件上传流程",
  "elements": [
    {"id":"title","kind":"text","role":"title","x":24,"y":12,"text":"文件上传流程"},
    {"id":"group","kind":"rectangle","role":"panel","tone":"blue","x":24,"y":100,"width":620,"height":160},
    {"id":"heading","kind":"text","role":"heading","x":48,"y":112,"text":"上传请求"},
    {"id":"client","kind":"rectangle","x":48,"y":180,"width":200,"height":56,"text":"浏览器"},
    {"id":"server","kind":"rectangle","x":414,"y":180,"width":200,"height":56,"text":"文件服务"},
    {"id":"request","kind":"arrow","x":256,"y":208,"points":[[0,0],[150,0]]}
  ]
}
```

从 Nubbi 根目录运行，下例中的路径替换为实际图稿。也可以在任意目录用 `python E:/Code/Nubbi/.agent/tools/haklex/diagram.py <输入文件>`。

```powershell
pnpm diagram docs/file/upload.ink.json
```

文字可用 `title`、`subtitle`、`heading` 或默认正文。形状默认是白底卡片，可用 `role: "panel"` 生成分组底板、`role: "note"` 生成旁注。每个元素可以用 `tone` 选色。独立方框之间可用 `from` / `to` 指定箭头两端的 ID；在大分组底板内用相对 `points` 指定箭头折点。导出后查看 PNG，核对中文、节点标签与箭头。

命令在输入旁生成同名的 PNG、SVG、HTML 白板及可编辑的 `.excalidraw`。重新运行 `.ink.json` 会重新生成这些文件。修改过白板元素后，保存下载的 `.excalidraw`，并以该文件为输入重新导出。

## 已有白板

```powershell
pnpm diagram docs/meeting/communication-architecture.excalidraw
```

此入口直接渲染原场景，保留手动排版和已有字体。已定稿的会议图以此源文件为准。

- 白板字段及简写见 [场景格式](haklex/scene-format.md)。发布到 Haklex 文章时读取 [LiteXML 编写说明](../skills/litexml-authoring/SKILL.md) 及其 [白板节点说明](../skills/litexml-authoring/references/nodes-extensions.md)。
- 仿博主原图时用白底、圆角、分组浅色底和少量卡片阴影；文字设为 `fontFamily: 5`，边线设为 `roughness: 0`。给中文标注及英文协议名留足宽度。
- 会议白板的英文、数字和接口路径使用 Caveat。中文可在工具栏切换「细笔手写」「龙藏手写」「志莽行书」，默认值随源图的 `appState.nubbiChineseHand` 保存，静态导出读取同一个值。旧图未指定时仍按原设置使用志莽行书。
- 「细笔手写」根据 [Hanzi Writer Data](https://github.com/chanind/hanzi-writer-data) 的笔画中心线绘制。若导出提示 `Nubbi Pen fallback`，列出的 Unicode 码位会使用备用手写体。为复现定稿笔迹，Agent 可从本地 `hanzi-writer-data` 包，或从 `https://unpkg.com/hanzi-writer-data@2.0.1/<汉字>.json` 取得缺字的逐字 JSON，保存为 `<汉字>.json`。只需传入字形目录，无需上传图稿。运行以下命令补字后重新导出。也可以对完整的离线数据目录执行一次。字形按 [Arphic Public License](handwriting-fonts/ARPHICPL.TXT) 分发。

```powershell
python .agent/tools/haklex/build-pen-font.py <逐字JSON目录> .agent/tools/handwriting-fonts/NubbiPen.ttf --extend
```
- 本地编写说明和场景格式来自 fork 的 `1e3e31285c89b1366ec8988480254369819a7c2f`。渲染调用原生 `@haklex/rich-ext-whiteboard/scene`。

从项目根目录运行：

```powershell
node .agent/tools/haklex/render.cjs docs/meeting/communication-architecture.excalidraw --png --editor
```

命令在源文件旁输出 SVG；`--png` 导出两倍尺寸图片，`--editor` 生成可在浏览器打开的 `.whiteboard.html`。点「编辑白板」进入 Haklex，点「下载修改后的源图」保存编辑。SVG、PNG 和 HTML 内的预览均可离线查看。导出时若编辑器依赖未全部安装，HTML 会在点击编辑时从 esm.sh 加载所缺的浏览器模块。

复制到新机器时，在 `.agent/tools/haklex` 下执行 `npm install --workspaces=false`。字体嵌入需要 Python 和 FontTools，PNG 导出还需要项目内的 Sharp。后续修改以 `.excalidraw` 为准。
