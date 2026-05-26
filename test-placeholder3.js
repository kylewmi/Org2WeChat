function normalizeTypography(htmlStr) {
  const tokens = htmlStr.split(/(<[^>]+>)/g);
  let inCode = false;
  let combined = '';
  
  for (let i = 0; i < tokens.length; i++) {
    if (i % 2 === 1) {
      const tag = tokens[i].toLowerCase();
      if (tag.startsWith('<code') || tag.startsWith('<pre')) {
        inCode = true;
      }
      
      if (inCode || tag.match(/^<\/?(pre|code|p|div|section|li|ul|ol|h[1-6]|blockquote|table|tr|th|td|hr|br)\b/)) {
        combined += `\u0005\u0001${i}\u0002\u0005`;
      } else {
        combined += `\u0001${i}\u0002`;
      }
      
      if (tag.startsWith('</code') || tag.startsWith('</pre')) {
         inCode = false;
      }
    } else {
      if (inCode) {
         combined += `\u0003${i}\u0004`; 
      } else {
         combined += tokens[i];
      }
    }
  }
  
  // 1. Punctuation
  combined = combined
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*),/g, '$1$2，')
    .replace(/,((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '，$1$2')
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*):/g, '$1$2：')
    .replace(/:((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '：$1$2')
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*)\?/g, '$1$2？')
    .replace(/\?((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '？$1$2')
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*)!/g, '$1$2！')
    .replace(/!((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '！$1$2')
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*);/g, '$1$2；')
    .replace(/;((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '；$1$2');

  // Parens
  combined = combined.replace(/([\u4e00-\u9fa5](?:\u0001\d+\u0002)*)?\(([^\u0005\)]*)\)((?:\u0001\d+\u0002)*[\u4e00-\u9fa5])?/g, (match, prefix, content, suffix) => {
     prefix = prefix || '';
     suffix = suffix || '';
     if (/[\u4e00-\u9fa5]/.test(prefix) || /[\u4e00-\u9fa5]/.test(content) || /[\u4e00-\u9fa5]/.test(suffix)) {
        return prefix + '（'  + content + '）' + suffix;
     }
     return match;
  });
  
  // Spacing
  combined = combined
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*)([a-zA-Z0-9])/g, '$1$2 $3')
    .replace(/([a-zA-Z0-9])((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '$1$2 $3');
    
  // Now restore
  const finalStr = combined
    .replace(/\u0001(\d+)\u0002/g, (_, i) => tokens[i])
    .replace(/\u0003(\d+)\u0004/g, (_, i) => tokens[i])
    .replace(/\u0005/g, ''); // we can just strip them!
    
  return finalStr;
}

console.log(normalizeTypography('测试(<a href="url">link</a>)测试'));
console.log(normalizeTypography('测试(test)后'));
console.log(normalizeTypography('<p>由于使用Node.js, 14:30开始</p>')); 
console.log(normalizeTypography('代码<code>:这(是)</code>被保护::的:哦'));

