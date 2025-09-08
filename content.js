// SnapShot 内容脚本
console.log("SnapShot content script 开始加载");

// 全局变量
let isSelectingElement = false;
let currentHighlight = null;
let elementSelectionCleanup = null;
let autoCapture = {
  enabled: false,
  timer: null,
  element: null,
  lastPosition: { x: 0, y: 0 },
  countdown: 0
};

// 注入HTML2Canvas库
function injectHTML2Canvas() {
  return new Promise((resolve, reject) => {
    console.log("开始注入HTML2Canvas库");
    
    if (window.html2canvas) {
      console.log("HTML2Canvas库已存在");
      resolve();
      return;
    }
    
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('lib/html2canvas.min.js');
    
    script.onload = function() {
      console.log("HTML2Canvas脚本加载完成");
      // 等待一下确保库完全初始化
      setTimeout(() => {
        if (window.html2canvas && typeof window.html2canvas === 'function') {
          console.log("HTML2Canvas库加载成功");
          resolve();
        } else {
          console.warn("HTML2Canvas库加载成功但全局变量不可用，使用备用方案");
          // 即使html2canvas不可用，我们仍然可以继续，因为新的实现会通过background script获取截图
          resolve();
        }
      }, 200);
    };
    
    script.onerror = function(error) {
      console.error("HTML2Canvas库加载失败:", error);
      console.log("使用备用方案继续");
      // 即使脚本加载失败，我们仍然可以继续，因为有备用的截图方案
      resolve();
    };
    
    document.head.appendChild(script);
    
    // 超时处理 - 即使超时也继续执行
    setTimeout(() => {
      console.log("HTML2Canvas库加载超时，使用备用方案");
      resolve();
    }, 3000);
  });
}

