// SnapShot Background Script - 使用SnapDOM库
console.log("SnapShot background script 开始加载");

// 监听来自popup、content script和sidebar的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background收到消息:', message);
  
  try {
    // 处理侧边栏消息类型
    if (message.type) {
      switch (message.type) {
        case 'CAPTURE_VISIBLE_TAB':
          captureVisibleTab({directDownload: message.directDownload, type: 'visible'}, sendResponse);
          return true;
          
        case 'START_ELEMENT_SELECTION':
          // 启动元素选择模式
          chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, {
              type: 'START_ELEMENT_SELECTION'
            }, (response) => {
              sendResponse(response || {success: true});
            });
          });
          return true;
          
        case 'START_IMAGE_DOWNLOAD_SELECTION':
          // 启动图片批量下载选择模式
          chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, {
              type: 'START_IMAGE_DOWNLOAD_SELECTION'
            }, (response) => {
              sendResponse(response || {success: true});
            });
          });
          return true;
          
        case 'CAPTURE_FULL_PAGE':
          captureFullPage({directDownload: message.directDownload, type: 'fullpage'}, sendResponse);
          return true;
          
        case 'OPEN_OPTIONS':
          // 打开选项页面
          chrome.runtime.openOptionsPage();
          sendResponse({success: true});
          break;
          
        default:
          // 继续处理原有的action类型消息
          break;
      }
    }
    
    // 处理原有的action类型消息
    switch (message.action) {
      case 'captureVisibleTab':
        captureVisibleTab(message.options, sendResponse);
        return true;
        
      case 'captureFullPage':
        captureFullPage(message.options, sendResponse);
        return true;
        
      case 'captureElementImage':
        captureElementImage(message.rect, message.options, sendResponse);
        return true;
        
      case 'downloadImage':
        downloadImage(message.dataUrl, message.filename, message.format);
        sendResponse({ success: true });
        break;

      case 'downloadImageBatch':
        try {
          const items = Array.isArray(message.items) ? message.items : [];
          if (items.length === 0) {
            sendResponse({ success: false, error: '空的下载列表' });
            break;
          }
          let successCount = 0;
          let doneCount = 0;

          const finish = () => {
            if (doneCount === items.length) {
              sendResponse({ success: true, successCount, total: items.length });
            }
          };

          items.forEach((it) => {
            // 跳过无效或 blob: 源
            if (!it || !it.url || typeof it.url !== 'string' || it.url.startsWith('blob:')) {
              doneCount++;
              finish();
              return;
            }
            chrome.downloads.download(
              {
                url: it.url,
                filename: it.filename || ('image-' + Date.now() + '.png'),
                saveAs: false
              },
              (downloadId) => {
                if (!chrome.runtime.lastError && downloadId) {
                  successCount++;
                } else {
                  console.warn('下载失败: ', chrome.runtime.lastError?.message, it.url);
                }
                doneCount++;
                finish();
              }
            );
          });
        } catch (e) {
          console.error('批量下载异常:', e);
          sendResponse({ success: false, error: e.message });
        }
        return true;
        
      case 'downloadScreenshot':
        downloadScreenshot(message.dataUrl, message.filename);
        return true;
        
      case 'screenshotCaptured':
        // 转发给popup
        forwardToPopup(message);
        break;
        
      case 'elementCaptured':
        // 保存到历史并转发
        try {
          saveHistoryItem(message.dataUrl, 'element', `${generateFilename('element')}.png`);
        } catch (_) {}
        forwardToPopup(message);
        break;
        
      case 'recordHistory':
        try {
          const type = message.hType || message.type || 'screenshot';
          const filename = message.filename || `${generateFilename(type)}.png`;
          saveHistoryItem(message.dataUrl, type, filename);
          sendResponse({ success: true });
        } catch (e) {
          sendResponse({ success: false, error: e.message });
        }
        break;

      default:
        console.log('未知消息类型:', message.action);
        sendResponse({ success: false, error: '未知消息类型' });
    }
  } catch (error) {
    console.error('处理消息时出错:', error);
    sendResponse({ success: false, error: error.message });
  }
  
  return false;
});

