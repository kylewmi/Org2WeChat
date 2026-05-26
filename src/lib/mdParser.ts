import { WECHAT_STYLES } from './wechatStyles';
import { WORD_STYLES } from './wordStyles';
import { ParserOptions } from './orgParser';
import { normalizeTypography } from './typography';

export function parseMarkdownToHtml(mdText: string, options: ParserOptions = {}): string {
  const lines = mdText.split('\n');
  let html = '';
  
  let inBlockquote = false;
  let blockquoteContent: string[] = [];
  
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  
  let inList = false;
  let listType = ''; // 'ul' or 'ol'
  let listIndentLevel = 0; // for simple nested lists, we'll track spaces
  let listStack: { type: string, indent: number, counter: number }[] = [];
  
  let inTable = false;
  let tableRows: { isSeparator: boolean, cells: string[] }[] = [];
  
  const themeColor = options.themeColor || '#1a1a1a';
  const fontSize = options.fontSize || '16px';
  const isX = options.outputPlatform === 'x';
  const isWord = options.outputPlatform === 'word';

  // Extend styles for markdown specifics
  let STYLES: any;
  if (isWord) {
    STYLES = {};
    for (const [key, value] of Object.entries(WORD_STYLES)) {
      STYLES[key] = value.replace(/var\(--theme-color, #1a1a1a\)/g, themeColor);
    }
  } else {
    STYLES = {
      ...WECHAT_STYLES,
      h2: WECHAT_STYLES.h2.replace('var(--theme-color, #1a1a1a)', themeColor),
    };
  }
  
  const imagePlaceholder = isWord ? 
    'display: block; width: 100%; padding: 40px 20px; text-align: center; background-color: #f8f9fa; border: 0.5pt solid #E0E0E0; color: #6c757d; font-size: 10.5pt; margin-bottom: 12pt; box-sizing: border-box;' :
    'display: block; width: 100%; padding: 40px 20px; text-align: center; background-color: #f8f9fa; border: 1px dashed #ced4da; border-radius: 4px; color: #6c757d; font-size: 14px; margin-bottom: 1.5em; box-sizing: border-box;';
  
  const imageLink = isWord ? 'color: #0366d6; text-decoration: underline;' : 'color: #0366d6; text-decoration: none; word-break: break-all;';

  const processTypography = (text: string) => {
    let processed = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Process escape characters
    processed = processed
      .replace(/\\\*/g, '&#42;')
      .replace(/\\_/g, '&#95;')
      .replace(/\\~/g, '&#126;')
      .replace(/\\\\/g, '&#92;');

    const replaceOutsideHTML = (htmlStr: string, regex: RegExp, replaceStr: string) => {
      const tokens = htmlStr.split(/(<[^>]+>)/g);
      for (let i = 0; i < tokens.length; i++) {
        if (i % 2 === 0) {
          tokens[i] = tokens[i].replace(regex, replaceStr);
        }
      }
      return tokens.join('');
    };

    // Replace formatting with inline styles (wechat) or raw tags (x)
    const strongTag = isX ? `<strong>$3</strong>` : `<strong style="${STYLES.strong}">$3</strong>`;
    const emTag = isX ? `<em>$3</em>` : `<em style="${STYLES.em}">$3</em>`;
    const delTag = isX ? `<del>$2</del>` : `<del style="${STYLES.del || 'text-decoration: line-through;'}">$2</del>`;
    const codeTag = isX ? `<code>$2</code>` : `<code style="${STYLES.code || 'padding: 2px 4px; border-radius: 4px; background-color: #f3f4f6; color: #d63384; font-family: Consolas, monospace; font-size: 0.9em; margin: 0 2px;'}">$2</code>`;
    const imageLinkStyle = isX ? '' : ` style="${imageLink}"`;

    // Images: ![alt](url) -> render as placeholder
    // We match this before other things to avoid messing up the syntax inside
    processed = processed.replace(/!\[(.*?)\]\((.*?)\)/g, (match, alt, url) => {
      if (isX) {
        return `<div><p>🖼️ 图片占位: ${alt || '无'}</p><p><a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a></p></div>`;
      }
      return `<div style="${imagePlaceholder}"><div>🖼️ 此处有一张图片需要回填</div><div style="margin-top: 8px; font-size: 12px;">描述: ${alt || '无'}</div><div style="margin-top: 4px; font-size: 12px; overflow: hidden; text-overflow: ellipsis;">链接: <a href="${url}" style="${imageLink}" target="_blank" rel="noopener noreferrer">${url}</a></div></div>`;
    });
    
    // Links: [text](url)
    processed = processed.replace(/(?<!!)\[(.*?)\]\((.*?)\)/g, `<a href="$2"${imageLinkStyle} target="_blank">$1</a>`);

    // Bold: **text** or __text__
    processed = replaceOutsideHTML(processed, /(^|[^\w])(\*\*|__)([^\n]+?)\2(?=$|[^\w])/g, `$1${strongTag}`);
    
    // Italic: *text* or _text_
    processed = replaceOutsideHTML(processed, /(^|[^\w])([*_])([^\n]+?)\2(?=$|[^\w])/g, `$1${emTag}`);
    
    // Strikethrough: ~~text~~ (Using similar boundary logic to org-mode)
    const delRegex = /(^|[\s([{\u201c\u2018（《【‘“])~~([^\s\n~]+(?:[^\n~]*?[^\s\n~])?)~~(?=$|[\s.,;?!:\-)\]}\u201d\u2019，。！、？》】’”）])/g;
    processed = replaceOutsideHTML(processed, delRegex, `$1${delTag}`);
    
    // Inline code: `text`
    processed = replaceOutsideHTML(processed, /(^|[^\w])\`([^\n`]+?)\`(?=$|[^\w])/g, `$1${codeTag}`);

    return isX ? processed : processed.replace(/\n/g, '<br/>');
  };

  const closeListToLevel = (level: number) => {
    while (listStack.length > 0 && listStack[listStack.length - 1].indent >= level) {
      const { type } = listStack.pop()!;
      if (isX) {
        html += `</${type}>\n`;
      }
    }
    if (listStack.length === 0) {
      inList = false;
      listType = '';
    } else {
      listType = listStack[listStack.length - 1].type;
    }
  };

  const closeAllLists = () => closeListToLevel(0);

  const closeBlockquote = () => {
    if (inBlockquote) {
      if (isX) {
        html += `<blockquote>\n`;
      } else {
        html += `<blockquote style="${STYLES.blockquote || STYLES.quote}">\n`;
      }
      
      const contentStr = blockquoteContent.join('\n');
      const paragraphs = contentStr.split(/\n\s*\n/);
      paragraphs.forEach(p => {
        if(p.trim()) {
          const pStyle = isX ? '' : ` style="${STYLES.p.replace('var(--font-size, 16px)', fontSize)} margin-bottom: 0;"`;
          html += `<p${pStyle}>${processTypography(p.trim())}</p>\n`;
        }
      });
      html += `</blockquote>\n`;
      inBlockquote = false;
      blockquoteContent = [];
    }
  };

  let paragraphBuffer: string[] = [];

  const getStringWidth = (str: string) => {
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      w += str.charCodeAt(i) > 255 ? 2 : 1;
    }
    return w;
  };

  const padString = (str: string, length: number, align: string) => {
    const w = getStringWidth(str);
    const m = Math.max(0, length - w);
    if (align === 'right') {
      return ' '.repeat(m) + str;
    } else if (align === 'center') {
      const l = Math.floor(m / 2);
      const r = m - l;
      return ' '.repeat(l) + str + ' '.repeat(r);
    } else {
      return str + ' '.repeat(m);
    }
  };

  const flushTable = () => {
    if (!inTable || tableRows.length === 0) return;
    
    // Detect column alignments from markdown: |:---|:---:|---:|
    let separatorIndex = tableRows.findIndex(row => row.isSeparator);
    let colAligns: string[] = [];
    if (separatorIndex !== -1) {
      tableRows[separatorIndex].cells.forEach((cell, i) => {
        const content = cell.trim();
        if (content.startsWith(':') && content.endsWith(':')) colAligns[i] = 'center';
        else if (content.endsWith(':')) colAligns[i] = 'right';
        else if (content.startsWith(':')) colAligns[i] = 'left';
        else colAligns[i] = 'left'; // default
      });
    }

    if (isX) {
      let filteredRows = tableRows.filter(row => row.isSeparator || row.cells.some(c => c.trim() !== ''));
      let colWidths: number[] = [];
      filteredRows.forEach(row => {
        if (!row.isSeparator) {
          row.cells.forEach((cell, i) => {
            colWidths[i] = Math.max(colWidths[i] || 0, getStringWidth(cell.trim()));
          });
        }
      });

      html += `<pre><code>`;
      filteredRows.forEach(row => {
        if (row.isSeparator) {
          html += colWidths.map(w => '-'.repeat(w + 2)).join('|') + '\n';
        } else {
          html += row.cells.map((cell, idx) => {
            const align = colAligns[idx] || 'left';
            return ' ' + padString(cell.trim(), colWidths[idx], align) + ' ';
          }).join('|') + '\n';
        }
      });
      html += `</code></pre>\n`;
    } else {
      html += `<section style="${STYLES.tableWrapper || 'box-sizing: border-box; width: 100%; overflow-x: auto; margin-top: 0; margin-bottom: 1.6em;'}">\n`;
      html += `<table style="${STYLES.table}">\n`;
      let hasHeader = separatorIndex > 0;
      if (hasHeader) {
        html += `<thead>\n`;
        for (let i = 0; i < separatorIndex; i++) {
          html += `<tr>\n`;
          tableRows[i].cells.forEach((cell, idx) => {
            const align = colAligns[idx] || 'left';
            html += `<th style="${STYLES.th} text-align: ${align}; ${isWord ? 'background-color: #F2F2F2; font-weight: bold;' : ''}">${processTypography(cell.trim())}</th>\n`;
          });
          html += `</tr>\n`;
        }
        html += `</thead>\n`;
      }
      
      const startIndex = hasHeader ? separatorIndex + 1 : 0;
      if (startIndex < tableRows.length) {
        html += `<tbody>\n`;
        for (let i = startIndex; i < tableRows.length; i++) {
          if (tableRows[i].isSeparator) continue; // Skip extra separators
          html += `<tr>\n`;
          tableRows[i].cells.forEach((cell, idx) => {
            const align = colAligns[idx] || 'left';
            const zebraStyle = isWord && i % 2 !== 0 && !hasHeader ? 'background-color: #F8F9FA;' : (isWord && i % 2 === 0 && hasHeader ? 'background-color: #F8F9FA;' : '');
            html += `<td style="${STYLES.td} text-align: ${align}; ${zebraStyle}">${processTypography(cell.trim())}</td>\n`;
          });
          html += `</tr>\n`;
        }
        html += `</tbody>\n`;
      }
      html += `</table>\n</section>\n`;
    }
    
    inTable = false;
    tableRows = [];
  };

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      const pText = paragraphBuffer.join('\n');
      const textHtml = processTypography(pText);
      const styleAttr = isX ? '' : ` style="${STYLES.p.replace('var(--font-size, 16px)', fontSize)}"`;
      if (isX) {
         html += `<p>${textHtml.replace(/\n/g, '<br/>')}</p>\n`;
      } else {
         html += `<p${styleAttr}>${textHtml}</p>\n`;
      }
      paragraphBuffer = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Code blocks
    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        flushParagraph();
        closeAllLists();
        closeBlockquote();
        flushTable();
        inCodeBlock = true;
      } else {
        html += `<pre style="${STYLES.pre}"><code style="${STYLES.code}">${codeBlockContent.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>\n`;
        inCodeBlock = false;
        codeBlockContent = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Blockquotes
    if (line.match(/^\s*>/)) {
      flushParagraph();
      closeAllLists();
      flushTable();
      inBlockquote = true;
      blockquoteContent.push(line.replace(/^\s*>\s?/, ''));
      continue;
    } else if (inBlockquote) {
      // If it's an empty line, or a normal text line, we might continue the blockquote if it's tight,
      // but in standard markdown, a blank line breaks the blockquote.
      if (trimmed === '') {
        closeBlockquote();
      } else {
        // Technically, lazy continuation would keep adding it to blockquote. Let's just break it on empty line.
        blockquoteContent.push(line);
      }
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(\#{1,6})\s+(.*)/);
    if (headingMatch) {
      flushParagraph();
      closeAllLists();
      flushTable();
      const level = headingMatch[1].length;
      const content = processTypography(headingMatch[2]);
      
      let style = '';
      if (level === 1) style = STYLES.h1;
      else if (level === 2) style = STYLES.h2;
      else if (level === 3) style = STYLES.h3;
      else if (level === 4) style = STYLES.h4 || STYLES.h3;
      else if (level === 5) style = STYLES.h5 || STYLES.h3;
      else style = STYLES.h6 || STYLES.h3;
      
      const tag = level <= 3 ? `h${level}` : 'h3';
      
      if (isX) {
        if (level > 2) {
          html += `<p><strong>${content}</strong></p>\n`;
        } else {
          html += `<h${level}>${content}</h${level}>\n`;
        }
      } else {
        html += `<${tag} style="${style}">${content}</${tag}>\n`;
      }
      continue;
    }

    // Lists
    const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s+(.*)/);
    if (listMatch) {
      flushParagraph();
      flushTable();
      const indent = listMatch[1].length;
      const marker = listMatch[2];
      const content = processTypography(listMatch[3]);
      const currentListType = /[-*+]/.test(marker) ? 'ul' : 'ol';
      
      if (!inList || indent > (listStack.length > 0 ? listStack[listStack.length - 1].indent : -1)) {
        // New nested list
        inList = true;
        listType = currentListType;
        const parsedMarker = parseInt(marker, 10);
        const startCounter = !isNaN(parsedMarker) ? Math.max(1, parsedMarker) : 1;
        listStack.push({ type: currentListType, indent, counter: startCounter });
        if (isX) {
          html += `<${currentListType}>\n`;
        }
      } else if (indent < listStack[listStack.length - 1].indent) {
        // Close lists until we match the indent
        closeListToLevel(indent + 1); // keep the one that matches this indent or lower
      }
      
      let prefix = '';
      if (!isX && listStack.length > 0) {
        const top = listStack[listStack.length - 1];
        if (top.type === 'ol') {
          prefix = `${top.counter++}. `;
        } else {
          prefix = `• `;
        }
      }

      if (isX) {
        html += `  <li>${content}</li>\n`;
      } else {
        const listDepth = listStack.length; // 1-based depth
        
        let pStyle = '';
        if (isWord) {
           pStyle = STYLES.p + `; margin-left: ${listDepth * 18}pt;`;
        } else {
           const itemMarginLeft = listDepth * 2;
           pStyle = `display: flex; margin-bottom: 0.8em; margin-left: ${itemMarginLeft}em; font-size: ${fontSize}; line-height: 1.75; color: #3f3f3f;`;
        }
        
        html += `<p style="${pStyle}">`;
        if (!isWord) {
           html += `<span style="min-width: 1.5em; flex-shrink: 0; font-family: 'JetBrains Mono', Consolas, monospace; color: #8e8e8e;">${prefix}</span>`;
        } else {
           html += `<span style="min-width: 1.5em;">${prefix}</span>`;
        }
        html += `<span>${content}</span>`;
        html += `</p>\n`;
      }
      continue;
    }

    // Horizontal rule
    if (trimmed.match(/^(---+|\*\*\*+|___+)$/)) {
      flushParagraph();
      closeAllLists();
      flushTable();
      if (isX) {
        html += `<hr />\n`;
      } else {
        html += `<hr style="border: none; border-top: 1px solid #eaeaea; margin: 2em 0;" />\n`;
      }
      continue;
    }

    // Tables
    if (trimmed.startsWith('|')) {
      flushParagraph();
      closeAllLists();
      inTable = true;
      
      // Check if it's a separator line (e.g., |---|---| )
      const isSeparator = /^[\s\|\-:]+$/.test(trimmed) && trimmed.includes('-');
      if (isSeparator) {
        const cells = trimmed
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|');
        tableRows.push({ isSeparator: true, cells });
      } else {
        const cells = trimmed
          .replace(/^\|/, '') // Remove first pipe
          .replace(/\|$/, '') // Remove last pipe
          .split('|');
        tableRows.push({ isSeparator: false, cells });
      }
      continue;
    }

    // Empty lines
    if (trimmed === '') {
      flushParagraph();
      closeAllLists();
      flushTable();
      continue;
    }
    
    // Line continued
    flushTable();

    // Paragraph accumulation
    closeAllLists();
    paragraphBuffer.push(trimmed);
  }

  flushParagraph();
  closeAllLists();
  closeBlockquote();
  flushTable();
  if (inCodeBlock) {
    if (isX) {
      html += `<pre><code>${codeBlockContent.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>\n`;
    } else {
      html += `<pre style="${STYLES.pre}"><code style="${STYLES.code}">${codeBlockContent.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>\n`;
    }
  }

  html = normalizeTypography(html);

  if (isX) {
    return html;
  }
  return `<section style="${STYLES.container || 'max-width: 100%; box-sizing: border-box; overflow-wrap: break-word;'}">${html}</section>`;
}
