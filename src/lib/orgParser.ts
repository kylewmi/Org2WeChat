export interface ParserOptions {
  themeColor?: string;
  fontSize?: string;
}

const WECHAT_STYLES = {
  h1: 'font-size: 1.6em; font-weight: bold; margin-top: 1.2em; margin-bottom: 0.8em; line-height: 1.4; color: #1a1a1a;',
  h2: 'font-size: 1.3em; font-weight: bold; margin-top: 1.5em; margin-bottom: 1em; line-height: 1.4; color: #1a1a1a; padding-left: 12px; border-left: 4px solid var(--theme-color, #1a1a1a);',
  h3: 'font-size: 1.1em; font-weight: bold; margin-top: 1.2em; margin-bottom: 0.8em; line-height: 1.4; color: #333;',
  p: 'font-size: var(--font-size, 16px); line-height: 1.75; color: #3f3f3f; margin-bottom: 1.5em; letter-spacing: 0.5px; word-wrap: break-word;',
  ul: 'margin-left: 2em; margin-bottom: 1.5em; padding-left: 0; list-style-type: disc;',
  li: 'font-size: var(--font-size, 16px); line-height: 1.75; color: #3f3f3f; margin-bottom: 0.5em;',
  ol: 'margin-left: 2em; margin-bottom: 1.5em; padding-left: 0; list-style-type: decimal;',
  quote: 'border-left: 3px solid #d3d3d3; background-color: #f9f9f9; padding: 1em 1em 1em 1em; margin-bottom: 1.5em; color: #666; font-size: 15px; line-height: 1.6;',
  pre: 'background-color: #f3f4f6; padding: 1em; border-radius: 4px; overflow-x: auto; margin-bottom: 1.5em; box-sizing: border-box; width: 100%;',
  code: 'font-family: Consolas, "Courier New", monospace; white-space: pre; font-size: 14px; color: #24292e;',
  strong: 'font-weight: bold; color: inherit;',
  em: 'font-style: italic;',
  del: 'text-decoration: line-through; color: #999;',
  tableWrapper: 'box-sizing: border-box; width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; margin-bottom: 1.5em;',
  table: 'border-collapse: collapse; width: 100%; max-width: 100%;',
  th: 'border: 1px solid #EAEAEA; padding: 8px 12px; font-weight: bold; background-color: #F8F9FA; word-break: break-all;',
  td: 'border: 1px solid #EAEAEA; padding: 8px 12px; word-break: break-word;'
};