// 捕获可见区域
function captureVisibleTab(options = {}, sendResponse) {
  console.log("开始捕获可见区域");
  
  // 先隐藏sidebar
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length > 0) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'hideSidebarForScreenshot'
      }, () => {
        // 等待sidebar隐藏后先尝试使用 snapdom，在内容页裁剪出“可见区”；失败再回退到浏览器自带截图
        setTimeout(() => {
          const activeTabId = tabs[0].id;
          let responded = false;
          const fallbackTimer = setTimeout(() => {
            if (responded) return;
            // 回退：恢复侧栏后用 captureVisibleTab
            chrome.tabs.sendMessage(activeTabId, { action: 'showSidebarAfterScreenshot' }, () => {
              chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
                if (chrome.runtime.lastError) {
                  console.error("捕获可见区域失败:", chrome.runtime.lastError);
                  sendResponse({ success: false, error: chrome.runtime.lastError.message });
                } else {
                  console.log("可见区域捕获成功(回退)");
                  options.type = 'visible';
                  if (typeof options.directDownload === 'undefined') {
                    options.directDownload = true;
                  }
                  processImage(dataUrl, options, sendResponse);
                }
              });
            });
          }, 8000); // 8秒超时回退
          chrome.tabs.sendMessage(activeTabId, { action: 'snapdomVisibleToPng', options }, (res) => {
            responded = true;
            clearTimeout(fallbackTimer);
            // 成功或失败都先恢复侧栏
            chrome.tabs.sendMessage(activeTabId, { action: 'showSidebarAfterScreenshot' }, () => {
              const hasError = chrome.runtime.lastError;
              if (hasError || !res || !res.success || !res.dataUrl) {
                // 回退
                chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
                  if (chrome.runtime.lastError) {
                    console.error("捕获可见区域失败:", chrome.runtime.lastError);
                    sendResponse({ success: false, error: chrome.runtime.lastError.message });
                  } else {
                    console.log("可见区域捕获成功(回退)");
                    options.type = 'visible';
                    if (typeof options.directDownload === 'undefined') {
                      options.directDownload = true;
                    }
                    processImage(dataUrl, options, sendResponse);
                  }
                });
                return;
              }
              // 使用 snapdom 结果
              options.type = 'visible';
              if (typeof options.directDownload === 'undefined') {
                options.directDownload = true;
              }
              processImage(res.dataUrl, options, sendResponse);
            });
          });
        }, 100); // 等待100ms确保sidebar完全隐藏
      });
    }
  });
}

// 捕获整个页面
function captureFullPage(options = {}, sendResponse) {
  console.log("开始捕获整个页面");
  
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) {
      sendResponse({ success: false, error: "没有活动标签页" });
      return;
    }
    
    const activeTab = tabs[0];
    
    // 设置截图类型用于文件名生成
    options.type = 'fullpage';
    if (typeof options.directDownload === 'undefined') {
      options.directDownload = true;
    }

    // 优先通过 content 脚本使用 snapdom 生成整页 PNG；失败则回退滚动拼接
    chrome.tabs.sendMessage(activeTab.id, { action: 'hideSidebarForScreenshot' }, () => {
      setTimeout(() => {
        let responded = false;
        const fallbackTimer = setTimeout(() => {
          if (responded) return;
          // 超时回退：恢复侧栏并滚动拼接
          chrome.tabs.sendMessage(activeTab.id, { action: 'showSidebarAfterScreenshot' }, () => {
            captureScrollingPage(activeTab, options, sendResponse);
          });
        }, 20000);
        chrome.tabs.sendMessage(activeTab.id, { action: 'snapdomFullPageToPng', options }, (res) => {
          responded = true;
          clearTimeout(fallbackTimer);
          const hasError = chrome.runtime.lastError;
          if (hasError || !res || !res.success || !res.dataUrl) {
            // 失败则恢复后回退到滚动截图
            chrome.tabs.sendMessage(activeTab.id, { action: 'showSidebarAfterScreenshot' }, () => {
              captureScrollingPage(activeTab, options, sendResponse);
            });
            return;
          }
          // 成功：恢复后处理图片或已在内容页直接下载
          chrome.tabs.sendMessage(activeTab.id, { action: 'showSidebarAfterScreenshot' }, () => {
            if (res && res.dataUrl) {
              processImage(res.dataUrl, options, sendResponse);
            } else if (res && res.done) {
              try { sendResponse({ success: true }); } catch (_) {}
            } else {
              // 异常结果，回退滚动拼接
              captureScrollingPage(activeTab, options, sendResponse);
            }
          });
        });
      }, 100);
    });
  });
}

