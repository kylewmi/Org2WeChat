const WECHAT_STYLES = {
  strong: 'font-weight: bold; color: inherit;',
  em: 'font-style: italic;'
};

function processTypography(text) {
  function replaceOutsideHTML(html, regex, replaceStr) {
    const tokens = html.split(/(<[^>]+>)/g);
    for (let i = 0; i < tokens.length; i++) {
        if (i % 2 === 0) {
            tokens[i] = tokens[i].replace(regex, replaceStr);
        }
    }
    return tokens.join('');
  }

  let processed = text;
  
  processed = replaceOutsideHTML(processed, /(^|[^\w])\*\*([^\n]+?)\*\*(?=$|[^\w])/g, `$1<strong style="${WECHAT_STYLES.strong}">$2</strong>`);
  processed = replaceOutsideHTML(processed, /(^|[^\w])\*([^\n*]+?)\*(?=$|[^\w])/g, `$1<strong style="${WECHAT_STYLES.strong}">$2</strong>`);
  processed = replaceOutsideHTML(processed, /(^|[^\w])\/([^\n/]+?)\/(?=$|[^\w])/g, `$1<em style="${WECHAT_STYLES.em}">$2</em>`);

  return processed;
}

console.log(processTypography("Check this link: https://google.com/path/to/thing/ and /italic/"));
console.log(processTypography("这是**加粗**，这是*普通的*, 这是/斜体/"));
