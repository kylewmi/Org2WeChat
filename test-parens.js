let s = '测试(test) ';
let s2 = ' (中文) ';
let s3 = ' (test)测试';
let s4 = ' (test) ';

function f(str) {
  // optionally matches inline tag placeholders as well
  const INLINE = '(?:\\u0001\\d+\\u0002)*';
  const prefixRegex = new RegExp(`([\\u4e00-\\u9fa5]${INLINE})?\\(`, 'g');
  // wait we can just do this:
  return str.replace(/([\u4e00-\u9fa5](?:\u0001\d+\u0002)*)?\(([^\)]*)\)((?:\u0001\d+\u0002)*[\u4e00-\u9fa5])?/g, (match, prefix, content, suffix) => {
     prefix = prefix || '';
     suffix = suffix || '';
     if (/[\u4e00-\u9fa5]/.test(prefix) || /[\u4e00-\u9fa5]/.test(content) || /[\u4e00-\u9fa5]/.test(suffix)) {
        return prefix + '（'  + content + '）' + suffix;
     }
     return match;
  });
}
console.log(f(s));
console.log(f(s2));
console.log(f(s3));
console.log(f(s4));
console.log(f('测试<a href="x">(</a>test)')); // not matching because <a href="x"> is NOT an inline tag to the regex unless we include it