// 滚动截图实现
function captureScrollingPage(tab, options, sendResponse) {
  console.log("开始滚动截图");
  
  // 先隐藏sidebar
  chrome.tabs.sendMessage(tab.id, {
    action: 'hideSidebarForScreenshot'
  });
  
  // 等待sidebar隐藏后继续
  setTimeout(() => {
    // 首先获取页面尺寸信息并隐藏fixed元素
    chrome.scripting.executeScript({
    target: { tabId: tab.id },
    function: function() {
      // 识别fixed和sticky元素，但暂时不隐藏
      const fixedElements = [];
      const allElements = document.querySelectorAll('*');
      
      allElements.forEach(el => {
        const style = window.getComputedStyle(el);
        if (style.position === 'fixed' || style.position === 'sticky') {
          fixedElements.push({
            element: el,
            originalDisplay: style.display,
            originalVisibility: style.visibility,
            originalPosition: style.position
          });
        }
      });
      
      // 存储到window对象以便后续使用
      window.snapShotFixedElements = fixedElements;
      console.log(`识别了 ${fixedElements.length} 个fixed/sticky元素`);
      
      // 获取页面的完整尺寸
      const body = document.body;
      const html = document.documentElement;
      
      const pageWidth = Math.max(
        body.scrollWidth, body.offsetWidth,
        html.clientWidth, html.scrollWidth, html.offsetWidth
      );
      
      const pageHeight = Math.max(
        body.scrollHeight, body.offsetHeight,
        html.clientHeight, html.scrollHeight, html.offsetHeight
      );
      
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      // 保存当前滚动位置
      const originalScrollX = window.scrollX;
      const originalScrollY = window.scrollY;
      
      return {
        pageWidth,
        pageHeight,
        viewportWidth,
        viewportHeight,
        originalScrollX,
        originalScrollY,
        fixedElementsCount: fixedElements.length
      };
    }
  }, (results) => {
    if (chrome.runtime.lastError || !results || !results[0] || !results[0].result) {
      console.error("获取页面尺寸失败");
      sendResponse({ success: false, error: "获取页面尺寸失败" });
      return;
    }
    
    const pageInfo = results[0].result;
    console.log("页面信息:", pageInfo);

    // 就地定义失败处理，闭包捕获 tab 与 pageInfo，避免未定义变量错误
    function finishCapture(errorMsg) {
      // 恢复原始滚动位置和 fixed 元素，并恢复侧边栏
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: function(originalScrollX, originalScrollY) {
          // 恢复滚动位置
          window.scrollTo(originalScrollX, originalScrollY);
          // 恢复 fixed/sticky 元素
          if (window.snapShotFixedElements) {
            window.snapShotFixedElements.forEach(item => {
              item.element.style.removeProperty('display');
              if (item.originalDisplay !== 'none') {
                item.element.style.display = item.originalDisplay;
              }
            });
            delete window.snapShotFixedElements;
          }
        },
        args: [pageInfo.originalScrollX, pageInfo.originalScrollY]
      }, () => {
        chrome.tabs.sendMessage(tab.id, { action: 'showSidebarAfterScreenshot' });
        try {
          sendResponse({ success: false, error: errorMsg || "滚动截图失败" });
        } catch (_) {}
      });
    }
    
    // 如果页面高度小于等于视口高度，直接截图
    if (pageInfo.pageHeight <= pageInfo.viewportHeight) {
      chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }, (dataUrl) => {
        if (chrome.runtime.lastError) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        } else {
          processImage(dataUrl, options, sendResponse);
        }
      });
      return;
    }
    
    // 计算需要截图的次数，避免重叠
    const screenshotHeight = pageInfo.viewportHeight;
    const overlap = 50; // 50px重叠用于检测和去除
    const stepHeight = screenshotHeight - overlap;
    const totalScreenshots = Math.ceil((pageInfo.pageHeight - screenshotHeight) / stepHeight) + 1;
    
    console.log(`需要截图 ${totalScreenshots} 次，每次步进 ${stepHeight}px`);
    
    // 存储所有截图
    const screenshots = [];
    let currentScreenshot = 0;
    
    function captureNextSection() {
      // 如果是第二张截图，先隐藏fixed元素
      if (currentScreenshot === 1) {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          function: function() {
            if (window.snapShotFixedElements) {
              window.snapShotFixedElements.forEach(item => {
                // 隐藏fixed/sticky元素
                item.element.style.setProperty('display', 'none', 'important');
              });
              console.log('已隐藏fixed/sticky元素（从第二张截图开始）');
            }
          }
        });
      }
      
      // 计算滚动位置，避免重叠
      let scrollY;
      if (currentScreenshot === 0) {
        scrollY = 0;
      } else if (currentScreenshot === totalScreenshots - 1) {
        // 最后一张截图，确保捕获到页面底部
        scrollY = Math.max(0, pageInfo.pageHeight - screenshotHeight);
      } else {
        scrollY = currentScreenshot * stepHeight;
      }
      
      // 确保不超过页面高度
      scrollY = Math.min(scrollY, pageInfo.pageHeight - screenshotHeight);
      
      console.log(`第${currentScreenshot + 1}次截图，滚动到: ${scrollY}`);
      
      // 滚动到指定位置
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: function(scrollY) {
          window.scrollTo(0, scrollY);
          // 等待滚动完成和内容加载
          return new Promise(resolve => {
            setTimeout(() => {
              resolve({ 
                scrollY: window.scrollY,
                actualScrollY: scrollY
              });
            }, 500); // 增加等待时间确保内容完全加载
          });
        },
        args: [scrollY]
      }, (scrollResults) => {
        if (chrome.runtime.lastError) {
          console.error("滚动失败:", chrome.runtime.lastError);
          finishCapture();
          return;
        }
        
        // 截图当前视口
        chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }, (dataUrl) => {
          if (chrome.runtime.lastError) {
            console.error("截图失败:", chrome.runtime.lastError);
            finishCapture();
            return;
          }
          
          screenshots.push({
            dataUrl: dataUrl,
            scrollY: scrollY,
            index: currentScreenshot,
            isFirst: currentScreenshot === 0,
            isLast: currentScreenshot === totalScreenshots - 1
          });
          
          currentScreenshot++;
          
          if (currentScreenshot < totalScreenshots) {
            // 继续下一个截图
            setTimeout(() => captureNextSection(), 200);
          } else {
            // 所有截图完成，开始拼接
            stitchScreenshots();
          }
        });
      });
    }
    
    function stitchScreenshots() {
      console.log("开始拼接截图，共", screenshots.length, "张");
      
      // 恢复原始滚动位置和fixed元素
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: function(originalScrollX, originalScrollY) {
          // 恢复滚动位置
          window.scrollTo(originalScrollX, originalScrollY);
          
          // 恢复fixed元素
          if (window.snapShotFixedElements) {
            window.snapShotFixedElements.forEach(item => {
              item.element.style.removeProperty('display');
              // 恢复原始样式
              if (item.originalDisplay !== 'none') {
                item.element.style.display = item.originalDisplay;
              }
            });
            delete window.snapShotFixedElements;
            console.log('已恢复fixed/sticky元素显示');
          }
        },
        args: [pageInfo.originalScrollX, pageInfo.originalScrollY]
      });
      
      // 恢复侧边栏后再进行拼接
      chrome.tabs.sendMessage(tab.id, { action: 'showSidebarAfterScreenshot' });
      // 在background script中拼接图片
      stitchImagesInBackground(screenshots, pageInfo, options, sendResponse);
    }
    
    // 开始第一个截图
    captureNextSection();
  });
  }, 100); // 等待sidebar隐藏
}
    