// 创建高亮覆盖层
function createHighlight(element) {
  const overlay = document.createElement('div');
  overlay.id = 'snapdom-highlight-overlay';
  overlay.style.cssText = `
    position: absolute;
    border: 2px solid #4285f4;
    background-color: rgba(66, 133, 244, 0.1);
    pointer-events: none;
    z-index: 2147483647;
    box-shadow: 0 0 0 2000px rgba(0, 0, 0, 0.3);
    transition: all 0.2s ease-in-out;
  `;
  
  document.body.appendChild(overlay);
  
  const updatePosition = () => {
    const rect = element.getBoundingClientRect();
    overlay.style.left = (rect.left + window.scrollX) + 'px';
    overlay.style.top = (rect.top + window.scrollY) + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
  };
  
  updatePosition();
  
  return {
    element: element,
    overlay: overlay,
    update: updatePosition,
    remove: () => {
      if (overlay && overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    }
  };
}

// 创建自定义光标
function createCustomCursor() {
  const cursor = document.createElement('div');
  cursor.id = 'snapdom-custom-cursor';
  cursor.style.cssText = `
    position: fixed;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid #4285f4;
    background-color: rgba(66, 133, 244, 0.2);
    transform: translate(-50%, -50%);
    pointer-events: none;
    z-index: 2147483647;
    box-shadow: 0 0 0 1px white;
  `;
  
  // 添加十字线
  const horizontalLine = document.createElement('div');
  horizontalLine.style.cssText = `
    position: absolute;
    width: 20px;
    height: 2px;
    background-color: #4285f4;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  `;
  
  const verticalLine = document.createElement('div');
  verticalLine.style.cssText = `
    position: absolute;
    width: 2px;
    height: 20px;
    background-color: #4285f4;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  `;
  
  cursor.appendChild(horizontalLine);
  cursor.appendChild(verticalLine);
  document.body.appendChild(cursor);
  
  return cursor;
}

// 创建提示覆盖层
function createInstructionOverlay() {
  const overlay = document.createElement('div');
  overlay.id = 'snapdom-instruction-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    background-color: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    z-index: 2147483646;
    font-size: 14px;
    font-family: Arial, sans-serif;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
  `;
  overlay.textContent = '点击选择要截图的元素 (ESC键取消)';
  document.body.appendChild(overlay);
  
  return overlay;
}

// 更新光标位置
function updateCursorPosition(e) {
  const cursor = document.getElementById('snapdom-custom-cursor');
  if (cursor) {
    cursor.style.left = e.clientX + 'px';
    cursor.style.top = e.clientY + 'px';
  }
}

// 开始元素选择
function startElementSelection(options = {}) {
  console.log("开始元素选择模式");
  
  if (isSelectingElement) {
    console.log("已经在元素选择模式中");
    return;
  }
  
  isSelectingElement = true;
  
  // 保存原始光标样式
  const originalCursor = document.body.style.cursor;
  document.body.style.cursor = 'crosshair';
  
  // 创建UI元素
  const customCursor = createCustomCursor();
  const instructionOverlay = createInstructionOverlay();
  
  // 事件处理函数
  const handleMouseMove = function(e) {
    updateCursorPosition(e);
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element && element !== (currentHighlight ? currentHighlight.element : null)) {
      // 移除旧高亮
      if (currentHighlight) {
        currentHighlight.remove();
      }
      
      // 创建新高亮
      currentHighlight = createHighlight(element);
    }
  };
  
  const handleClick = function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element) {
      console.log("选中元素:", element);
      captureElement(element, options);
    }
    
    return false;
  };
  
  const handleKeyDown = function(e) {
    if (e.key === 'Escape') {
      stopElementSelection();
      
      // 通知popup选择已取消
      try {
        chrome.runtime.sendMessage({
          action: 'elementSelectionCancelled'
        });
      } catch (error) {
        console.error("发送取消消息失败:", error);
      }
    }
  };
  
  // 注册事件监听器
  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown);
  
  // 清理函数
  function stopElementSelection() {
    console.log("停止元素选择模式");
    
    isSelectingElement = false;
    
    // 移除事件监听器
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown);
    
    // 恢复光标
    document.body.style.cursor = originalCursor;
    
    // 移除UI元素
    if (customCursor && customCursor.parentNode) {
      customCursor.parentNode.removeChild(customCursor);
    }
    
    if (instructionOverlay && instructionOverlay.parentNode) {
      instructionOverlay.parentNode.removeChild(instructionOverlay);
    }
    
    // 移除高亮
    if (currentHighlight) {
      currentHighlight.remove();
      currentHighlight = null;
    }
  }
  
  // 保存清理函数
  elementSelectionCleanup = stopElementSelection;
  
  return stopElementSelection;
}

// 开始图片下载选择模式
function startImageDownloadSelection() {
  console.log("开始图片下载选择模式");
  
  let isSelectingImage = true;
  let currentHighlight = null;
  let elementSelectionCleanup = null;
  
  // 保存原始光标
  const originalCursor = document.body.style.cursor;
  
  // 创建自定义光标
  const customCursor = document.createElement('div');
  customCursor.style.cssText = `
    position: fixed;
    width: 32px;
    height: 32px;
    background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7M9 15l3-3 3 3M12 12v9"/></svg>');
    background-size: contain;
    background-repeat: no-repeat;
    pointer-events: none;
    z-index: 10000;
    transform: translate(-50%, -50%);
  `;
  document.body.appendChild(customCursor);
  
  // 更新光标位置
  function updateCursorPosition(e) {
    customCursor.style.left = e.clientX + 'px';
    customCursor.style.top = e.clientY + 'px';
  }
  
  // 创建高亮框
  function createHighlight(element) {
    const rect = element.getBoundingClientRect();
    const highlight = document.createElement('div');
    highlight.style.cssText = `
      position: fixed;
      left: ${rect.left}px;
      top: ${rect.top}px;
      width: ${rect.width}px;
      height: ${rect.height}px;
      border: 2px solid #007bff;
      background-color: rgba(0, 123, 255, 0.1);
      pointer-events: none;
      z-index: 9999;
      box-sizing: border-box;
    `;
    document.body.appendChild(highlight);
    return { element: element, remove: () => highlight.parentNode?.removeChild(highlight) };
  }
  
  // 鼠标移动处理
  const handleMouseMove = function(e) {
    updateCursorPosition(e);
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element && element !== (currentHighlight ? currentHighlight.element : null)) {
      // 移除旧高亮
      if (currentHighlight) {
        currentHighlight.remove();
      }
      
      // 创建新高亮
      currentHighlight = createHighlight(element);
    }
  };
  
  // 点击处理
  const handleClick = function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    if (element) {
      console.log("用户选择了元素:", element);
      
      // 查找元素下的所有图片
      const images = element.querySelectorAll('img');
      console.log(`找到 ${images.length} 张图片`);
      
      if (images.length > 0) {
        // 批量下载图片
        downloadAllImages(images);
      } else {
        console.log("所选元素下没有找到图片");
        alert("所选元素下没有找到图片");
      }
      
      // 停止选择模式
      stopImageDownloadSelection();
    }
  };
  
  // 键盘处理
  const handleKeyDown = function(e) {
    if (e.key === 'Escape') {
      stopImageDownloadSelection();
    }
  };
  
  // 停止选择模式
  function stopImageDownloadSelection() {
    console.log("停止图片下载选择模式");
    
    isSelectingImage = false;
    
    // 移除事件监听器
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown);
    
    // 恢复光标
    document.body.style.cursor = originalCursor;
    
    // 移除UI元素
    if (customCursor && customCursor.parentNode) {
      customCursor.parentNode.removeChild(customCursor);
    }
    
    if (currentHighlight) {
      currentHighlight.remove();
      currentHighlight = null;
    }
    
    // 清理函数引用
    elementSelectionCleanup = null;
  }
  
  // 设置选择模式光标
  document.body.style.cursor = 'none';
  
  // 添加事件监听器
  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown);
  
  // 保存清理函数
  elementSelectionCleanup = stopImageDownloadSelection;
  
  return stopImageDownloadSelection;
}

// 批量下载图片
async function downloadAllImages(images) {
  console.log(`开始批量下载 ${images.length} 张图片`);

  // 收集要下载的项目，交给 background.js 处理（避免 a[download] 跨域失败）
  const items = [];
  for (let i = 0; i < images.length; i++) {
    const img = images[i];

    // 尽量取实际使用的资源
    const raw = (img.currentSrc || img.src || '').trim();
    let src = '';
    try { src = new URL(raw, document.baseURI).href; } catch (e) { console.warn('无法解析 URL，跳过:', raw); continue; }
    if (!src) {
      console.log('跳过空 src 的图片');
      continue;
    }

    if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
      const fileName = generateImageFileName ? generateImageFileName(img, i) : (`image-${i + 1}.png`);
      items.push({ url: src, filename: fileName });
    } else if (src.startsWith('blob:')) {
      // blob: URL 无法在 background 直接下载（页面作用域），先跳过
      console.warn('跳过 blob: 图片，无法直接下载:', src);
      // 可在后续版本加入在页面上下文 fetch->dataURL 的兜底
    } else {
      console.warn('未知协议，跳过:', src);
    }
  }

  if (items.length === 0) {
    alert('没有可下载的图片');
    return;
  }

  // 发送到 background 进行下载
  try {
    const res = await new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'downloadImageBatch', items }, (resp) => resolve(resp));
    });
    if (res && res.success) {
      alert(`已开始下载 ${res.successCount}/${res.total} 张图片`);
    } else {
      alert('批量下载启动失败：' + (res?.error || '未知错误'));
    }
  } catch (e) {
    console.error('发送批量下载消息失败:', e);
    alert('批量下载消息发送失败');
  }
}

// 生成图片文件名
function generateImageFileName(img, index) {
  const url = new URL(img.src, window.location.href);
  const pathParts = url.pathname.split('/');
  const originalName = pathParts[pathParts.length - 1] || 'image';
  
  // 移除查询参数和文件扩展名
  let fileName = originalName.split('?')[0];
  const extMatch = fileName.match(/\.(jpg|jpeg|png|gif|webp|svg)$/i);
  const extension = extMatch ? extMatch[1].toLowerCase() : 'png';
  
  // 如果没有扩展名或者扩展名不标准，使用png
  fileName = fileName.replace(/\.[^/.]+$/, '') || 'image';
  
  // 清理文件名（移除特殊字符）
  fileName = fileName.replace(/[^a-zA-Z0-9_-]/g, '_');
  
  // 添加索引和时间戳确保唯一性
  const timestamp = new Date().getTime();
  return `${fileName}_${index + 1}_${timestamp}.${extension}`;
}

// 专门用于捕获图片元素的函数
function captureImageElementDirectly(imgElement) {
  return new Promise((resolve, reject) => {
    console.log("开始直接捕获图片元素");
    
    try {
      // 获取图片的实际尺寸和位置
      const rect = imgElement.getBoundingClientRect();
      
      console.log("图片元素信息:", {
        src: imgElement.src,
        complete: imgElement.complete,
        naturalWidth: imgElement.naturalWidth,
        naturalHeight: imgElement.naturalHeight,
        displayWidth: rect.width,
        displayHeight: rect.height
      });
      
      // 检查是否为跨域图片
      const isDataUrl = imgElement.src.startsWith('data:');
      const isSameOrigin = imgElement.src.startsWith(window.location.origin) || imgElement.src.startsWith('/');
      const isCrossOrigin = !isDataUrl && !isSameOrigin;
      
      console.log("图片来源分析:", { isDataUrl, isSameOrigin, isCrossOrigin });
      
      const fallbackToScreenshot = () => {
        console.log("使用截图备用方案捕获图片");
        // 通过截图方式获取图片
        chrome.runtime.sendMessage({
          action: 'captureElementImage',
          rect: {
            left: Math.floor(rect.left),
            top: Math.floor(rect.top),
            width: Math.ceil(rect.width),
            height: Math.ceil(rect.height)
          },
          options: { 
            highQuality: true,
            isImageElement: true
          }
        }, (response) => {
          if (chrome.runtime.lastError) {
            console.error("截图备用方案失败:", chrome.runtime.lastError);
            reject(new Error(chrome.runtime.lastError.message));
          } else if (response && response.success) {
            console.log("截图备用方案成功");
            
            const img = new Image();
            img.onload = function() {
              try {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                canvas.width = Math.ceil(rect.width);
                canvas.height = Math.ceil(rect.height);
                
                // 不设置背景色，保持图片原始颜色
                // 设置高质量渲染以保持颜色准确性
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                
                // 绘制截图，保持原始颜色（注意 DPR 换算）
                const dpr = window.devicePixelRatio || 1;
                const sx = Math.floor(rect.left * dpr);
                const sy = Math.floor(rect.top * dpr);
                const sw = Math.ceil(rect.width * dpr);
                const sh = Math.ceil(rect.height * dpr);
                ctx.drawImage(
                  img,
                  sx, sy, sw, sh,
                  0, 0, canvas.width, canvas.height
                );
                
                resolve(canvas);
                
              } catch (error) {
                console.error("处理截图失败:", error);
                reject(error);
              }
            };
            
            img.onerror = function() {
              reject(new Error('无法加载截图'));
            };
            
            img.src = response.dataUrl;
          } else {
            console.error("截图备用方案失败:", response ? response.error : '未知错误');
            reject(new Error(response ? response.error : '截图备用方案失败'));
          }
        });
      };
      
      // 如果是跨域图片且可能被污染，直接使用截图方案
      if (isCrossOrigin && !imgElement.crossOrigin) {
        console.log("检测到跨域图片，使用截图方案");
        fallbackToScreenshot();
        return;
      }
      
      // 确保图片已加载
      const ensureImageLoaded = () => {
        if (imgElement.complete && imgElement.naturalWidth > 0) {
          processImage();
        } else {
          console.log("等待图片加载完成...");
          imgElement.onload = processImage;
          imgElement.onerror = () => {
            console.error("图片加载失败，使用截图方案");
            fallbackToScreenshot();
          };
          
          // 3秒超时
          setTimeout(() => {
            console.log("图片加载超时，使用截图方案");
            fallbackToScreenshot();
          }, 3000);
        }
      };
      
      const processImage = () => {
        try {
          console.log("开始处理图片");
          
          // 创建canvas
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          // 设置canvas尺寸为图片的显示尺寸
          canvas.width = Math.ceil(rect.width);
          canvas.height = Math.ceil(rect.height);
          
          console.log("Canvas尺寸:", canvas.width, "x", canvas.height);
          
          // 不设置背景色，保持图片原始颜色
          // 设置高质量渲染
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          
          // 设置颜色空间和渲染选项以保持颜色准确性
          if (ctx.getContextAttributes) {
            const attrs = ctx.getContextAttributes();
            console.log("Canvas context attributes:", attrs);
          }
          
          try {
            // 尝试绘制图片到canvas，保持原始颜色
            ctx.drawImage(
              imgElement,
              0, 0, canvas.width, canvas.height
            );
            
            // 测试canvas是否被污染
            try {
              canvas.toDataURL();
              console.log("图片绘制完成，canvas未被污染");
              resolve(canvas);
            } catch (securityError) {
              console.error("Canvas被污染，使用截图方案:", securityError);
              fallbackToScreenshot();
            }
            
          } catch (drawError) {
            console.error("绘制图片到canvas失败，使用截图方案:", drawError);
            fallbackToScreenshot();
          }
          
        } catch (error) {
          console.error("处理图片时出错:", error);
          fallbackToScreenshot();
        }
      };
      ensureImageLoaded();
      
    } catch (error) {
      console.error("捕获图片元素失败:", error);
      reject(error);
    }
  });
}

// 捕获元素
function captureElement(element, options = {}) {
  console.log("开始捕获元素:", element);
  
  // 显示加载指示器
  const loadingOverlay = document.createElement('div');
  loadingOverlay.id = 'snapdom-loading-overlay';
  loadingOverlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 2147483647;
  `;
  
  const spinner = document.createElement('div');
  spinner.style.cssText = `
    width: 40px;
    height: 40px;
    border: 4px solid #f3f3f3;
    border-top: 4px solid #4285f4;
    border-radius: 50%;
    animation: snapdom-spin 1s linear infinite;
  `;
  
  // 添加动画样式
  const style = document.createElement('style');
  style.textContent = '@keyframes snapdom-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }';
  document.head.appendChild(style);
  
  loadingOverlay.appendChild(spinner);
  document.body.appendChild(loadingOverlay);
  // 临时隐藏页面内所有 position: fixed 元素，避免遮挡
  let __hiddenFixedForElementShot = [];
  try {
    const all = document.body ? document.body.getElementsByTagName('*') : [];
    for (let i = 0; i < all.length; i++) {
      const node = all[i];
      if (!node || (node.id && (node.id.startsWith('snapdom-') || node.id === 'snapshot-sidebar' || node.id === 'snapShotSidebar'))) continue;
      const cs = window.getComputedStyle(node);
      if (cs && cs.position === 'fixed' && cs.visibility !== 'hidden' && cs.display !== 'none') {
        if (node.dataset.__snapPrevVis === undefined) node.dataset.__snapPrevVis = node.style.visibility || '';
        if (node.dataset.__snapPrevDisp === undefined) node.dataset.__snapPrevDisp = node.style.display || '';
        node.style.visibility = 'hidden';
        node.style.display = 'none';
        __hiddenFixedForElementShot.push(node);
      }
    }
  } catch (e) { console.warn('隐藏 fixed 元素失败:', e); }
  
  // 停止元素选择模式
  if (elementSelectionCleanup) {
    elementSelectionCleanup();
    elementSelectionCleanup = null;
  }
  
  // 确保html2canvas已加载
  const capturePromise = window.html2canvas ? 
    Promise.resolve() : 
    injectHTML2Canvas();
  
  capturePromise
    .then(() => {
      console.log("HTML2Canvas已准备就绪，开始截图");
      
      // 确保元素可见
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        throw new Error("元素尺寸为0，无法截图");
      }
      
      // 检查是否为img元素，需要特殊处理
      const isImageElement = element.tagName.toLowerCase() === 'img';
      console.log("是否为图片元素:", isImageElement);
      
      // 如果是图片元素，使用专门的图片截图方案
      if (isImageElement) {
        console.log("检测到图片元素，使用专门的图片截图方案");
        return captureImageElementDirectly(element);
      }
      
      // 优先使用 snapdom 直接渲染元素，保证元素不在视口也能完整捕获
      const snap = window.snapdom || window.SnapDOM;
      if (snap && typeof snap.toPng === 'function') {
        const opts = {
          backgroundColor: 'transparent',
          scale: 1,
          // 通过代理处理跨域资源（可由调用方覆盖）
          useProxy: (options && options.useProxy) || (window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/'),
          embedFonts: true
        };
        const runSnap = async () => {
          try {
            return await snap.toPng(element, opts);
          } catch (e) {
            const msg = (e && (e.message || e.toString())) || '';
            if (!opts.useProxy && /fetch/i.test(msg)) {
              opts.useProxy = window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/';
              return await snap.toPng(element, opts);
            }
            throw e;
          }
        };
        return (async () => {
          const dataUrl = await runSnap();
          // 转成 canvas 以复用下游处理（亮度优化/下载/历史）
          return await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = function () {
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, 0, 0);
              resolve(canvas);
            };
            img.onerror = function () { reject(new Error('元素PNG加载失败')); };
            img.src = dataUrl;
          });
        })();
      }
      // 检查html2canvas是否真的可用
      if (window.html2canvas && typeof window.html2canvas === 'function') {
        console.log("使用html2canvas进行截图");
        // 使用html2canvas捕获元素
        return window.html2canvas(element, {
          backgroundColor: 'transparent',
          allowTaint: true,
          useCORS: true,
          logging: true,
          scale: 1,
          removeContainer: true,
          foreignObjectRendering: false,
          ignoreElements: function(el) {
            // 忽略高亮覆盖层、扩展元素和绝对定位的覆盖层
            if (el.id && (
              el.id.startsWith('snapdom-') || 
              el.id.startsWith('chrome-extension-') ||
              el.className && el.className.includes('snapdom')
            )) {
              return true;
            }
            
            // 忽略固定定位和绝对定位的覆盖元素
            const style = window.getComputedStyle(el);
            if (style.position === 'fixed' && style.zIndex > 1000000) {
              return true;
            }
            
            return false;
          }
        });
      } else {
        console.log("html2canvas不可用，使用备用方案");
        // 使用备用截图方案
        return useBackupCaptureMethod(element, rect);
      }
    })
    .then(canvas => {
      console.log("元素截图成功");
      
      // 移除加载指示器
      if (loadingOverlay && loadingOverlay.parentNode) {
        loadingOverlay.parentNode.removeChild(loadingOverlay);
      }
      // 恢复在本次元素截图阶段隐藏的 fixed 元素
      try {
        (__hiddenFixedForElementShot || []).forEach(node => {
          if (!node) return;
          if (node.dataset.__snapPrevVis !== undefined) {
            node.style.visibility = node.dataset.__snapPrevVis;
            delete node.dataset.__snapPrevVis;
          } else {
            node.style.visibility = '';
          }
          if (node.dataset.__snapPrevDisp !== undefined) {
            node.style.display = node.dataset.__snapPrevDisp;
            delete node.dataset.__snapPrevDisp;
          } else {
            node.style.display = '';
          }
        });
      } catch (_) {}
      
      // 检查画布是否为空
      const ctx = canvas.getContext('2d');
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const hasData = Array.from(imageData.data).some(val => val !== 0);
      
      if (!hasData) {
        console.warn("画布为空，创建占位符");
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#4285f4';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, canvas.width, canvas.height);
        
        ctx.font = '14px Arial';
        ctx.fillStyle = '#4285f4';
        ctx.fillText('SnapShot 元素截图', 10, 30);
      }
      
      // 自适应提亮：仅在整体偏暗时轻微提升亮度，避免“发灰/发暗”
      try {
        const sampleStep = Math.max(1, Math.floor((canvas.width * canvas.height) / 200000)); // 采样步长，控制性能
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        let sumY = 0, count = 0;
        for (let i = 0; i < data.length; i += 4 * sampleStep) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          // sRGB 明度近似
          sumY += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          count++;
        }
        const avgLuma = count ? (sumY / count) / 255 : 0.6;
        if (avgLuma < 0.52) {
          // 轻微提亮，避免过曝；对所有像素提升约 12%-18%
          const factor = avgLuma < 0.4 ? 1.18 : 1.12;
          for (let i = 0; i < data.length; i += 4) {
            data[i] = Math.min(255, data[i] * factor);
            data[i + 1] = Math.min(255, data[i + 1] * factor);
            data[i + 2] = Math.min(255, data[i + 2] * factor);
          }
          ctx.putImageData(imgData, 0, 0);
        }
      } catch (e) {
        console.warn('亮度自适应处理失败，按原图导出:', e);
      }

      const dataUrl = canvas.toDataURL(`image/${options.format || 'png'}`);
      
      // 显示成功提示
      showNotification('截图成功！正在下载...', 'success');
      
      // 直接下载截图
      downloadScreenshot(dataUrl, options);
      
      // 同时发送消息到popup（用于预览）
      try {
        chrome.runtime.sendMessage({
          action: 'elementCaptured',
          dataUrl: dataUrl
        });
      } catch (error) {
        console.error("发送截图消息失败:", error);
        // 即使发送失败，下载仍然成功
      }
    })
    .catch(error => {
      console.error("元素截图失败:", error);
      
      // 移除加载指示器
      if (loadingOverlay && loadingOverlay.parentNode) {
        loadingOverlay.parentNode.removeChild(loadingOverlay);
      }
      // 恢复在本次元素截图阶段隐藏的 fixed 元素
      try {
        (__hiddenFixedForElementShot || []).forEach(node => {
          if (!node) return;
          if (node.dataset.__snapPrevVis !== undefined) {
            node.style.visibility = node.dataset.__snapPrevVis;
            delete node.dataset.__snapPrevVis;
          } else {
            node.style.visibility = '';
          }
          if (node.dataset.__snapPrevDisp !== undefined) {
            node.style.display = node.dataset.__snapPrevDisp;
            delete node.dataset.__snapPrevDisp;
          } else {
            node.style.display = '';
          }
        });
      } catch (_) {}
      
      // 显示错误提示
      showNotification('截图失败: ' + error.message, 'error');
      
      // 发送错误消息到popup
      try {
        chrome.runtime.sendMessage({
          action: 'elementCaptureFailed',
          error: error.message
        });
      } catch (sendError) {
        console.error("发送错误消息失败:", sendError);
      }
    });
}

