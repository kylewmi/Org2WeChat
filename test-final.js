import fs from 'fs';
import { parseMarkdownToHtml } from './src/lib/mdParser.js';

const md = '在Web3中(比如Ethereum), 使用代码`console.log("14:30");`来实现。链接是[Google](http://google.com?q=前端)。数字1,000和3.14。';
console.log(parseMarkdownToHtml(md, { outputPlatform: 'wechat' }));
