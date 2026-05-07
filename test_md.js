import { parseMarkdownToHtml } from './src/lib/mdParser.ts';

const md = `
# 大标题

## 二级标题设计克制

支持加粗 **加粗** 和 __也加粗__
支持斜体 *斜体* 和 _斜体_
支持删除线 ~~删掉哦~~，但通缩~~安全~~去中心化 不应该误判（其实我们用的 ~~，可能情况和 + 不一样，但也先测一下边界）。

### 嵌套列表

- 一级无序
  - 二级无序
    - 三级无序
- 回到一级无序

1. 一级有序
   1. 二级有序
2. 结束

> 这是引用
> 还有第二行

\`\`\`javascript
const a = 1;
\`\`\`

![图片说明](https://placeholder.com/img.png)
`;

console.log(parseMarkdownToHtml(md));