// 备用截图方案
function useBackupCaptureMethod(element, rect) {
  return new Promise((resolve, reject) => {
    console.log("使用备用截图方案，元素位置:", rect);
    
    // 确保元素在视口中可见
    element.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
    
    // 等待滚动完成后重新获取位置
    setTimeout(() => {
      const updatedRect = element.getBoundingClientRect();
      console.log("更新后的元素位置:", updatedRect);
      
      // 获取元素的完整边界，包括边框和阴影
      const computedStyle = window.getComputedStyle(element);
      const borderLeft = parseInt(computedStyle.borderLeftWidth) || 0;
      const borderTop = parseInt(computedStyle.borderTopWidth) || 0;
      const borderRight = parseInt(computedStyle.borderRightWidth) || 0;
      const borderBottom = parseInt(computedStyle.borderBottomWidth) || 0;
      
      // 计算包含边框的完整尺寸
      const fullRect = {
        left: Math.max(0, Math.floor(updatedRect.left - borderLeft)),
        top: Math.max(0, Math.floor(updatedRect.top - borderTop)),
        width: Math.ceil(updatedRect.width + borderLeft + borderRight),
        height: Math.ceil(updatedRect.height + borderTop + borderBottom)
      };
      
      console.log("完整元素边界:", fullRect);
      
      // 通过background script获取截图
      chrome.runtime.sendMessage({
        action: 'captureElementImage',
        rect: fullRect,
        options: { highQuality: true }
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.error("备用截图方案失败:", chrome.runtime.lastError);
          reject(new Error(chrome.runtime.lastError.message));
        } else if (response && response.success) {
          console.log("备用截图方案成功");
          
          const img = new Image();
          img.onload = function() {
            try {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d');
              
              // 设置canvas为元素的完整尺寸
              canvas.width = fullRect.width;
              canvas.height = fullRect.height;
              
              // 设置高质量渲染
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              
              // 精确裁剪元素区域（注意 DPR 换算）
              const dpr = window.devicePixelRatio || 1;
              const sx = Math.floor(fullRect.left * dpr);
              const sy = Math.floor(fullRect.top * dpr);
              const sw = Math.ceil(fullRect.width * dpr);
              const sh = Math.ceil(fullRect.height * dpr);
              ctx.drawImage(
                img,
                sx, sy, sw, sh,
                0, 0, canvas.width, canvas.height
              );
              
              // 检查是否有有效内容
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const data = imageData.data;
              let hasContent = false;
              
              // 检查是否有非白色/非透明的像素
              for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const a = data[i + 3];
                
                if (a > 0 && !(r > 250 && g > 250 && b > 250)) {
                  hasContent = true;
                  break;
                }
              }
              
              if (!hasContent) {
                console.warn("截图内容为空，使用元素克隆方案");
                // 如果截图为空，尝试直接克隆元素内容
                return createElementSnapshot(element, fullRect);
              }
              
              resolve(canvas);
              
            } catch (error) {
              console.error("处理截图图像失败:", error);
              // 如果处理失败，尝试元素克隆方案
              createElementSnapshot(element, fullRect).then(resolve).catch(reject);
            }
          };
          
          img.onerror = function() {
            console.error("图像加载失败，使用元素克隆方案");
            createElementSnapshot(element, fullRect).then(resolve).catch(reject);
          };
          
          img.src = response.dataUrl;
        } else {
          console.error("备用截图方案失败:", response ? response.error : '未知错误');
          // 如果截图失败，尝试元素克隆方案
          createElementSnapshot(element, rect).then(resolve).catch(reject);
        }
      });
    }, 100);
  });
}