function finishCapture() {
      // 恢复原始滚动位置和fixed元素
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: function(originalScrollX, originalScrollY) {
          // 恢复滚动位置
          window.scrollTo(originalScrollX, originalScrollY);
          
          // 恢复fixed元素
          if (window.snapShotFixedElements) {
            window.snapShotFixedElements.forEach(item => {
              item.element.style.removeProperty('display');
              if (item.originalDisplay !== 'none') {
                item.element.style.display = item.originalDisplay;
              }
            });
            delete window.snapShotFixedElements;
            console.log('已恢复fixed/sticky元素显示（错误处理）');
          }
        },
        args: [pageInfo.originalScrollX, pageInfo.originalScrollY]
      });
      
      sendResponse({ success: false, error: "滚动截图失败" });
    }
    
    // 开始第一个截图
    // captureNextSection();
 


// 在content script中拼接图片
function stitchImagesInBackground(screenshots, pageInfo, options, sendResponse) {
  console.log("将图片拼接任务发送到content script");
  
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) {
      sendResponse({ success: false, error: "没有活动标签页" });
      return;
    }
    
    const activeTab = tabs[0];
    
    // 在content script中执行图片拼接
    chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      function: function(screenshots, pageInfo, options) {
        return new Promise((resolve, reject) => {
          try {
            console.log("在content script中开始拼接图片，共", screenshots.length, "张");
            
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            // 设置最终画布尺寸
            canvas.width = pageInfo.viewportWidth;
            canvas.height = pageInfo.pageHeight;
            
            // 设置用户选择的背景颜色
            const bgColor = options.backgroundColor || '#ffffff';
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            let loadedImages = 0;
            const totalImages = screenshots.length;
            
            if (totalImages === 0) {
              reject(new Error("没有截图数据"));
              return;
            }
            
            // 按顺序加载和绘制图片
            screenshots.forEach((screenshot, index) => {
              const img = new Image();
              
              img.onload = function() {
                try {
                  let drawY = screenshot.scrollY;
                  let sourceY = 0;
                  let sourceHeight = img.height;
                  
                  // 处理重叠区域
                  if (screenshot.isFirst) {
                    // 第一张图片完整绘制
                    console.log(`绘制第1张图片（完整），位置: ${drawY}`);
                  } else if (screenshot.isLast) {
                    // 最后一张图片，从底部开始绘制
                    drawY = pageInfo.pageHeight - img.height;
                    console.log(`绘制最后一张图片，位置: ${drawY}`);
                  } else {
                    // 中间的图片，跳过重叠部分
                    const overlap = 50;
                    sourceY = overlap;
                    sourceHeight = img.height - overlap;
                    drawY = screenshot.scrollY + overlap;
                    console.log(`绘制第${index + 1}张图片（跳过重叠），源位置: ${sourceY}, 绘制位置: ${drawY}, 高度: ${sourceHeight}`);
                  }
                  
                  // 确保绘制位置不超出画布
                  if (drawY + sourceHeight > canvas.height) {
                    sourceHeight = canvas.height - drawY;
                  }
                  
                  if (sourceHeight > 0) {
                    // 绘制图片到画布
                    ctx.drawImage(
                      img, 
                      0, sourceY, img.width, sourceHeight,  // 源区域
                      0, drawY, canvas.width, sourceHeight  // 目标区域
                    );
                  }
                  
                  loadedImages++;
                  
                  if (loadedImages === totalImages) {
                    // 所有图片都已绘制完成
                    const finalDataUrl = canvas.toDataURL('image/png');
                    console.log("图片拼接完成，最终尺寸:", canvas.width, "x", canvas.height);
                    resolve(finalDataUrl);
                  }
                } catch (error) {
                  console.error("绘制图片失败:", error);
                  reject(error);
                }
              };
              
              img.onerror = function() {
                console.error("图片加载失败:", index);
                loadedImages++;
                
                if (loadedImages === totalImages) {
                  // 即使有些图片加载失败，也尝试返回结果
                  try {
                    const finalDataUrl = canvas.toDataURL('image/png');
                    resolve(finalDataUrl);
                  } catch (error) {
                    reject(error);
                  }
                }
              };
              
              img.src = screenshot.dataUrl;
            });
            
            // 设置超时，防止无限等待
            setTimeout(() => {
              if (loadedImages < totalImages) {
                console.warn("图片加载超时，已加载:", loadedImages, "/", totalImages);
                try {
                  const finalDataUrl = canvas.toDataURL('image/png');
                  resolve(finalDataUrl);
                } catch (error) {
                  reject(new Error("图片加载超时"));
                }
              }
            }, 30000); // 30秒超时
            
          } catch (error) {
            console.error("拼接图片异常:", error);
            reject(error);
          }
        });
      },
      args: [screenshots, pageInfo, options]
    }, (results) => {
      if (chrome.runtime.lastError) {
        console.error("执行拼接脚本失败:", chrome.runtime.lastError);
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else if (results && results[0] && results[0].result) {
        console.log("图片拼接成功");
        processImage(results[0].result, options, sendResponse);
      } else {
        console.error("拼接脚本无结果");
        sendResponse({ success: false, error: "图片拼接失败" });
      }
    });
  });
}

