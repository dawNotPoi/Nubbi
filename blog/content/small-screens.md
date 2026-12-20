# 给小屏幕的代码块留一条横向滚动条
<!-- 2026-10-22 | 前端, CSS -->

一篇文章里只有一行代码特别长，结果整页都能左右拖动。先别急着给 body 加 overflow，试试把窗口拖到手机宽度，看看究竟是谁在撑开页面。

## 给正文收缩的余地

如果正文在 Grid 的第一列，目录在第二列，可以把第一列的最小宽度设成零。

```css
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 14rem;
}
```

## 把滚动留给代码块

```css
pre {
  max-width: 100%;
  overflow-x: auto;
  white-space: pre;
}
```

再试试在代码块之外左右滑。正文应该已经稳住了，代码也不必为了适应屏幕而折成好几行。