export function parseOrgToHtml(orgText: string, options: ParserOptions = {}): string {
  const lines = orgText.split('\n');
  let html = '';
  let inBlock = false;
  let blockType = '';
  let blockContent: string[] = [];
  
  let inList = false;
  let listType = ''; // 'ul' or 'ol'
  
  let inTable = false;
  let tableRows: { isSeparator: boolean, cells: string[] }[] = [];
  
  const themeColor = options.themeColor || '#1a1a1a';
  const fontSize = options.fontSize || '16px';
  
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
    
    // Bold: **text**
    processed = replaceOutsideHTML(processed, /(^|[^\w])\*\*([^\n]+?)\*\*(?=$|[^\w])/g, `$1<strong style="${WECHAT_STYLES.strong}">$2</strong>`);
    // Bold: *text*
    processed = replaceOutsideHTML(processed, /(^|[^\w])\*([^\n*]+?)\*(?=$|[^\w])/g, `$1<strong style="${WECHAT_STYLES.strong}">$2</strong>`);
    // Italic: /text/
    processed = replaceOutsideHTML(processed, /(^|[^\w])\/([^\n/]+?)\/(?=$|[^\w])/g, `$1<em style="${WECHAT_STYLES.em}">$2</em>`);
    // Strikethrough: +text+ (Strict space boundaries: must have space/punctuation on outside, no spaces on inside ends)
    const delRegex = /(^|[\s([{\u201c\u2018（《【‘“])\+([^\s\n+]+(?:[^\n+]*?[^\s\n+])?)\+(?=$|[\s.,;?!:\-)\]}\u201d\u2019，。！、？》】’”）])/g;
    processed = replaceOutsideHTML(processed, delRegex, `$1<del style="${WECHAT_STYLES.del}">$2</del>`);
    // Underline: _text_
    processed = replaceOutsideHTML(processed, /(^|[^\w])_([^\n_]+?)_(?=$|[^\w])/g, `$1<u style="text-decoration: underline;">$2</u>`);
    // Code verbatim: =text=
    const inlineCodeStyle = `padding: 2px 4px; border-radius: 4px; background-color: #f3f4f6; color: #d63384; font-family: Consolas, monospace; font-size: 0.9em; margin: 0 2px;`;
    processed = replaceOutsideHTML(processed, /(^|[^\w])=([^\n=]+?)=(?=$|[^\w])/g, `$1<code style="${inlineCodeStyle}">$2</code>`);
    // Code verbatim: ~text~
    processed = replaceOutsideHTML(processed, /(^|[^\w])~([^\n~]+?)~(?=$|[^\w])/g, `$1<code style="${inlineCodeStyle}">$2</code>`);
    
    return processed.replace(/\n/g, '<br/>\n');
  };
  
  const closeList = () => {
    if (inList) {
      html += `</${listType}>\n`;
      inList = false;
      listType = '';
    }
  };

  const closeBlock = () => {
     if (inBlock) {
        if (blockType === 'QUOTE') {
          html += `<blockquote style="${WECHAT_STYLES.quote}">\n`;
          const contentStr = blockContent.join('\n');
          const paragraphs = contentStr.split(/\n\s*\n/);
          paragraphs.forEach(p => {
             if(p.trim()) {
                html += `<p style="${WECHAT_STYLES.p.replace('var(--font-size, 16px)', fontSize)} margin-bottom: 0;">${processTypography(p.trim())}</p>\n`;
             }
          });
          html += `</blockquote>\n`;
       } else if (blockType === 'SRC' || blockType === 'EXAMPLE') {
          html += `<pre style="${WECHAT_STYLES.pre}"><code style="${WECHAT_STYLES.code}">${blockContent.join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</code></pre>\n`;
       }
       inBlock = false;
       blockType = '';
       blockContent = [];
     }
  };

  let paragraphBuffer: string[] = [];

  const flushTable = () => {
    if (!inTable || tableRows.length === 0) return;
    
    html += `<section style="${WECHAT_STYLES.tableWrapper}">\n`;
    html += `<table style="${WECHAT_STYLES.table}">\n`;
    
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
    
    if (hasHeader) {
      html += `<thead>\n`;
      for (let i = 0; i < separatorIndex; i++) {
        html += `<tr>\n`;
        filteredRows[i].cells.forEach((cell, idx) => {
          const align = colAligns[idx] || 'left';
          html += `<th style="${WECHAT_STYLES.th} text-align: ${align};">${processTypography(cell.trim())}</th>\n`;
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
          html += `<td style="${WECHAT_STYLES.td} text-align: ${align};">${processTypography(cell.trim())}</td>\n`;
        });
        html += `</tr>\n`;
      }
      html += `</tbody>\n`;
    }
    
    html += `</table>\n</section>\n`;
    
    inTable = false;
    tableRows = [];
  };

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      const pText = paragraphBuffer.join('\n');
      html += `<p style="${WECHAT_STYLES.p.replace('var(--font-size, 16px)', fontSize)}">${processTypography(pText)}</p>\n`;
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
      if (level === 1) style = WECHAT_STYLES.h1;
      else if (level === 2) style = WECHAT_STYLES.h2.replace('var(--theme-color, #1a1a1a)', themeColor);
      else style = WECHAT_STYLES.h3;
      
      const tag = level <= 3 ? `h${level}` : 'h3';
      
      html += `<${tag} style="${style}">${content}</${tag}>\n`;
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
        const listStyle = currentListType === 'ul' ? WECHAT_STYLES.ul : WECHAT_STYLES.ol;
        html += `<${currentListType} style="${listStyle}">\n`;
      } else if (listType !== currentListType) {
        closeList();
        inList = true;
        listType = currentListType;
        const listStyle = currentListType === 'ul' ? WECHAT_STYLES.ul : WECHAT_STYLES.ol;
        html += `<${currentListType} style="${listStyle}">\n`;
      }
      
      html += `  <li style="${WECHAT_STYLES.li.replace('var(--font-size, 16px)', fontSize)}">${content}</li>\n`;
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

  // Wrap the entire output in a container that WeChat will respect
  return `<section style="max-width: 100%; box-sizing: border-box; overflow-wrap: break-word;">${html}</section>`;
}
