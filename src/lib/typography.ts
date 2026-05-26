export function normalizeTypography(htmlStr: string): string {
  const tokens = htmlStr.split(/(<[^>]+>)/g);
  let inCode = false;
  let combined = '';
  
  for (let i = 0; i < tokens.length; i++) {
    if (i % 2 === 1) { // HTML Tag
      const tag = tokens[i].toLowerCase();
      if (tag.startsWith('<code') || tag.startsWith('<pre')) {
        inCode = true;
      }
      
      // We wrap block elements with \u0005 to prevent cross-block regex matching
      if (inCode || tag.match(/^<\/?(pre|code|p|div|section|li|ul|ol|h[1-6]|blockquote|table|tr|th|td|hr|br)\b/)) {
        combined += `\u0005\u0001${i}\u0002\u0005`;
      } else {
        combined += `\u0001${i}\u0002`;
      }
      
      if (tag.startsWith('</code') || tag.startsWith('</pre')) {
         inCode = false;
      }
    } else { // Text node
      if (inCode) {
         // Hide code text completely from regex rules
         combined += `\u0003${i}\u0004`; 
      } else {
         combined += tokens[i];
      }
    }
  }
  
  // 1. Punctuation (comma, colon, question mark, exclamation, semicolon)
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

  // 2. Parentheses (using pair matching and checking boundaries/content)
  combined = combined.replace(/([\u4e00-\u9fa5](?:\u0001\d+\u0002)*)?\(([^\u0005\)]*)\)((?:\u0001\d+\u0002)*[\u4e00-\u9fa5])?/g, (match, prefix, content, suffix) => {
     prefix = prefix || '';
     suffix = suffix || '';
     if (/[\u4e00-\u9fa5]/.test(prefix) || /[\u4e00-\u9fa5]/.test(content) || /[\u4e00-\u9fa5]/.test(suffix)) {
        return prefix + '（'  + content + '）' + suffix;
     }
     return match;
  });
  
  // 3. Spacing (Chinese / English & Number boundary)
  combined = combined
    .replace(/([\u4e00-\u9fa5])((?:\u0001\d+\u0002)*)([a-zA-Z0-9])/g, '$1$2 $3')
    .replace(/([a-zA-Z0-9])((?:\u0001\d+\u0002)*)([\u4e00-\u9fa5])/g, '$1$2 $3');
    
  // Restore original tokens
  const finalStr = combined
    .replace(/\u0001(\d+)\u0002/g, (_, i) => tokens[parseInt(i, 10)])
    .replace(/\u0003(\d+)\u0004/g, (_, i) => tokens[parseInt(i, 10)])
    .replace(/\u0005/g, '');
    
  return finalStr;
}
