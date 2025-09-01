// SnapShot 内容脚本 - 使用SnapDOM库
console.log("SnapShot content script 开始加载");

// 生成文件名
function generateFilename(type) {
  const now = new Date();
  const timestamp = now.getFullYear() + 
    String(now.getMonth() + 1).padStart(2, '0') + 
    String(now.getDate()).padStart(2, '0') + '_' +
    String(now.getHours()).padStart(2, '0') + 
    String(now.getMinutes()).padStart(2, '0') + 
    String(now.getSeconds()).padStart(2, '0');
  return `snapshot_${type}_${timestamp}.png`;
}

// 全局变量
let isSelectingElement = false;
let currentHighlight = null;
let elementSelectionCleanup = null;


// 等待SnapDOM库加载
function waitForSnapDOM() {
  return new Promise((resolve) => {
    if (typeof window.snapdom !== 'undefined') {
      console.log("SnapDOM库已加载");
      resolve();
      return;
    }
    
    let attempts = 0;
    const maxAttempts = 50; // 5秒超时
    
    const checkInterval = setInterval(() => {
      attempts++;
      if (typeof window.snapdom !== 'undefined') {
        console.log("SnapDOM库加载完成");
        clearInterval(checkInterval);
        resolve();
      } else if (attempts >= maxAttempts) {
        console.warn("SnapDOM库加载超时，将使用备用方案");
        clearInterval(checkInterval);
        resolve();
      }
    }, 100);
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
    width: 20px;
    height: 20px;
    background: #4285f4;
    border: 2px solid white;
    border-radius: 50%;
    pointer-events: none;
    z-index: 2147483648;
    transform: translate(-50%, -50%);
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
  `;
  
  document.body.appendChild(cursor);
  return cursor;
}

// 创建指令覆盖层
function createInstructionOverlay() {
  const overlay = document.createElement('div');
  overlay.id = 'snapdom-instruction-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    z-index: 2147483648;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  `;
  
  overlay.textContent = '点击选择要截图的元素，按 ESC 取消';
  document.body.appendChild(overlay);
  return overlay;
}

// 移除高亮效果
function removeHighlight() {
  if (currentHighlight) {
    currentHighlight.remove();
    currentHighlight = null;
  }
}

// 显示加载指示器
function showLoadingIndicator() {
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
  
  return loadingOverlay;
}

// 移除加载指示器
function removeLoadingIndicator() {
  const loadingOverlay = document.getElementById('snapdom-loading-overlay');
  if (loadingOverlay && loadingOverlay.parentNode) {
    loadingOverlay.parentNode.removeChild(loadingOverlay);
  }
}

// 捕获选中的元素
async function captureElement(element) {
  if (!element) {
    throw new Error('未选择元素');
  }

  console.log("开始捕获元素:", element);
  
  const loadingIndicator = showLoadingIndicator();
  
  try {
    // 移除高亮效果
    removeHighlight();
    
    // 等待SnapDOM库加载
    await waitForSnapDOM();
    
    // 获取元素位置信息
    const rect = element.getBoundingClientRect();
    console.log("元素位置信息:", rect);
    
    if (rect.width === 0 || rect.height === 0) {
      throw new Error('元素尺寸无效');
    }

    let canvas;
    
    // 检查SnapDOM是否可用
    if (typeof window.snapdom !== 'undefined') {
      console.log("使用SnapDOM捕获元素");
      try {
        // 获取元素的背景色
        const computedStyle = window.getComputedStyle(element);
        const elementBgColor = computedStyle.backgroundColor;
        
        // 获取用户设置的背景颜色
        let backgroundColor = '#ffffff';
        try {
          const result = await new Promise((resolve) => {
            chrome.storage.sync.get({ backgroundColor: '#ffffff' }, resolve);
          });
          backgroundColor = result.backgroundColor;
          console.log("使用用户设置的背景颜色:", backgroundColor);
        } catch (error) {
          console.log('获取背景颜色设置失败，使用默认值');
          // 如果获取用户设置失败，检查元素背景色
          if (elementBgColor && 
              elementBgColor !== 'rgba(0, 0, 0, 0)' && 
              elementBgColor !== 'transparent') {
            backgroundColor = elementBgColor;
          }
        }
        
        // 使用SnapDOM捕获元素
        const result = await window.snapdom.capture(element, {
          scale: window.devicePixelRatio || 1,
          backgroundColor: backgroundColor,
          embedFonts: false,
          compress: true,
          fast: true,
          filter: function(el) {
            // 过滤掉高亮覆盖层和扩展元素
            if (el.id && (
              el.id.startsWith('snapdom-') || 
              el.id.startsWith('chrome-extension-')
            )) {
              return false;
            }
            
            // 过滤掉固定定位和绝对定位的覆盖元素
            const style = window.getComputedStyle(el);
            if (style.position === 'fixed' && parseInt(style.zIndex) > 1000000) {
              return false;
            }
            
            return true;
          }
        });
        
        // 将SnapDOM结果转换为canvas
        canvas = await result.toCanvas();
        console.log("SnapDOM捕获成功");
        
      } catch (error) {
        console.error("SnapDOM捕获失败:", error);
        // 如果SnapDOM失败，使用备用方案
        canvas = await useBackupCaptureMethod(element, rect);
      }
    } else {
      console.log("SnapDOM不可用，使用备用方案");
      canvas = await useBackupCaptureMethod(element, rect);
    }
    
    // 移除加载指示器
    removeLoadingIndicator();
    
    // 自动下载截图
    if (canvas) {
      downloadCanvas(canvas, 'element-screenshot');
      
      // 通知popup截图成功
      try {
        chrome.runtime.sendMessage({
          action: 'screenshotCaptured',
          success: true,
          message: '元素截图成功'
        });
      } catch (error) {
        console.error("发送成功消息失败:", error);
      }
    }
    
    return canvas;
    
  } catch (error) {
    console.error("捕获元素失败:", error);
    removeLoadingIndicator();
    
    // 通知popup截图失败
    try {
      chrome.runtime.sendMessage({
        action: 'screenshotCaptured',
        success: false,
        error: error.message
      });
    } catch (msgError) {
      console.error("发送错误消息失败:", msgError);
    }
    
    throw error;
  }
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
              
              // 精确裁剪元素区域
              ctx.drawImage(
                img,
                fullRect.left, fullRect.top, fullRect.width, fullRect.height,
                0, 0, canvas.width, canvas.height
              );
              
              resolve(canvas);
              
            } catch (error) {
              console.error("处理截图图像失败:", error);
              reject(new Error('处理截图图像失败: ' + error.message));
            }
          };
          
          img.onerror = function() {
            reject(new Error('无法加载截图图像'));
          };
          
          img.src = response.dataUrl;
        } else {
          console.error("备用截图方案失败:", response ? response.error : '未知错误');
          reject(new Error(response ? response.error : '备用截图方案失败'));
        }
      });
    }, 100);
  });
}