// 捕获元素图像
function captureElementImage(rect, options = {}, sendResponse) {
  console.log("开始捕获元素图像, rect:", rect);
  
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length === 0) {
      sendResponse({ success: false, error: "没有活动标签页" });
      return;
    }
    
    const tabId = tabs[0].id;

    // 截图前隐藏侧边栏与选择遮罩（由 content.js 处理）
    chrome.tabs.sendMessage(tabId, { action: 'hideSidebarForScreenshot' }, () => {
      setTimeout(() => {
        chrome.tabs.captureVisibleTab(null, { format: 'png' }, (dataUrl) => {
          // 截图后立即恢复
          chrome.tabs.sendMessage(tabId, { action: 'showSidebarAfterScreenshot' });

          if (chrome.runtime.lastError) {
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else {
            // 处理图像，裁剪出元素部分
            processElementImage(dataUrl, rect, options, sendResponse);
          }
        });
      }, 120); // 稍等以确保遮罩/高亮隐藏完成
    });
  });
}

// 处理元素图像
function processElementImage(dataUrl, rect, options, sendResponse) {
  try {
    console.log('开始处理元素图像，rect:', rect, 'options:', options);
    
    // 验证rect参数
    if (!rect || typeof rect.left !== 'number' || typeof rect.top !== 'number' || 
        typeof rect.width !== 'number' || typeof rect.height !== 'number') {
      sendResponse({
        success: false,
        error: '无效的元素位置信息'
      });
      return;
    }
    
    // 确保尺寸有效
    if (rect.width <= 0 || rect.height <= 0) {
      sendResponse({
        success: false,
        error: '元素尺寸无效'
      });
      return;
    }
    
    // 在background script中不能使用DOM API，直接返回完整截图和裁剪信息
    sendResponse({
      success: true,
      dataUrl: dataUrl,
      needsCropping: true,
      rect: rect,
      isImageElement: options.isImageElement || false
    });
    
  } catch (error) {
    console.error('处理元素图像异常:', error);
    sendResponse({
      success: false,
      error: '处理元素图像异常: ' + error.message
    });
  }
}