// 创建元素快照（最后的备用方案）
function createElementSnapshot(element, rect) {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      canvas.width = rect.width || 300;
      canvas.height = rect.height || 200;
      
      // 不设置强制背景色，保持图片原始颜色
      // 如果需要背景色，使用透明或根据图片内容自动判断
      
      // 获取元素的样式
      const computedStyle = window.getComputedStyle(element);
      const backgroundColor = computedStyle.backgroundColor;
      
      // 如果元素有背景色，绘制背景
      if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)' && backgroundColor !== 'transparent') {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      
      // 添加边框
      const borderWidth = parseInt(computedStyle.borderWidth) || 1;
      const borderColor = computedStyle.borderColor || '#cccccc';
      
      if (borderWidth > 0) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = borderWidth;
        ctx.strokeRect(borderWidth/2, borderWidth/2, canvas.width - borderWidth, canvas.height - borderWidth);
      }
      
      // 添加文本内容（如果有）
      const textContent = element.textContent || element.innerText;
      if (textContent && textContent.trim()) {
        ctx.fillStyle = computedStyle.color || '#000000';
        ctx.font = `${computedStyle.fontSize || '14px'} ${computedStyle.fontFamily || 'Arial'}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        
        // 简单的文本换行
        const words = textContent.trim().split(' ');
        let line = '';
        let y = 20;
        const lineHeight = parseInt(computedStyle.fontSize) || 14;
        
        for (let i = 0; i < words.length && y < canvas.height - lineHeight; i++) {
          const testLine = line + words[i] + ' ';
          const metrics = ctx.measureText(testLine);
          
          if (metrics.width > canvas.width - 20 && line !== '') {
            ctx.fillText(line, 10, y);
            line = words[i] + ' ';
            y += lineHeight + 2;
          } else {
            line = testLine;
          }
        }
        
        if (line && y < canvas.height - lineHeight) {
          ctx.fillText(line, 10, y);
        }
      }
      
      // 添加标识
      ctx.fillStyle = '#666666';
      ctx.font = '10px Arial';
      ctx.fillText('SnapShot Element Capture', 5, canvas.height - 5);
      
      resolve(canvas);
      
    } catch (error) {
      console.error("创建元素快照失败:", error);
      
      // 最基本的占位符
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = 300;
      canvas.height = 200;
      
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#4285f4';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
      
      ctx.fillStyle = '#4285f4';
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('元素截图', canvas.width / 2, canvas.height / 2);
      
      resolve(canvas);
    }
  });
}

// 下载截图
function downloadScreenshot(dataUrl, options = {}) {
  try {
    // 生成文件名
    const date = new Date();
    const timestamp = date.toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const format = options.format || 'png';
    const filename = `snapshot-element-${timestamp}.${format}`;
    
    // 创建下载链接
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.style.display = 'none';
    
    // 添加到页面并触发下载
    document.body.appendChild(link);
    link.click();
    
    // 清理
    setTimeout(() => {
      document.body.removeChild(link);
    }, 100);
    
    console.log('截图下载已触发:', filename);
    showNotification('截图已保存到下载文件夹', 'success');
    
  } catch (error) {
    console.error('下载截图失败:', error);
    showNotification('下载失败，请手动保存', 'error');
    
    // 如果直接下载失败，尝试通过background script下载
    try {
      chrome.runtime.sendMessage({
        action: 'downloadScreenshot',
        dataUrl: dataUrl,
        filename: `snapshot-element-${Date.now()}.${options.format || 'png'}`
      });
    } catch (sendError) {
      console.error('通过background下载也失败:', sendError);
    }
  }
}

// 显示通知
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    background-color: ${type === 'success' ? '#4caf50' : type === 'error' ? '#f44336' : '#2196f3'};
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    z-index: 2147483646;
    font-size: 14px;
    font-family: Arial, sans-serif;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3);
    opacity: 0;
    transition: opacity 0.3s ease;
  `;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  // 显示通知
  setTimeout(() => notification.style.opacity = '1', 10);
  
  // 3秒后移除
  setTimeout(() => {
    notification.style.opacity = '0';
    setTimeout(() => {
      if (notification && notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 300);
  }, 3000);
}

// 监听来自popup和background的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Content script收到消息:", message);
  
  try {
    // 处理来自sidebar的消息类型
    if (message.type === "START_ELEMENT_SELECTION") {
      console.log("收到START_ELEMENT_SELECTION消息，启动元素选择模式");
      startElementSelection();
      sendResponse({success: true});
      return true;
    }
    
    if (message.type === "START_IMAGE_DOWNLOAD_SELECTION") {
      console.log("收到START_IMAGE_DOWNLOAD_SELECTION消息，启动图片批量下载选择模式");
      startImageDownloadSelection();
      sendResponse({success: true});
      return true;
    }

    // 截图前隐藏侧边栏与 snapdom 覆盖UI，截图后再恢复
    if (message.action === "hideSidebarForScreenshot") {
      try {
        const toHide = Array.from(document.querySelectorAll('[id^="snapdom-"], [data-snapdom], [data-snapdom-ui], #snapdom-sandbox'));
        const sidebar = document.querySelector('#snapShotSidebar, .snapShotSidebar, #snapshot-sidebar, .snapshot-sidebar');
        if (sidebar) toHide.push(sidebar);
        toHide.forEach(el => {
          if (!el) return;
          el.dataset.__snapPrevVis = el.style.visibility || '';
          el.dataset.__snapPrevDisp = el.style.display || '';
          el.style.visibility = 'hidden';
          el.style.display = 'none';
        });
        // 额外隐藏页面内所有 position: fixed 元素，截图后通过 showSidebarAfterScreenshot 恢复
        try {
          window.__snapHiddenFixedDuringShot = [];
          const all = document.body ? document.body.getElementsByTagName('*') : [];
          for (let i = 0; i < all.length; i++) {
            const node = all[i];
            if (!node || (node.id && (node.id.startsWith('snapdom-') || node.id === 'snapshot-sidebar' || node.id === 'snapShotSidebar'))) continue;
            const cs = window.getComputedStyle(node);
            if (cs && cs.position === 'fixed' && cs.visibility !== 'hidden' && cs.display !== 'none') {
              if (node.dataset.__snapPrevVis === undefined) {
                node.dataset.__snapPrevVis = node.style.visibility || '';
              }
              if (node.dataset.__snapPrevDisp === undefined) {
                node.dataset.__snapPrevDisp = node.style.display || '';
              }
              node.style.visibility = 'hidden';
              node.style.display = 'none';
              window.__snapHiddenFixedDuringShot.push(node);
            }
          }
        } catch (e) {
          console.warn('隐藏 fixed 元素失败:', e);
        }
        sendResponse && sendResponse({ success: true });
      } catch (e) {
        console.warn('隐藏截图遮罩失败:', e);
        sendResponse && sendResponse({ success: false, error: e.message });
      }
      return true;
    }

    if (message.action === "showSidebarAfterScreenshot") {
      try {
        const restoreEl = (el) => {
          if (!el) return;
          if (el.dataset.__snapPrevVis !== undefined) {
            el.style.visibility = el.dataset.__snapPrevVis;
            delete el.dataset.__snapPrevVis;
          } else {
            el.style.visibility = '';
          }
          if (el.dataset.__snapPrevDisp !== undefined) {
            el.style.display = el.dataset.__snapPrevDisp;
            delete el.dataset.__snapPrevDisp;
          } else {
            el.style.display = '';
          }
        };
        Array.from(document.querySelectorAll('[id^="snapdom-"], [data-snapdom], [data-snapdom-ui], #snapdom-sandbox')).forEach(restoreEl);
        const sidebar = document.querySelector('#snapShotSidebar, .snapShotSidebar, #snapshot-sidebar, .snapshot-sidebar');
        if (sidebar) restoreEl(sidebar);
        // 恢复在隐藏阶段处理的所有 position: fixed 元素
        try {
          const list = window.__snapHiddenFixedDuringShot || [];
          for (let i = 0; i < list.length; i++) {
            restoreEl(list[i]);
          }
          delete window.__snapHiddenFixedDuringShot;
        } catch (e) {
          console.warn('恢复 fixed 元素失败:', e);
        }
        sendResponse && sendResponse({ success: true });
      } catch (e) {
        console.warn('恢复截图遮罩失败:', e);
        sendResponse && sendResponse({ success: false, error: e.message });
      }
      return true;
    }
    
    if (message.action === "snapdomVisibleToPng") {
      try {
        const el = document.documentElement || document.body;
        const snap = window.snapdom || window.SnapDOM;
        if (snap && typeof snap.toPng === 'function') {
          const opts = {
            backgroundColor: (message.options && message.options.backgroundColor) || 'transparent',
            fullPage: true,
            scale: 1,
            // 通过代理处理跨域资源（可由调用方覆盖）
            useProxy: (message.options && message.options.useProxy) || (window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/'),
            exclude: (message.options && message.options.exclude) || ['[data-capture="exclude"]', '#snapShotSidebar', '.snapShotSidebar', '#snapshot-sidebar', '.snapshot-sidebar', '[id^="snapdom-"]'],
            filter: (node) => {
              const id = node && node.id ? node.id : '';
              if (id.startsWith('snapdom-') || id === 'snapshot-sidebar' || id === 'snapShotSidebar') return false;
              const attr = node && node.getAttribute ? node.getAttribute('data-capture') : null;
              if (attr === 'exclude') return false;
              try {
                const cs = window.getComputedStyle(node);
                if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) return false;
              } catch (_) {}
              return true;
            }
          };
          // 兜底：临时隐藏 fixed 浮层
          const hiddenFixed = [];
          try {
            const all = document.body.getElementsByTagName('*');
            for (let i = 0; i < all.length; i++) {
              const node = all[i];
              if (node.id && (node.id.startsWith('snapdom-') || node.id === 'snapshot-sidebar' || node.id === 'snapShotSidebar')) continue;
              const cs = window.getComputedStyle(node);
              if (cs && cs.position === 'fixed' && cs.visibility !== 'hidden' && cs.display !== 'none') {
                node.dataset.__snapPrevVis = node.style.visibility || '';
                node.dataset.__snapPrevDisp = node.style.display || '';
                node.style.visibility = 'hidden';
                node.style.display = 'none';
                hiddenFixed.push(node);
              }
            }
          } catch (_) {}
          const restoreHidden = () => {
            try {
              hiddenFixed.forEach(node => {
                if (!node) return;
                if (node.dataset.__snapPrevVis !== undefined) {
                  node.style.visibility = node.dataset.__snapPrevVis;
                  delete node.dataset.__snapPrevVis;
                } else {
                  node.style.visibility = '';
                }
                if (node.dataset.__snapPrevDisp !== undefined) {
                  node.style.display = node.dataset.__snapPrevDisp;
                  delete node.dataset.__snapPrevDisp;
                } else {
                  node.style.display = '';
                }
              });
            } catch (_) {}
          };
          requestAnimationFrame(async () => {
            try {
              // 调用 snapdom，失败且未设置代理时自动补代理重试一次
              const runSnap = async () => {
                try {
                  return await snap.toPng(el, opts);
                } catch (e) {
                  const msg = (e && (e.message || e.toString())) || '';
                  if (!opts.useProxy && /fetch/i.test(msg)) {
                    opts.useProxy = window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/';
                    return await snap.toPng(el, opts);
                  }
                  throw e;
                }
              };
              const png = await runSnap();
              const img = new Image();
              img.onload = function() {
                try {
                  const docW = Math.max(
                    document.body.scrollWidth, document.documentElement.scrollWidth,
                    document.body.offsetWidth, document.documentElement.offsetWidth,
                    document.documentElement.clientWidth
                  );
                  const docH = Math.max(
                    document.body.scrollHeight, document.documentElement.scrollHeight,
                    document.body.offsetHeight, document.documentElement.offsetHeight,
                    document.documentElement.clientHeight
                  );
                  const vw = window.innerWidth;
                  const vh = window.innerHeight;
                  const sx0 = window.scrollX;
                  const sy0 = window.scrollY;
                  const fx = img.width / Math.max(1, docW);
                  const fy = img.height / Math.max(1, docH);
                  const sx = Math.floor(sx0 * fx);
                  const sy = Math.floor(sy0 * fy);
                  const sw = Math.min(Math.ceil(vw * fx), img.width - sx);
                  const sh = Math.min(Math.ceil(vh * fy), img.height - sy);
                  const canvas = document.createElement('canvas');
                  const ctx = canvas.getContext('2d');
                  canvas.width = vw;
                  canvas.height = vh;
                  ctx.imageSmoothingEnabled = true;
                  ctx.imageSmoothingQuality = 'high';
                  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
                  const dataUrl = canvas.toDataURL('image/png');
                  restoreHidden();
                  sendResponse({ success: true, dataUrl });
                } catch (err) {
                  restoreHidden();
                  sendResponse({ success: false, error: err && err.message ? err.message : String(err) });
                }
              };
              img.onerror = function() {
                restoreHidden();
                sendResponse({ success: false, error: 'PNG加载失败' });
              };
              img.src = png;
            } catch (e) {
              restoreHidden();
              sendResponse({ success: false, error: e && e.message ? e.message : String(e) });
            }
          });
        } else {
          sendResponse({ success: false, error: 'snapdom-not-available' });
        }
      } catch (e) {
        sendResponse({ success: false, error: e.message || String(e) });
      }
      return true; // 异步响应
    }
    
    if (message.action === "snapdomFullPageToPng") {
      try {
        // 优先尝试使用新版 snapdom 直接整页导出
        const el = document.documentElement || document.body;
        const snap = window.snapdom || window.SnapDOM;
        if (snap && typeof snap.toPng === 'function') {
          const opts = Object.assign(
            {
              backgroundColor: (message.options && message.options.backgroundColor) || 'transparent',
              useCORS: true,
              allowTaint: true,
              fullPage: true,
              // 重要：snapdom 内部已按 DPR 处理，这里固定为 1，避免双重缩放导致整页图变小/留白
              scale: 1,
              // 通过代理处理跨域资源（可由调用方覆盖）
              useProxy: (message.options && message.options.useProxy) || (window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/'),
              // 利用 snapdom 的筛选能力，默认排除固定/吸顶浮层与扩展自身 UI
              exclude: (message.options && message.options.exclude) || ['[data-capture="exclude"]', '#snapShotSidebar', '.snapShotSidebar', '#snapshot-sidebar', '.snapshot-sidebar', '[id^="snapdom-"]'],
              filter: (el2) => {
                const id = el2 && el2.id ? el2.id : '';
                if (id.startsWith('snapdom-') || id === 'snapshot-sidebar' || id === 'snapShotSidebar') return false;
                const attr = el2 && el2.getAttribute ? el2.getAttribute('data-capture') : null;
                if (attr === 'exclude') return false;
                try {
                  const cs = window.getComputedStyle(el2);
                  if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) return false;
                } catch (_) {}
                return true;
              }
            },
            {}
          );
          // 在截图前临时隐藏页面内的所有浮层（position: fixed），避免出现在整页图中
          const hiddenFixed = [];
          try {
            const all = document.body.getElementsByTagName('*');
            for (let i = 0; i < all.length; i++) {
              const node = all[i];
              // 跳过我们自身的 UI（已在其它分支隐藏）
              if (node.id && (node.id.startsWith('snapdom-') || node.id === 'snapshot-sidebar')) continue;
              const cs = window.getComputedStyle(node);
              if (cs && cs.position === 'fixed' && cs.visibility !== 'hidden' && cs.display !== 'none') {
                node.dataset.__snapPrevVis = node.style.visibility || '';
                node.dataset.__snapPrevDisp = node.style.display || '';
                node.style.visibility = 'hidden';
                node.style.display = 'none';
                hiddenFixed.push(node);
              }
            }
          } catch (e) {
            console.warn('隐藏 fixed 元素时出错:', e);
          }
          // 等一帧，确保遮罩/侧栏已隐藏
          requestAnimationFrame(async () => {
            try {
              // 调用 snapdom，失败且未设置代理时自动补代理重试一次
              const runSnap = async () => {
                try {
                  return await snap.toPng(el, opts);
                } catch (e) {
                  const msg = (e && (e.message || e.toString())) || '';
                  if (!opts.useProxy && /fetch/i.test(msg)) {
                    opts.useProxy = window.SNAPSHOT_PROXY || 'https://cors.isomorphic-git.org/';
                    return await snap.toPng(el, opts);
                  }
                  throw e;
                }
              };
              const png = await runSnap();
              // 截图后恢复 fixed 元素
              try {
                hiddenFixed.forEach(node => {
                  if (!node) return;
                  if (node.dataset.__snapPrevVis !== undefined) {
                    node.style.visibility = node.dataset.__snapPrevVis;
                    delete node.dataset.__snapPrevVis;
                  } else {
                    node.style.visibility = '';
                  }
                  if (node.dataset.__snapPrevDisp !== undefined) {
                    node.style.display = node.dataset.__snapPrevDisp;
                    delete node.dataset.__snapPrevDisp;
                  } else {
                    node.style.display = '';
                  }
                });
              } catch (e) {
                console.warn('恢复 fixed 元素失败:', e);
              }
              // 如果要求直接下载，则在页面上下文触发下载，避免向 background 传输超大的 dataURL
              if (message.options && message.options.directDownload) {
                try {
                  // 用 dataURL 转 Blob，避免 fetch 大 dataURL 的兼容/内存问题
                  const dataURLToBlob = (dataUrl) => {
                    const parts = dataUrl.split(',');
                    const mime = (parts[0].match(/data:(.*?);base64/) || [])[1] || 'image/png';
                    const binary = atob(parts[1] || '');
                    const len = binary.length;
                    const bytes = new Uint8Array(len);
                    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
                    return new Blob([bytes], { type: mime });
                  };
                  const blob = dataURLToBlob(png);
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
                  const downloadName = `SnapShot-整页截图-${ts}.png`;
                  a.href = url;
                  a.download = downloadName;
                  a.style.display = 'none';
                  document.body.appendChild(a);
                  a.click();
                  setTimeout(() => {
                    URL.revokeObjectURL(url);
                    a.remove();
                  }, 2000);
                  // 记录历史：优先在内容脚本本地压缩后写入，避免大 DataURL 跨进程失败
                  try {
                    if (window.__saveHistoryItemLocal) {
                      await window.__saveHistoryItemLocal(png, (message.options && message.options.type) || 'fullpage', downloadName);
                    } else {
                      throw new Error('local-history-not-ready');
                    }
                  } catch (e) {
                    // 兜底：仍发送到 background 记录
                    try {
                      chrome.runtime.sendMessage({
                        action: 'recordHistory',
                        dataUrl: png,
                        type: (message.options && message.options.type) || 'fullpage',
                        filename: downloadName
                      });
                    } catch (_) {}
                  }
                } catch (e) {
                  // 兜底：退回到直接用 dataURL 触发下载
                  try { downloadScreenshot(png, { format: 'png' }); } catch (_) {}
                }
                sendResponse({ success: true, done: true });
              } else {
                sendResponse({ success: true, dataUrl: png });
              }
            } catch (e) {
              // 截图异常也要恢复 fixed 元素
              try {
                (hiddenFixed || []).forEach(node => {
                  if (!node) return;
                  if (node.dataset.__snapPrevVis !== undefined) {
                    node.style.visibility = node.dataset.__snapPrevVis;
                    delete node.dataset.__snapPrevVis;
                  } else {
                    node.style.visibility = '';
                  }
                  if (node.dataset.__snapPrevDisp !== undefined) {
                    node.style.display = node.dataset.__snapPrevDisp;
                    delete node.dataset.__snapPrevDisp;
                  } else {
                    node.style.display = '';
                  }
                });
              } catch (_) {}
              sendResponse({ success: false, error: e && e.message ? e.message : String(e) });
            }
          });
        } else {
          sendResponse({ success: false, error: 'snapdom-not-available' });
        }
      } catch (e) {
        sendResponse({ success: false, error: e.message || String(e) });
      }
      return true; // 异步响应
    }

    if (message.action === "getPageDimensions") {
      const dimensions = {
        width: Math.max(
          document.body.scrollWidth,
          document.documentElement.scrollWidth,
          document.body.offsetWidth,
          document.documentElement.offsetWidth,
          document.body.clientWidth,
          document.documentElement.clientWidth
        ),
        height: Math.max(
          document.body.scrollHeight,
          document.documentElement.scrollHeight,
          document.body.offsetHeight,
          document.documentElement.offsetHeight,
          document.body.clientHeight,
          document.documentElement.clientHeight
        )
      };
      
      sendResponse(dimensions);
      
    } else if (message.action === "selectElement") {
      console.log("收到selectElement消息，启动元素选择模式");
      
      // 确保html2canvas已加载
      injectHTML2Canvas()
        .then(() => {
          console.log("HTML2Canvas已加载，开始元素选择");
          startElementSelection(message.options || {});
          sendResponse({success: true});
        })
        .catch(error => {
          console.error("HTML2Canvas加载失败:", error);
          sendResponse({success: false, error: "HTML2Canvas库加载失败: " + error.message});
        });
      
      return true; // 异步响应
      
    } else if (message.action === "injectHTML2Canvas") {
      injectHTML2Canvas()
        .then(() => {
          sendResponse({success: true});
        })
        .catch(error => {
          sendResponse({success: false, error: error.message});
        });
      
      return true; // 异步响应
      
    } else if (message.action === "toggleAutoCapture") {
      autoCapture.enabled = message.enabled;
      
      if (!autoCapture.enabled && autoCapture.timer) {
        clearTimeout(autoCapture.timer);
        autoCapture.timer = null;
      }
      
      sendResponse({success: true, enabled: autoCapture.enabled});
    }
  } catch (error) {
    console.error("处理消息时出错:", error);
    sendResponse({success: false, error: error.message});
  }
  
  return true; // 保持消息通道开放
});

