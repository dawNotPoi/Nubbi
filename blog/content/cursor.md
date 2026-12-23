# 中文输入法还在选字，回车怎么就发出去了？
<!-- 2026-12-09 | 前端, 输入法 -->

聊天框里打完「明天」，按下回车选词。字没选完，消息已经发出去了，气泡里只剩下一串 ming'tian。

## 这次回车归谁

输入法开始组合文字时，浏览器会发出 `compositionstart`。在组合结束前，空格、数字、上下键和回车都有可能在给候选框下指令。

先把监听范围缩到输入框上，看看按下回车时浏览器说了什么。

```js
input.addEventListener('keydown', event => {
  if (event.key !== 'Enter') return
  console.log(event.key, event.isComposing)
})
```

普通的回车会得到 `false`。在拼音组合期间，通常能看到 `true`。这时候提前调用 `preventDefault()`，连选词都可能一起拦住。

## 让输入法先处理

把判断放到提交之前。这里约定 Shift 加回车换行，消息框用的是 textarea。

```js
input.addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.shiftKey) return
  if (event.isComposing || event.repeat) return
  event.preventDefault()
  input.form?.requestSubmit()
})
```

提交按钮和键盘共用表单的 submit 事件。去空格、禁止重复发送、失败后保留原文，都放在那里。

## 留一轮手动检查

| 操作 | 预期 |
| --- | --- |
| 拼音输入到一半，按回车 | 交给输入法 |
| 选完词，再按回车 | 提交一次 |
| Shift 加回车 | 换行 |
| 长按回车 | 不连续提交 |

> [!NOTE]
> 不同浏览器和输入法发出组合事件的时机有差别。遇到例外时，把 compositionend 和 keydown 的顺序也记下来，尤其要留意手机上的「发送」键。

最后，把输入法切回英文。一个只测了中文的修复，可能会让普通回车也跟着失效。