// 处理图像（应用效果等）
function processImage(dataUrl, options, sendResponse) {
  try {
    // 如果需要直接下载
    if (options.directDownload) {
      const filename = `${generateFilename(options.type || 'screenshot')}.png`;
      // 先保存历史，再下载
      try { saveHistoryItem(dataUrl, options.type || 'screenshot', filename); } catch (_) {}
      // 直接使用 downloads API 下载，避免依赖 content 监听
      downloadScreenshot(dataUrl, filename, sendResponse);
      return;
    }
    
    // 如果不需要特殊处理，直接返回
    if (!options.addShadow && !options.trimWhitespace) {
      sendResponse({ success: true, dataUrl: dataUrl });
      return;
    }
    
    const img = new Image();
    img.onload = function() {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        let width = img.width;
        let height = img.height;
        
        // 如果添加阴影，增加画布尺寸
        const shadowSize = options.addShadow ? 20 : 0;
        canvas.width = width + shadowSize * 2;
        canvas.height = height + shadowSize * 2;
        
        // 绘制阴影
        if (options.addShadow) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
          ctx.shadowBlur = 15;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 5;
        }
        
        // 绘制图像
        ctx.drawImage(img, shadowSize, shadowSize, width, height);
        
        const processedDataUrl = canvas.toDataURL(`image/${options.format || 'png'}`);
        try { 
          const fname = `${generateFilename(options.type || 'screenshot')}.png`;
          saveHistoryItem(processedDataUrl, options.type || 'screenshot', fname);
        } catch (_) {}
        sendResponse({ success: true, dataUrl: processedDataUrl });
        
      } catch (error) {
        console.error("图像处理失败:", error);
        sendResponse({ success: true, dataUrl: dataUrl });
      }
    };
    
    img.onerror = function() {
      console.error("图像加载失败");
      try { 
        const fname = `${generateFilename(options.type || 'screenshot')}.png`;
        saveHistoryItem(dataUrl, options.type || 'screenshot', fname);
      } catch (_) {}
      sendResponse({ success: true, dataUrl: dataUrl });
    };
    
    img.src = dataUrl;
    
  } catch (error) {
    console.error("图像处理异常:", error);
    try { 
      const fname = `${generateFilename(options.type || 'screenshot')}.png`;
      saveHistoryItem(dataUrl, options.type || 'screenshot', fname);
    } catch (_) {}
    sendResponse({ success: true, dataUrl: dataUrl });
  }
}