// 本地压缩并写入历史（避免后台无 DOM 或跨进程传大图失败）
if (!window.__saveHistoryItemLocal) {
  window.__saveHistoryItemLocal = async function(dataUrl, type, filename) {
    return new Promise((resolve, reject) => {
      try {
        const img = new Image();
        img.onload = function() {
          try {
            const maxW = 1280;
            const maxH = 2400;
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            const scale = Math.min(1, Math.min(maxW / Math.max(1, w), maxH / Math.max(1, h)));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            let out;
            try { out = canvas.toDataURL('image/webp', 0.85); } catch (_) {}
            if (!out) {
              try { out = canvas.toDataURL('image/jpeg', 0.85); } catch (_) {}
            }
            if (!out) { out = canvas.toDataURL('image/png'); }
            // 如果仍过大，逐步降质
            let q = 0.8;
            while (out && out.length > 4800000 && q >= 0.5) {
              try { out = canvas.toDataURL('image/jpeg', q); } catch (_) { break; }
              q -= 0.1;
            }
            // 写入 storage
            chrome.storage.local.get(['screenshotHistory'], (res) => {
              const history = (res && Array.isArray(res.screenshotHistory)) ? res.screenshotHistory : [];
              history.unshift({
                dataUrl: out || dataUrl,
                type: type || 'screenshot',
                filename: filename || 'screenshot.png',
                timestamp: Date.now()
              });
              if (history.length > 50) history.splice(50);
              chrome.storage.local.set({ screenshotHistory: history }, () => {
                try { chrome.runtime.sendMessage({ action: 'HISTORY_UPDATED' }); } catch (_) {}
                resolve(true);
              });
            });
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = function() { reject(new Error('img-load-failed')); };
        img.src = dataUrl;
      } catch (e) {
        reject(e);
      }
    });
  };
}

// 页面卸载时清理
window.addEventListener('beforeunload', function() {
  if (elementSelectionCleanup) {
    elementSelectionCleanup();
  }
});

console.log("SnapShot content script已加载完成");

// 初始化侧边栏
if (typeof SnapShotSidebar !== 'undefined') {
  console.log("初始化SnapShot侧边栏");
  window.snapShotSidebar = new SnapShotSidebar();
} else {
  console.log("等待SnapShotSidebar类加载...");
  // 等待sidebar.js加载完成
  const checkSidebar = setInterval(() => {
    if (typeof SnapShotSidebar !== 'undefined') {
      console.log("SnapShotSidebar类已加载，初始化侧边栏");
      window.snapShotSidebar = new SnapShotSidebar();
      clearInterval(checkSidebar);
    }
  }, 100);
  
  // 5秒超时
  setTimeout(() => {
    clearInterval(checkSidebar);
    if (typeof SnapShotSidebar === 'undefined') {
      console.warn("SnapShotSidebar类加载超时");
    }
  }, 5000);
}