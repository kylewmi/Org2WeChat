import React, { useState, useRef, useEffect, useCallback } from 'react';
import { UploadCloud, Copy, FileText, Check, Settings2, Download } from 'lucide-react';
import { parseOrgToHtml } from './lib/orgParser';
import { parseMarkdownToHtml } from './lib/mdParser';

export default function App() {
  const [orgText, setOrgText] = useState<string>('');
  const [htmlOutput, setHtmlOutput] = useState<string>('');
  const [isParsing, setIsParsing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parserMode, setParserMode] = useState<'org' | 'md'>('org');
  const [outputPlatform, setOutputPlatform] = useState<'wechat' | 'x' | 'word'>('wechat');
  
  // Settings
  const [themeColor, setThemeColor] = useState('#1a1a1a');
  const [fontSize, setFontSize] = useState('16px');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsParsing(true);
    const timer = setTimeout(() => {
      if (parserMode === 'md') {
        setHtmlOutput(parseMarkdownToHtml(orgText, { themeColor, fontSize, outputPlatform }));
      } else {
        setHtmlOutput(parseOrgToHtml(orgText, { themeColor, fontSize, outputPlatform }));
      }
      setIsParsing(false);
    }, 300); // Small debounce
    return () => clearTimeout(timer);
  }, [orgText, themeColor, fontSize, parserMode, outputPlatform]);

  const handleFileUpload = (file: File) => {
    if (file.name.endsWith('.md')) {
      setParserMode('md');
    } else if (file.name.endsWith('.org')) {
      setParserMode('org');
    } else if (!file.name.endsWith('.txt')) {
      alert('仅支持 .org, .md 或 .txt 格式文件，请重新选择');
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      alert('文件大小不能超过 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      setOrgText(e.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  }, []);

  const copyToClipboard = async () => {
    if (!previewRef.current) return;
    
    // Select the content
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(previewRef.current);
    selection?.removeAllRanges();
    selection?.addRange(range);

    try {
      // Create HTML blob and plain text blob
      let htmlContent = previewRef.current.innerHTML;
      
      if (outputPlatform === 'wechat' || outputPlatform === 'word') {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlContent;
        
        const cleanNode = (node: Node, inPre: boolean) => {
           const isPre = inPre || node.nodeName.toLowerCase() === 'pre' || node.nodeName.toLowerCase() === 'code';
           // Iterate backwards so we can remove nodes without messing up indices
           for (let i = node.childNodes.length - 1; i >= 0; i--) {
              const child = node.childNodes[i];
              if (child.nodeType === Node.TEXT_NODE) {
                 if (!isPre && child.nodeValue) {
                    // If the text node only contains whitespace AND includes a newline/tab (formatting whitespace), remove it
                    if (/^[\s]*[\n\r\t]+[\s]*$/.test(child.nodeValue)) {
                       node.removeChild(child);
                    } else {
                       // Replace inline newlines with empty string to be perfectly safe
                       child.nodeValue = child.nodeValue.replace(/[\n\r\t]+/g, '');
                    }
                 }
              } else if (child.nodeType === Node.ELEMENT_NODE) {
                 cleanNode(child, isPre);
              }
           }
        };
        cleanNode(tempDiv, false);
        htmlContent = tempDiv.innerHTML;
      }
      
      if (outputPlatform === 'word') {
         htmlContent = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"></head><body>${htmlContent}</body></html>`;
      }

      const textContent = previewRef.current.innerText;

      const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
      const textBlob = new Blob([textContent], { type: 'text/plain' });

      const data = [new ClipboardItem({
        'text/html': htmlBlob,
        'text/plain': textBlob
      })];

      await navigator.clipboard.write(data);
      
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
      // Fallback
      document.execCommand('copy');
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } finally {
      selection?.removeAllRanges();
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f4] text-[#0a0a0a] font-sans flex flex-col">
      {/* Header */}
      <header className="px-6 py-4 border-b border-black/10 bg-white flex items-center justify-between z-10 sticky top-0">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-black text-white flex items-center justify-center font-bold text-lg rounded-sm tracking-tighter">O</div>
          <h1 className="font-semibold text-lg tracking-tight">Org2WeChat</h1>
          <span className="text-xs font-mono uppercase bg-black/5 px-2 py-0.5 rounded text-black/50 ml-2">V1.0</span>
        </div>
        
        <div className="flex items-center space-x-6">
          <div className="flex bg-black/5 p-1 rounded-full items-center mr-2">
            <button
               onClick={() => setOutputPlatform('wechat')}
               className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider transition-all duration-200 ${outputPlatform === 'wechat' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
            >
               WeChat
            </button>
            <button
               onClick={() => setOutputPlatform('x')}
               className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider transition-all duration-200 ${outputPlatform === 'x' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
            >
               X Articles
            </button>
            <button
               onClick={() => setOutputPlatform('word')}
               className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider transition-all duration-200 ${outputPlatform === 'word' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
            >
               Word (DOCX)
            </button>
          </div>
          <div className={`flex items-center space-x-3 transition-opacity ${outputPlatform === 'x' ? 'opacity-30 pointer-events-none' : ''}`}>
            <label className="text-xs uppercase tracking-widest text-black/50 font-semibold">主色调</label>
            <input 
              type="color" 
              value={themeColor} 
              onChange={(e) => {
                if (outputPlatform === 'wechat' || outputPlatform === 'word') setThemeColor(e.target.value);
              }}
              className="w-6 h-6 border-0 p-0 rounded cursor-pointer"
              disabled={outputPlatform === 'x'}
            />
          </div>
          <div className={`flex items-center space-x-3 transition-opacity ${outputPlatform === 'x' ? 'opacity-30 pointer-events-none' : ''}`}>
            <label className="text-xs uppercase tracking-widest text-black/50 font-semibold">字号</label>
            <select 
              value={fontSize} 
              onChange={(e) => {
                if (outputPlatform === 'wechat' || outputPlatform === 'word') setFontSize(e.target.value);
              }}
              className="text-sm border-b border-black/20 pb-1 bg-transparent pr-4 cursor-pointer focus:outline-none"
              disabled={outputPlatform === 'x'}
            >
              <option value="14px">14px</option>
              <option value="15px">15px</option>
              <option value="16px">16px</option>
              <option value="17px">17px</option>
            </select>
          </div>
          {outputPlatform === 'word' && (
            <button 
              onClick={() => {
                if (!previewRef.current) return;
                const htmlContent = previewRef.current.innerHTML;
                const fullHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"></head><body>${htmlContent}</body></html>`;
                const blob = new Blob(['\uFEFF' + fullHtml], { type: 'application/msword' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'Document.doc';
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={!orgText}
              className={`flex items-center space-x-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 ${
                orgText 
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-[0_4px_12px_rgba(37,99,235,0.2)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.3)] hover:-translate-y-0.5'
                  : 'bg-black/5 text-black/30 cursor-not-allowed'
              }`}
            >
              <span>导出 Word</span>
            </button>
          )}
          <button 
            onClick={copyToClipboard}
            disabled={!orgText}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 ${
              isCopied 
                ? 'bg-green-600 text-white' 
                : orgText 
                  ? 'bg-black text-white hover:bg-black/80 shadow-[0_4px_12px_rgba(0,0,0,0.1)] hover:shadow-[0_6px_16px_rgba(0,0,0,0.15)] hover:-translate-y-0.5'
                  : 'bg-black/5 text-black/30 cursor-not-allowed'
            }`}
          >
            {isCopied ? <Check size={16} /> : <Copy size={16} />}
            <span>{isCopied ? '复制成功' : '一键复制'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col lg:flex-row relative">
        {/* Left Pane - Editor / Upload */}
        <section className="flex-1 border-r border-black/10 bg-white flex flex-col h-full overflow-hidden">
          {!orgText ? (
            <div 
              className={`flex-1 flex flex-col items-center justify-center p-8 transition-colors duration-200 ${
                isDragging ? 'bg-black/5 border-2 border-dashed border-black/30 m-4 rounded-xl' : ''
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
               <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])} 
                  accept=".org,.txt,.md" 
                  className="hidden" 
                />
               <div className="w-20 h-20 rounded-full bg-black/5 flex items-center justify-center mb-6">
                 <UploadCloud size={32} className="text-black/40" />
               </div>
               <h2 className="text-xl font-semibold mb-2">拖拽文件或点击上传</h2>
               <p className="text-black/50 text-sm mb-8 text-center max-w-sm">
                 支持 .org, .md 与 .txt 格式文件，体积最大 5MB。我们将为你提供自动化的排版转化。
               </p>
               <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-6 py-3 rounded-full border border-black/10 hover:bg-black/5 transition font-medium text-sm flex items-center space-x-2"
                >
                  <FileText size={16} />
                  <span>选择文件</span>
               </button>
               
               <div className="mt-12 w-full max-w-md">
                 <div className="flex items-center mb-4">
                   <div className="h-px bg-black/10 flex-1"></div>
                   <span className="px-4 text-xs tracking-widest uppercase font-semibold text-black/30">或者直接粘贴</span>
                   <div className="h-px bg-black/10 flex-1"></div>
                 </div>
                 
                 <div className="flex bg-black/5 rounded-lg p-1 mb-4 w-48 mx-auto">
                   <button 
                     onClick={() => setParserMode('org')}
                     className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${parserMode === 'org' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
                   >
                     Org-mode
                   </button>
                   <button 
                     onClick={() => setParserMode('md')}
                     className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${parserMode === 'md' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
                   >
                     Markdown
                   </button>
                 </div>
                 
                 <textarea
                   className="w-full h-32 p-4 rounded-xl border border-black/10 bg-black/[0.02] focus:bg-white focus:outline-none focus:ring-1 focus:ring-black/20 resize-none text-sm font-mono"
                   placeholder={`在这里粘贴 ${parserMode === 'md' ? 'Markdown' : 'Org-mode'} 文本...`}
                   value={orgText}
                   onChange={(e) => setOrgText(e.target.value)}
                 />
               </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col h-full">
              <div className="px-4 py-2 border-b border-black/5 flex justify-between items-center bg-black/[0.01]">
                 <div className="flex items-center space-x-4">
                   <span className="text-xs font-mono uppercase text-black/40 tracking-wider">Editor</span>
                   <div className="flex bg-black/5 rounded p-0.5">
                     <button 
                       onClick={() => setParserMode('org')}
                       className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-wider rounded-sm transition-colors ${parserMode === 'org' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
                     >
                       Org
                     </button>
                     <button 
                       onClick={() => setParserMode('md')}
                       className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-wider rounded-sm transition-colors ${parserMode === 'md' ? 'bg-white shadow-sm text-black' : 'text-black/50 hover:text-black'}`}
                     >
                       MD
                     </button>
                   </div>
                 </div>
                 <button 
                    onClick={() => setOrgText('')} 
                    className="text-xs text-black/40 hover:text-red-500 font-medium"
                  >
                    清空重置
                 </button>
              </div>
              <textarea
                className="flex-1 w-full p-6 focus:outline-none resize-none font-mono text-sm leading-relaxed text-black/80 bg-white"
                value={orgText}
                onChange={(e) => setOrgText(e.target.value)}
                spellCheck={false}
              />
            </div>
          )}
        </section>

        {/* Right Pane - Preview */}
        <section className="flex-1 bg-[#f0f0f0] flex flex-col items-center overflow-y-auto relative py-12">
          {isParsing && orgText.length > 50000 && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center">
               <div className="w-12 h-12 rounded-full border-2 border-black/10 border-t-black animate-spin mb-4"></div>
               <span className="text-sm font-medium tracking-wide">深度解析中...</span>
            </div>
          )}
          
          {/* Mobile Simulator Frame */}
          <div className="w-full max-w-[480px] bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border-[12px] border-white relative min-h-[800px]">
             {/* Notch / Status Bar */}
             <div className="h-10 w-full bg-white flex justify-center items-end pb-1 absolute top-0 z-10 rounded-t-3xl">
               <div className="w-1/3 h-6 bg-black rounded-b-xl flex justify-center items-center">
                 <div className="w-12 h-1.5 bg-white/20 rounded-full"></div>
                 <div className="w-1.5 h-1.5 bg-white/20 rounded-full ml-2"></div>
               </div>
             </div>
             
             {/* Fake WeChat Header */}
             <div className="h-16 pt-6 border-b border-black/5 flex items-center px-4 sticky top-0 bg-white/95 backdrop-blur z-0">
               <div className="w-6 h-6 rounded-full bg-black/5 animate-pulse"></div>
               <div className="ml-3 h-4 bg-black/5 rounded w-24 animate-pulse"></div>
               <div className="ml-auto w-6 h-6 rounded-full bg-black/5 animate-pulse"></div>
             </div>

             {/* Content Area */}
             <div className="flex-1 h-[calc(100%-4rem)] overflow-y-auto bg-white flex flex-col relative mask-image-bottom-fade">
                {/* Fake WeChat Article Header & Meta */}
                {htmlOutput && outputPlatform === 'wechat' && (
                   <div className="px-5 pt-6 pb-4 bg-white select-none">
                     <h1 className="text-[22px] font-bold leading-tight text-black mb-3">这里是文章主标题预览</h1>
                     <div className="flex items-center text-[15px] text-black/40 space-x-2">
                       <span className="text-[#576b95]">作者名</span>
                       <span>今天</span>
                     </div>
                   </div>
                )}
                {htmlOutput && outputPlatform === 'x' && (
                   <div className="px-5 pt-8 pb-4 bg-white select-none border-b border-black/5 mb-4">
                     <div className="w-12 h-12 rounded-full bg-black/5 mb-3"></div>
                     <h1 className="text-2xl font-bold leading-tight text-black mb-1">X Articles Preview</h1>
                     <div className="flex items-center text-sm text-black/40">
                       <span>@AuthorName · Just now</span>
                     </div>
                   </div>
                )}
                {htmlOutput && outputPlatform === 'word' && (
                   <div className="px-5 pt-8 pb-4 bg-white select-none border-b border-black/5 mb-4 max-w-[210mm] mx-auto w-full">
                     <div className="flex items-center text-sm text-black/40 justify-center">
                       <span className="bg-black/5 px-3 py-1 rounded">Word A4 文档预览模式</span>
                     </div>
                   </div>
                )}
                
                <div className="px-5 pb-24 bg-white flex-1 relative flex justify-center">
                  {htmlOutput ? (
                    <div 
                      ref={previewRef}
                      className={`break-words ${outputPlatform === 'wechat' ? 'wechat-richtext-container w-full' : outputPlatform === 'word' ? 'max-w-[210mm] w-full bg-white shadow-xl min-h-[297mm] px-12 py-16' : 'x-articles-container max-w-none text-black w-full'}`}
                      dangerouslySetInnerHTML={{ __html: htmlOutput }}
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center opacity-30 mt-[-100px]">
                      <FileText size={48} className="mb-4 text-black/40" />
                      <p className="text-sm text-center">实时预览区域<br/>{outputPlatform === 'wechat' ? '自动应用微信公众号样式' : outputPlatform === 'word' ? 'Word 文档专业排版' : '纯净语义化排版，适合 X 长文'}</p>
                    </div>
                  )}
                </div>
             </div>
          </div>
          
        </section>
      </main>
    </div>
  );
}
