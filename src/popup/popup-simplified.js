// SnapShot 弹出窗口脚本 (简化版)
document.addEventListener('DOMContentLoaded', function() {
    // 获取DOM元素
    const captureBtn = document.getElementById('captureBtn');
    const historyBtn = document.getElementById('historyBtn');
    const preview = document.getElementById('preview');
    const previewText = document.getElementById('previewText');
    const previewImage = document.getElementById('previewImage');
    const previewDownloadBtn = document.getElementById('previewDownloadBtn');
    
    // 获取截图模式选项
    const captureFullPage = document.getElementById('captureFullPage');
    const captureElement = document.getElementById('captureElement');
    
    // 获取设置选项
    const includeScrollContent = document.getElementById('includeScrollContent');
    const imageFormat = document.getElementById('imageFormat');
    const addShadow = document.getElementById('addShadow');
    const trimWhitespace = document.getElementById('trimWhitespace');

    
    // 从存储中加载设置
    chrome.storage.sync.get({
        captureFullPage: true,
        includeScrollContent: false,
        imageFormat: 'png',
        addShadow: true,
        trimWhitespace: false,


    }, function(items) {
        captureFullPage.checked = items.captureFullPage;
        captureElement.checked = !items.captureFullPage;
        includeScrollContent.checked = items.includeScrollContent;
        imageFormat.value = items.imageFormat;
        addShadow.checked = items.addShadow;
        trimWhitespace.checked = items.trimWhitespace;

        
        // 根据截图模式更新UI
        updateUIForCaptureMode(items.captureFullPage);
    });
    
    // 保存设置更改
    function saveSettings() {
        chrome.storage.sync.set({
            captureFullPage: captureFullPage.checked,
            includeScrollContent: includeScrollContent.checked,
            imageFormat: imageFormat.value,
            addShadow: addShadow.checked,
            trimWhitespace: trimWhitespace.checked,

        });
    }
    
    // 根据截图模式更新UI
    function updateUIForCaptureMode(isFullPage) {
        if (isFullPage) {
            includeScrollContent.parentElement.style.display = 'flex';
        } else {
            includeScrollContent.parentElement.style.display = 'none';
        }
    }
    
    // 为截图模式选项添加事件监听器
    captureFullPage.addEventListener('change', function() {
        if (captureFullPage.checked) {
            captureElement.checked = false;
            updateUIForCaptureMode(true);
            saveSettings();
        }
    });
    
    captureElement.addEventListener('change', function() {
        if (captureElement.checked) {
            captureFullPage.checked = false;
            updateUIForCaptureMode(false);
            saveSettings();
        }
    });
    
    // 为设置选项添加事件监听器
    includeScrollContent.addEventListener('change', saveSettings);
    imageFormat.addEventListener('change', saveSettings);
    addShadow.addEventListener('change', saveSettings);
    trimWhitespace.addEventListener('change', saveSettings);

    
    // 获取元素选择状态区域
    const elementSelectionStatus = document.getElementById('elementSelectionStatus');
    
    // 捕获按钮点击事件
    captureBtn.addEventListener('click', function() {
        // 显示加载状态
        const originalBtnText = captureBtn.innerHTML;
        captureBtn.innerHTML = '<div class="loading"></div> 捕捉中...';
        captureBtn.disabled = true;
        
        const options = {
            format: imageFormat.value,
            addShadow: addShadow.checked,
            trimWhitespace: trimWhitespace.checked
        };
        
        executeCapture(options, originalBtnText);
    });
    
    // 执行截图的函数
    function executeCapture(options, originalBtnText) {
        // 根据选择的模式执行不同的截图操作
        if (captureFullPage.checked) {
            if (includeScrollContent.checked) {
                // 捕获整个页面（包括滚动内容）
                chrome.runtime.sendMessage({
                    action: "captureFullPage",
                    options: options
                }, handleCaptureResponse);
            } else {
                // 仅捕获可见区域
                chrome.runtime.sendMessage({
                    action: "captureVisibleTab",
                    options: options
                }, handleCaptureResponse);
            }
        } else {
            // 启动元素选择模式
            chrome.windows.getCurrent(function(currentWindow) {
                chrome.storage.local.set({ 'popupWindowId': currentWindow.id }, function() {
                    // 显示元素选择状态
                    elementSelectionStatus.style.display = 'flex';
                    
                    // 创建一个小型通知窗口，告知用户选择元素
                    const notificationDiv = document.createElement('div');
                    notificationDiv.className = 'floating-notification';
                    notificationDiv.innerHTML = `
                        <div class="notification-content">
                            <i class="fas fa-info-circle"></i>
                            <span>请点击页面上的元素进行截图</span>
                        </div>
                        <button class="cancel-btn" id="cancelElementSelection">
                            <i class="fas fa-times"></i> 取消
                        </button>
                    `;
                    document.body.appendChild(notificationDiv);
                    
                    // 添加取消按钮事件
                    document.getElementById('cancelElementSelection').addEventListener('click', function() {
                        chrome.runtime.sendMessage({
                            action: "cancelElementSelection"
                        });
                        notificationDiv.remove();
                        elementSelectionStatus.style.display = 'none';
                        captureBtn.innerHTML = originalBtnText;
                        captureBtn.disabled = false;
                    });
                    
                    // 发送消息启动元素选择模式
                    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
                        chrome.tabs.sendMessage(tabs[0].id, {
                            action: "selectElement",
                            options: options
                        }, function(response) {
                            if (chrome.runtime.lastError) {
                                console.error("发送selectElement消息失败:", chrome.runtime.lastError);
                                showNotification('无法启动元素选择模式，请刷新页面后重试');
                                
                                // 恢复按钮状态
                                captureBtn.innerHTML = originalBtnText;
                                captureBtn.disabled = false;
                                
                                // 移除通知
                                notificationDiv.remove();
                                elementSelectionStatus.style.display = 'none';
                            } else if (response && !response.success) {
                                showNotification('无法启动元素选择模式: ' + (response.error || '未知错误'));
                                
                                // 恢复按钮状态
                                captureBtn.innerHTML = originalBtnText;
                                captureBtn.disabled = false;
                                
                                // 移除通知
                                notificationDiv.remove();
                                elementSelectionStatus.style.display = 'none';
                            }
                        });
                    });
                });
            });
        }
    }
    
    // 处理截图响应
    function handleCaptureResponse(response) {
        // 隐藏元素选择状态
        elementSelectionStatus.style.display = 'none';
        
        // 恢复按钮状态
        captureBtn.innerHTML = '<i class="fas fa-camera"></i> 立即捕捉';
        captureBtn.disabled = false;
        
        if (response && response.success) {
            // 显示预览
            previewImage.src = response.dataUrl;
            preview.classList.add('active');
            previewText.style.display = 'none';
            
            // 显示下载按钮
            previewDownloadBtn.style.display = 'flex';
            previewDownloadBtn.onclick = function() {
                chrome.runtime.sendMessage({
                    action: "downloadImage",
                    dataUrl: response.dataUrl,
                    format: imageFormat.value
                });
            };
            
            // 保存到历史记录
            saveToHistory(response.dataUrl, imageFormat.value);
            
            // 显示成功提示
            showNotification('截图已成功捕捉！');
            
            // 添加下载按钮
            const downloadBtn = document.createElement('button');
            downloadBtn.className = 'capture-btn';
            downloadBtn.style.marginTop = '10px';
            downloadBtn.innerHTML = '<i class="fas fa-download"></i> 下载图片';
            downloadBtn.addEventListener('click', function() {
                chrome.runtime.sendMessage({
                    action: "downloadImage",
                    dataUrl: response.dataUrl,
                    format: imageFormat.value
                });
            });
            
            // 替换捕获按钮
            captureBtn.parentNode.replaceChild(downloadBtn, captureBtn);
            
            // 添加重新截图按钮
            const recaptureBtn = document.createElement('button');
            recaptureBtn.className = 'history-btn';
            recaptureBtn.style.marginTop = '10px';
            recaptureBtn.innerHTML = '<i class="fas fa-redo"></i> 重新截图';
            recaptureBtn.addEventListener('click', function() {
                location.reload();
            });
            downloadBtn.parentNode.insertBefore(recaptureBtn, downloadBtn.nextSibling);
        } else {
            // 显示错误提示
            showNotification('截图失败：' + (response ? response.error : '未知错误'));
        }
    }
    

    
    // 保存截图到历史记录
    function saveToHistory(dataUrl, format) {
        chrome.storage.local.get('screenshotHistory', function(data) {
            const history = data.screenshotHistory || [];
            
            // 添加新截图
            history.unshift({
                dataUrl: dataUrl,
                format: format,
                timestamp: Date.now()
            });
            
            // 限制历史记录数量（最多保存20张）
            if (history.length > 20) {
                history.pop();
            }
            
            // 保存到本地存储
            chrome.storage.local.set({ 'screenshotHistory': history });
        });
    }
    
    // 显示通知
    function showNotification(message) {
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // 显示通知
        setTimeout(() => notification.style.opacity = '1', 10);
        
        // 3秒后隐藏并移除通知
        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
    
    // 监听来自背景脚本的消息
    chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
        if (message.action === "elementCaptured" && message.dataUrl) {
            // 移除元素选择通知
            const notificationDiv = document.querySelector('.floating-notification');
            if (notificationDiv) {
                notificationDiv.remove();
            }
            
            // 隐藏元素选择状态
            elementSelectionStatus.style.display = 'none';
            
            // 显示预览
            previewImage.src = message.dataUrl;
            preview.classList.add('active');
            previewText.style.display = 'none';
            
            // 显示下载按钮
            previewDownloadBtn.style.display = 'flex';
            previewDownloadBtn.onclick = function() {
                chrome.runtime.sendMessage({
                    action: "downloadImage",
                    dataUrl: message.dataUrl,
                    format: imageFormat.value
                });
            };
            
            // 保存到历史记录
            saveToHistory(message.dataUrl, imageFormat.value);
            
            // 显示成功提示
            showNotification('元素已成功捕捉！');
            
            // 添加下载按钮
            const downloadBtn = document.createElement('button');
            downloadBtn.className = 'capture-btn';
            downloadBtn.style.marginTop = '10px';
            downloadBtn.innerHTML = '<i class="fas fa-download"></i> 下载图片';
            downloadBtn.addEventListener('click', function() {
                chrome.runtime.sendMessage({
                    action: "downloadImage",
                    dataUrl: message.dataUrl,
                    format: imageFormat.value
                });
            });
            
            // 替换捕获按钮
            if (captureBtn.parentNode) {
                captureBtn.parentNode.replaceChild(downloadBtn, captureBtn);
                
                // 添加重新截图按钮
                const recaptureBtn = document.createElement('button');
                recaptureBtn.className = 'history-btn';
                recaptureBtn.style.marginTop = '10px';
                recaptureBtn.innerHTML = '<i class="fas fa-redo"></i> 重新截图';
                recaptureBtn.addEventListener('click', function() {
                    location.reload();
                });
                downloadBtn.parentNode.insertBefore(recaptureBtn, downloadBtn.nextSibling);
            }
        } else if (message.action === "elementCaptureFailed") {
            // 移除元素选择通知
            const notificationDiv = document.querySelector('.floating-notification');
            if (notificationDiv) {
                notificationDiv.remove();
            }
            
            // 隐藏元素选择状态
            elementSelectionStatus.style.display = 'none';
            
            // 恢复按钮状态
            captureBtn.innerHTML = '<i class="fas fa-camera"></i> 立即捕捉';
            captureBtn.disabled = false;
            
            // 显示错误提示
            showNotification('截图失败: ' + (message.error || '未知错误'));
            
            // 添加重试按钮
            const retryBtn = document.createElement('button');
            retryBtn.className = 'capture-btn';
            retryBtn.innerHTML = '<i class="fas fa-redo"></i> 重试截图';
            retryBtn.addEventListener('click', function() {
                location.reload();
            });
            
            // 替换捕获按钮
            if (captureBtn.parentNode) {
                captureBtn.parentNode.replaceChild(retryBtn, captureBtn);
            }
        } else if (message.action === "elementSelectionCancelled") {
            // 移除元素选择通知
            const notificationDiv = document.querySelector('.floating-notification');
            if (notificationDiv) {
                notificationDiv.remove();
            }
            
            // 隐藏元素选择状态
            elementSelectionStatus.style.display = 'none';
            
            // 恢复按钮状态
            captureBtn.innerHTML = '<i class="fas fa-camera"></i> 立即捕捉';
            captureBtn.disabled = false;
            
            showNotification('元素选择已取消');
        }
    });
    

});