// 下载canvas为图片
function downloadCanvas(canvas, filename = 'screenshot') {
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `${filename}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    console.log("截图下载成功");
  } catch (error) {
    console.error("下载截图失败:", error);
  }
}

// 开始元素选择模式
function startElementSelection(options = {}) {
  console.log("开始元素选择模式");
  
  if (isSelectingElement) {
    console.log("已经在选择模式中");
    return;
  }
  
  isSelectingElement = true;
  
  // 创建UI元素
  const customCursor = createCustomCursor();
  const instructionOverlay = createInstructionOverlay();
  
  // 保存原始光标样式
  const originalCursor = document.body.style.cursor;
  document.body.style.cursor = 'none';
  
  // 鼠标移动处理
  const handleMouseMove = function(e) {
    if (!isSelectingElement) return;
    
    // 更新自定义光标位置
    if (customCursor) {
      customCursor.style.left = e.clientX + 'px';
      customCursor.style.top = e.clientY + 'px';
    }
    
    // 获取鼠标下的元素
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element && element !== document.body && element !== document.documentElement) {
      // 移除之前的高亮
      removeHighlight();
      
      // 创建新的高亮
      currentHighlight = createHighlight(element);
      

    }
  };
  
  // 点击处理
  const handleClick = function(e) {
    e.preventDefault();
    e.stopPropagation();
    
    if (!isSelectingElement) return;
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element) {
      console.log("选中元素:", element);
      captureElement(element, options);
    }
    
    return false;
  };
  
  // 键盘处理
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
    removeHighlight();
  }
  
  // 保存清理函数
  elementSelectionCleanup = stopElementSelection;
}

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Content script 收到消息:", request);
  
  try {
    // 处理侧边栏消息类型
    if (request.type) {
      switch (request.type) {
        case 'START_ELEMENT_SELECTION':
          startElementSelection();
          sendResponse({success: true});
          return true;
          
        case 'SETTINGS_UPDATED':
          // 处理设置更新
          if (request.settings && typeof request.settings.sidebarEnabled !== 'undefined') {
            const sidebar = document.getElementById('snapshot-sidebar');
            if (sidebar) {
              sidebar.style.display = request.settings.sidebarEnabled ? 'block' : 'none';
            }
          }
          sendResponse({success: true});
          return true;
          
        default:
          // 继续处理原有的action类型消息
          break;
      }
    }
    
    // 处理原有的action类型消息
    switch (request.action) {
      case 'selectElement':
      case 'startElementSelection':
        startElementSelection(request.options || {});
        sendResponse({ success: true });
        break;
        
      case 'stopElementSelection':
        if (elementSelectionCleanup) {
          elementSelectionCleanup();
          elementSelectionCleanup = null;
        }
        sendResponse({ success: true });
        break;
        
      case 'captureFullPage':
        chrome.runtime.sendMessage({
          action: 'captureFullPage'
        });
        sendResponse({ success: true });
        break;
        
      case 'captureVisibleArea':
        chrome.runtime.sendMessage({
          action: 'captureVisibleArea'
        });
        sendResponse({ success: true });
        break;
        
      case 'captureArea':
        startElementSelection(request.options || {});
        sendResponse({ success: true });
        break;
        
      case 'hideSidebarForScreenshot':
        // 隐藏sidebar以避免在截图中出现
        const sidebar = document.getElementById('snapshot-sidebar');
        if (sidebar) {
          sidebar.style.display = 'none';
          sidebar.dataset.hiddenForScreenshot = 'true';
        }
        sendResponse({ success: true });
        break;
        
      case 'screenshotCaptured':
        if (request.imageData) {
          // 恢复sidebar显示（如果之前隐藏了）
          const sidebar = document.getElementById('snapshot-sidebar');
          if (sidebar && sidebar.dataset.hiddenForScreenshot === 'true') {
            sidebar.style.display = '';
            sidebar.dataset.hiddenForScreenshot = 'false';
          }
          
          // 保存到历史记录
          if (window.snapShotSidebar) {
            const filename = generateFilename(request.type || 'screenshot');
            window.snapShotSidebar.saveToHistory(request.imageData, request.type, filename);
          }
          
          if (request.directDownload) {
            // 直接下载截图
            const link = document.createElement('a');
            link.href = request.imageData;
            link.download = generateFilename(request.type || 'screenshot');
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            console.log('截图已直接下载');
            sendResponse({ success: true, message: '截图已下载' });
          } else {
            // 发送截图数据到编辑器
            chrome.runtime.sendMessage({
              action: 'openEditor',
              imageData: request.imageData
            });
            sendResponse({ success: true });
          }
        }
        break;

        
      default:
        console.log("未知消息类型:", request.action);
        sendResponse({ success: false, error: '未知消息类型' });
    }
  } catch (error) {
    console.error("处理消息时出错:", error);
    sendResponse({ success: false, error: error.message });
  }
  
  return true; // 保持消息通道开放
});

console.log("SnapShot content script 加载完成");