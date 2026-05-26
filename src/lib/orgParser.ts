import { WECHAT_STYLES } from './wechatStyles';
import { WORD_STYLES } from './wordStyles';
import { normalizeTypography } from './typography';

export interface ParserOptions {
  themeColor?: string;
  fontSize?: string;
  outputPlatform?: 'wechat' | 'x' | 'word';
}

export function parseOrgToHtml(orgText: string, options: ParserOptions = {}): string {
  const lines = orgText.split('\n');
  let html = '';
  let inBlock = false;
  let blockType = '';
  let blockContent: string[] = [];
  
  let inList = false;
  let listType = ''; // 'ul' or 'ol'
  let listCounter = 0;
  
  let inTable = false;
  let tableRows: { isSeparator: boolean, cells: string[] }[] = [];
  
  const themeColor = options.themeColor || '#1a1a1a';
  const fontSize = options.fontSize || '16px';
  const isX = options.outputPlatform === 'x';
  const isWord = options.outputPlatform === 'word';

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
  
  const processTypography = (text: string) => {
    // Escape HTML first to prevent XSS and to avoid user HTML breaking our regex logic
    let processed = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    
    // Process backslash escapes for formatting characters to prevent them from being parsed
    processed = processed
      .replace(/\\\*/g, '&#42;')
      .replace(/\\\+/g, '&#43;')
      .replace(/\\\//g, '&#47;')
      .replace(/\\_/g, '&#95;')
      .replace(/\\=/g, '&#61;')
      .replace(/\\~/g, '&#126;')
      .replace(/\\\\/g, '&#92;');
    
    // Helper to safely apply replacements only outside of HTML tags
    const replaceOutsideHTML = (htmlStr: string, regex: RegExp, replaceStr: string) => {
      const tokens = htmlStr.split(/(<[^>]+>)/g);
      for (let i = 0; i < tokens.length; i++) {
        // Even indices are text nodes outside of HTML tags
        if (i % 2 === 0) {
          tokens[i] = tokens[i].replace(regex, replaceStr);
        }
      }
      return tokens.join('');
    };

    // Process markdown-style and org-style formatting
    // Use (^|[^\w]) equivalent to (?<=^|[^\w]) but compatible with older browsers
    
    const strongTag = isX ? `<strong>$2</strong>` : `<strong style="${STYLES.strong}">$2</strong>`;
    const emTag = isX ? `<em>$2</em>` : `<em style="${STYLES.em}">$2</em>`;
    const delTag = isX ? `<del>$2</del>` : `<del style="${STYLES.del || 'text-decoration: line-through;'}">$2</del>`;
    const uTag = isX ? `<u>$2</u>` : `<u style="text-decoration: underline;">$2</u>`;
    const codeTag = isX ? `<code>$2</code>` : `<code style="${STYLES.code || 'padding: 2px 4px; border-radius: 4px; background-color: #f3f4f6; color: #d63384; font-family: Consolas, monospace; font-size: 0.9em; margin: 0 2px;'}">$2</code>`;

    // Bold: **text**
    processed = replaceOutsideHTML(processed, /(^|[^\w])\*\*([^\n]+?)\*\*(?=$|[^\w])/g, `$1${strongTag}`);
    // Bold: *text*
    processed = replaceOutsideHTML(processed, /(^|[^\w])\*([^\n*]+?)\*(?=$|[^\w])/g, `$1${strongTag}`);
    // Italic: /text/
    processed = replaceOutsideHTML(processed, /(^|[^\w])\/([^\n/]+?)\/(?=$|[^\w])/g, `$1${emTag}`);
    // Strikethrough: +text+ (Strict space boundaries: must have space/punctuation on outside, no spaces on inside ends)
    const delRegex = /(^|[\s([{\u201c\u2018（《【‘“])\+([^\s\n+]+(?:[^\n+]*?[^\s\n+])?)\+(?=$|[\s.,;?!:\-)\]}\u201d\u2019，。！、？》】’”）])/g;
    processed = replaceOutsideHTML(processed, delRegex, `$1${delTag}`);
    // Underline: _text_
    processed = replaceOutsideHTML(processed, /(^|[^\w])_([^\n_]+?)_(?=$|[^\w])/g, `$1${uTag}`);
    // Code verbatim: =text=
    processed = replaceOutsideHTML(processed, /(^|[^\w])=([^\n=]+?)=(?=$|[^\w])/g, `$1${codeTag}`);
    // Code verbatim: ~text~
    processed = replaceOutsideHTML(processed, /(^|[^\w])~([^\n~]+?)~(?=$|[^\w])/g, `$1${codeTag}`);
    
    return isX ? processed : processed.replace(/\n/g, '<br/>');
  };
  
  const closeList = () => {
    if (inList) {
      if (isX) {
        html += `</${listType}>\n`;
      }
      inList = false;
      listType = '';
    }
  };

  const closeBlock = () => {
     if (inBlock) {
        if (blockType === 'QUOTE') {
          html += isX ? `<blockquote>\n` : `<blockquote style="${STYLES.blockquote || STYLES.quote}">\n`;
          const contentStr = blockContent.join('\n');
          const paragraphs = contentStr.split(/\n\s*\n/);
          paragraphs.forEach(p => {
             if(p.trim()) {
                const pStyle = isX ? '' : ` style="${STYLES.p.replace('var(--font-size, 16px)', fontSize)} margin-bottom: 0;"`;
                html += `<p${pStyle}>${processTypography(p.trim())}</p>\n`;
             }
          });
          html += `</blockquote>\n`;
       } else if (blockType === 'SRC' || blockType === 'EXAMPLE') {
          const preStyle = isX ? '' : ` style="${STYLES.pre}"`;
          const codeStyle = isX ? '' : ` style="${STYLES.code}"`;
          html += `<pre${preStyle}><code${codeStyle}>${blockContent.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>\n`;
       }
       inBlock = false;
       blockType = '';
       blockContent = [];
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
    
    // Check if there's a separator, which defines headers
    let separatorIndex = tableRows.findIndex(row => row.isSeparator);
    
    // Detect column alignments
    let colAligns: string[] = [];
    tableRows.forEach(row => {
      if (!row.isSeparator) {
        row.cells.forEach((cell, i) => {
          const content = cell.trim();
          if (content === '<r>') colAligns[i] = 'right';
          else if (content === '<c>') colAligns[i] = 'center';
          else if (content === '<l>') colAligns[i] = 'left';
        });
      }
    });

    // Remove rows that only contain alignment markers (and aren't mostly empty except for markers)
    let filteredRows = tableRows.filter(row => {
      if (row.isSeparator) return true;
      const textCells = row.cells.map(c => c.trim()).filter(c => c !== '');
      if (textCells.length > 0 && textCells.every(c => c === '<r>' || c === '<c>' || c === '<l>')) {
         return false; // hide this alignment row
      }
      return true;
    });
    
    separatorIndex = filteredRows.findIndex(row => row.isSeparator);
    let hasHeader = separatorIndex > 0;
    
    if (isX) {
      // Monospaced text table format for X
      let colWidths: number[] = [];
      filteredRows.forEach(row => {
        if (!row.isSeparator) {
          row.cells.forEach((cell, i) => {
            colWidths[i] = Math.max(colWidths[i] || 0, getStringWidth(cell.trim()));
          });
        }
      });

      html += `<pre><code>`;
      if (hasHeader) {
        for (let i = 0; i < separatorIndex; i++) {
          html += filteredRows[i].cells.map((cell, idx) => {
             const align = colAligns[idx] || 'left';
             return padString(cell.trim(), colWidths[idx], align);
          }).join(' | ') + '\n';
        }
        html += colWidths.map(w => '-'.repeat(w)).join('-+-') + '\n';
      }
      const startIndex = hasHeader ? separatorIndex + 1 : 0;
      for (let i = startIndex; i < filteredRows.length; i++) {
         if (filteredRows[i].isSeparator) continue;
         html += filteredRows[i].cells.map((cell, idx) => {
            const align = colAligns[idx] || 'left';
            return padString(cell.trim(), colWidths[idx], align);
         }).join(' | ') + '\n';
      }
      html += `</code></pre>\n`;
    } else {
      // HTML format for WeChat
      html += `<section style="${STYLES.tableWrapper || 'box-sizing: border-box; width: 100%; overflow-x: auto; margin-top: 0; margin-bottom: 1.6em;'}">\n`;
      html += `<table style="${STYLES.table}">\n`;
      if (hasHeader) {
        html += `<thead>\n`;
        for (let i = 0; i < separatorIndex; i++) {
          html += `<tr>\n`;
          filteredRows[i].cells.forEach((cell, idx) => {
            const align = colAligns[idx] || 'left';
            html += `<th style="${STYLES.th} text-align: ${align}; ${isWord ? 'background-color: #F2F2F2; font-weight: bold;' : ''}">${processTypography(cell.trim())}</th>\n`;
          });
          html += `</tr>\n`;
        }
        html += `</thead>\n`;
      }
      
      const startIndex = hasHeader ? separatorIndex + 1 : 0;
      if (startIndex < filteredRows.length) {
        html += `<tbody>\n`;
        for (let i = startIndex; i < filteredRows.length; i++) {
          if (filteredRows[i].isSeparator) continue; // Skip any extra separators
          html += `<tr>\n`;
          filteredRows[i].cells.forEach((cell, idx) => {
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
      const pText = paragraphBuffer.join(isX ? '\n' : '\n');
      const styleAttr = isX ? '' : ` style="${STYLES.p.replace('var(--font-size, 16px)', fontSize)}"`;
      html += `<p${styleAttr}>${processTypography(pText)}</p>\n`;
      paragraphBuffer = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Block handlers
    if (trimmed.toUpperCase().startsWith('#+BEGIN_')) {
      flushParagraph();
      closeList();
      flushTable();
      inBlock = true;
      const typeMatch = trimmed.match(/#\+BEGIN_([A-Z]+)/i);
      blockType = typeMatch ? typeMatch[1].toUpperCase() : 'EXAMPLE';
      continue;
    }
    
    if (trimmed.toUpperCase().startsWith('#+END_')) {
      closeBlock();
      continue;
    }

    if (inBlock) {
      blockContent.push(line);
      continue;
    }
    
    // Ignore meta lines like #+TITLE
    if (trimmed.startsWith('#+')) {
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(\*+)\s+(.*)/);
    if (headingMatch) {
      flushParagraph();
      closeList();
      flushTable();
      const level = headingMatch[1].length;
      const content = processTypography(headingMatch[2]);
      
      let style = '';
      if (!isX) {
        if (level === 1) style = ` style="${STYLES.h1}"`;
        else if (level === 2) style = ` style="${STYLES.h2}"`;
        else if (level === 3) style = ` style="${STYLES.h3}"`;
        else if (level === 4) style = ` style="${STYLES.h4 || STYLES.h3}"`;
        else if (level === 5) style = ` style="${STYLES.h5 || STYLES.h3}"`;
        else style = ` style="${STYLES.h6 || STYLES.h3}"`;
        
        const tag = level <= 3 ? `h${level}` : 'h3';
        html += `<${tag}${style}>${content}</${tag}>\n`;
      } else {
        if (level === 1) {
            html += `<h1>${content}</h1>\n`;
        } else if (level === 2) {
            html += `<h2>${content}</h2>\n`;
        } else {
            html += `<p><strong>${content}</strong></p>\n`;
        }
      }
      continue;
    }

    // Lists
    const ulMatch = line.match(/^(\s*)([-+])\s+(.*)/);
    const olMatch = line.match(/^(\s*)(\d+\.)\s+(.*)/);

    if (ulMatch || olMatch) {
      flushParagraph();
      flushTable();
      const currentListType = ulMatch ? 'ul' : 'ol';
      const content = processTypography((ulMatch ? ulMatch[3] : olMatch ? olMatch[3] : ''));
      
      if (!inList) {
        inList = true;
        listType = currentListType;
        const parsedMarker = parseInt(ulMatch ? '' : (olMatch ? olMatch[2] : ''), 10);
        listCounter = !isNaN(parsedMarker) ? Math.max(1, parsedMarker) : 1;
        if (isX) {
          html += `<${currentListType}>\n`;
        }
      } else if (listType !== currentListType) {
        if (isX) {
          html += `</${listType}>\n`;
        }
        inList = true;
        listType = currentListType;
        const parsedMarker = parseInt(ulMatch ? '' : (olMatch ? olMatch[2] : ''), 10);
        listCounter = !isNaN(parsedMarker) ? Math.max(1, parsedMarker) : 1;
        if (isX) {
          html += `<${currentListType}>\n`;
        }
      }
      
      let prefix = '';
      if (!isX) {
        if (listType === 'ol') {
          prefix = `${listCounter++}. `;
        } else {
          prefix = `• `;
        }
      }

      if (isX) {
        html += `  <li>${content}</li>\n`;
      } else {
        let pStyle = '';
        if (isWord) {
           pStyle = STYLES.p + `; margin-left: 18pt;`;
        } else {
           const itemMarginLeft = 2; // Flat depth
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

    // Tables
    if (trimmed.startsWith('|')) {
      flushParagraph();
      closeList();
      inTable = true;
      
      // Check if it's a separator line (e.g., |---+---| )
      const isSeparator = /^[\s\|\-\+]+$/.test(trimmed) && trimmed.includes('-');
      if (isSeparator) {
        tableRows.push({ isSeparator: true, cells: [] });
      } else {
        const cells = trimmed
          .replace(/^\|/, '') // Remove first pipe
          .replace(/\|$/, '') // Remove last pipe (if it ends with pipe)
          .split('|');
        tableRows.push({ isSeparator: false, cells });
      }
      continue;
    }

    // Empty lines
    if (trimmed === '') {
      flushParagraph();
      closeList();
      flushTable();
      continue;
    }

    // If we're here, it's normal text, but if we were previously in a table, the table has ended.
    flushTable();

    // Paragraph accumulation
    closeList();
    paragraphBuffer.push(trimmed);
  }

  flushParagraph();
  closeList();
  flushTable();
  closeBlock();

  html = normalizeTypography(html);

  // Wrap the entire output in a container that WeChat will respect
  if (isX) {
    return html;
  }
  return `<section style="${STYLES.container || 'max-width: 100%; box-sizing: border-box; overflow-wrap: break-word;'}">${html}</section>`;
}