// 生成文件名
function generateFilename(type = 'screenshot') {
  const date = new Date();
  const timestamp = date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const typeMap = {
    'visible': '可见区域',
    'element': '元素选择', 
    'fullpage': '整页截图',
    'screenshot': '截图'
  };
  const typeName = typeMap[type] || typeMap['screenshot'];
  return `SnapShot-${typeName}-${timestamp}`;
}

// 下载图像
function downloadImage(dataUrl, filename, format) {
  try {
    // 如果没有提供文件名，生成一个默认的
    if (!filename) {
      filename = generateFilename();
    }
    
    // 确保文件名有正确的扩展名   
    if (!filename.endsWith(`.${format}`)) {
      filename += `.${format}`;
    }
    
    chrome.downloads.download({
      url: dataUrl,
      filename: filename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error('下载失败:', chrome.runtime.lastError);
      } else {
        console.log('下载成功, ID:', downloadId);
      }
    });
  } catch (error) {
    console.error('下载异常:', error);
  }
}

// 下载截图
function downloadScreenshot(dataUrl, filename, sendResponse) {
  try {
    const finalFilename = filename || `snapshot-${Date.now()}.png`;
    
    chrome.downloads.download({
      url: dataUrl,
      filename: finalFilename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        console.error('下载失败:', chrome.runtime.lastError);
        if (sendResponse) {
          sendResponse({ success: false, error: chrome.runtime.lastError.message });
        }
      } else {
        console.log('下载成功, ID:', downloadId);
        if (sendResponse) {
          sendResponse({ success: true, downloadId: downloadId });
        }
      }
    });
  } catch (error) {
    console.error('下载异常:', error);
    if (sendResponse) {
      sendResponse({ success: false, error: error.message });
    }
  }
}

// 转发消息给popup
function forwardToPopup(message) {
  try {
    // 获取所有扩展页面
    chrome.runtime.getViews({ type: 'popup' }).forEach(view => {
      if (view.chrome && view.chrome.runtime) {
        view.chrome.runtime.sendMessage(message);
      }
    });
  } catch (error) {
    console.error('转发消息失败:', error);
  }
}

/**
 * 将截图写入历史（最多50条，最新在前）
 */
function saveHistoryItem(dataUrl, type, filename) {
  try {
    // 压缩为缩略图再入库，避免 storage 超限
    const doSave = (finalUrl) => {
      try {
        const item = {
          dataUrl: finalUrl || dataUrl,
          type: type || 'screenshot',
          filename: filename || 'screenshot.png',
          timestamp: Date.now()
        };
        chrome.storage.local.get(['screenshotHistory'], (result) => {
          const history = (result && Array.isArray(result.screenshotHistory)) ? result.screenshotHistory : [];
          history.unshift(item);
          if (history.length > 50) history.splice(50);
          chrome.storage.local.set({ screenshotHistory: history }, () => {
            try {
              chrome.runtime.sendMessage({ action: 'HISTORY_UPDATED' });
            } catch (_) {}
          });
        });
      } catch (e) {
        console.warn('保存历史失败:', e);
      }
    };

    // 尝试压缩
    const img = new Image();
    img.onload = function () {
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
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // 优先 webp，其次 jpg，必要时降质
        let out;
        try { out = canvas.toDataURL('image/webp', 0.85); } catch (_) {}
        if (!out) {
          try { out = canvas.toDataURL('image/jpeg', 0.85); } catch (_) {}
        }
        if (!out) {
          out = canvas.toDataURL('image/png');
        }
        // 若依然过大，逐步降低质量
        let q = 0.8;
        while (out && out.length > 4800000 && q >= 0.5) {
          try {
            out = canvas.toDataURL('image/jpeg', q);
          } catch (_) { break; }
          q -= 0.1;
        }
        doSave(out);
      } catch (e) {
        console.warn('缩略图生成失败，直接写入原图:', e);
        doSave(dataUrl);
      }
    };
    img.onerror = function () {
      doSave(dataUrl);
    };
    img.src = dataUrl;
  } catch (e) {
    console.warn('保存历史失败:', e);
  }
}

console.log("SnapShot background script 加载完成");