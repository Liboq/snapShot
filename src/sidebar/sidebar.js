// SnapShot 侧边栏功能 - 包含历史记录
class SnapShotSidebar {
    constructor() {
        this.isExpanded = false;
        this.isCapturing = false;
        this.init();
    }

    init() {
        this.createSidebar();
        this.loadSettings();
    }

    createSidebar() {
        // 检查是否已存在侧边栏
        if (document.getElementById('snapshot-sidebar')) {
            return;
        }

        // 创建侧边栏容器
        const sidebarContainer = document.createElement('div');
        sidebarContainer.innerHTML = `
          
           <div class="snapshot-container">
             
              
            <div id="snapshot-sidebar" class="snapshot-sidebar">
            <button class="icon-btn active" id="captureVisible" title="截取可见区域">
                                📷
                            </button>
                            
                            <button class="icon-btn" id="captureElement" title="选择元素截屏">
                                ⬜
                            </button>
                            
                            <button class="icon-btn" id="downloadImages" title="批量下载图片">
                                🖼️
                            </button>
                <div class="sidebar-toggle" id="sidebarToggle">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                        <circle cx="9" cy="9" r="2"/>
                        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
                    </svg>
                        
                </div>
                 <button class="icon-btn" id="captureFullPage" title="整页截屏">
                                📄
                            </button>
                              <button class="icon-btn" id="quickSettings" title="快速设置">
                                ⚙️
                            </button>
                            <button class="icon-btn" id="showHistory" title="查看历史截图">
                                🕒
                            </button>
            </div>
           </div>
        `;

        // 添加样式
        const style = document.createElement('style');
        style.textContent = this.getCSS();
        document.head.appendChild(style);

        // 添加到页面
        const sidebarElement = sidebarContainer.firstElementChild;
        if (sidebarElement) {
            document.body.appendChild(sidebarElement);
        } else {
            console.error('无法创建sidebar元素');
            return;
        }

        // 等待DOM更新后再获取元素引用
        setTimeout(() => {
            this.sidebar = document.getElementById('snapshot-sidebar');
            this.btns = document.getElementsByClassName('icon-btn');
            this.sidebarToggle = document.getElementById('sidebarToggle');
            
            // 验证元素是否存在
            if (!this.sidebar) {
                console.error('无法找到sidebar元素');
                return;
            }
            if (!this.sidebarToggle) {
                console.error('无法找到sidebarToggle元素');
                return;
            }
            if (this.btns.length === 0) {
                console.error('无法找到按钮元素');
                return;
            }
            
            // 绑定事件
            this.bindEvents();
        }, 100);
    }

    bindEvents() {
        // 安全检查：确保所有必要的元素都存在
        if (!this.sidebarToggle || !this.sidebar || !this.btns || this.btns.length === 0) {
            console.error('Sidebar元素未正确初始化，无法绑定事件');
            return;
        }
        
        // 切换侧边栏
        this.sidebarToggle.addEventListener('mouseenter', () => {
             for (let i = 0; i < this.btns.length; i++) {
    this.btns[i].style.visibility = "visible";
}
        });
        this.sidebar.addEventListener('mouseleave', () => {
             for (let i = 0; i < this.btns.length; i++) {
    this.btns[i].style.visibility = "hidden";
}
        });

        // 历史记录按钮事件
        const historyBtn = document.getElementById('showHistory');
        if (historyBtn) {
            historyBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('历史记录按钮被点击');
                this.showHistory();
            });
        }

        // Tab按钮事件
        const captureVisibleBtn = document.getElementById('captureVisible');
        if (captureVisibleBtn) {
            captureVisibleBtn.addEventListener('click', () => {
                this.setActiveTab('captureVisible');
                this.captureVisible();
            });
        }

        const captureElementBtn = document.getElementById('captureElement');
        if (captureElementBtn) {
            captureElementBtn.addEventListener('click', () => {
                this.setActiveTab('captureElement');
                this.captureElement();
            });
        }

        const downloadImagesBtn = document.getElementById('downloadImages');
        if (downloadImagesBtn) {
            downloadImagesBtn.addEventListener('click', () => {
                this.setActiveTab('downloadImages');
                this.downloadImages();
            });
        }

        const captureFullPageBtn = document.getElementById('captureFullPage');
        if (captureFullPageBtn) {
            captureFullPageBtn.addEventListener('click', () => {
                this.setActiveTab('captureFullPage');
                this.captureFullPage();
            });
        }

        // 快速设置
        const quickSettingsBtn = document.getElementById('quickSettings');
        if (quickSettingsBtn) {
            quickSettingsBtn.addEventListener('click', () => {
                this.openSettings();
            });
        }

        // 点击外部关闭
        document.addEventListener('click', (e) => {
            if (!this.sidebar.contains(e.target) && this.isExpanded) {
                this.closeSidebar();
            }
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if (e.altKey && e.shiftKey) {
                switch (e.key) {
                    case 'V':
                        e.preventDefault();
                        this.captureVisible();
                        break;
                    case 'E':
                        e.preventDefault();
                        this.captureElement();
                        break;
                    case 'F':
                        e.preventDefault();
                        this.captureFullPage();
                        break;
                    case 'H':
                        e.preventDefault();
                        this.showHistory();
                        break;
                }
            }
        });
    }

    toggleSidebar() {
        this.isExpanded = !this.isExpanded;
        if (this.isExpanded) {
            
for (let i = 0; i < this.btns.length; i++) {
    this.btns[i].style.visibility = "visible";
}

        } else {
            for (let i = 0; i < this.btns.length; i++) {
    this.btns[i].style.visibility = "hidden";
}
        }
    }

    closeSidebar() {
        this.isExpanded = false;
        this.sidebar.classList.remove('expanded');
    }

    // 设置活动tab
    setActiveTab(activeTabId) {
        // 移除所有tab的active类
        document.querySelectorAll('.icon-btn').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // 为当前tab添加active类
        document.getElementById(activeTabId).classList.add('active');
    }

    // 显示历史记录
    showHistory() {
        console.log('showHistory方法被调用');
        this.createHistoryModal();
    }

    // 创建历史记录模态框
    createHistoryModal() {
        console.log('createHistoryModal方法被调用');
        // 检查是否已存在
        let existingModal = document.getElementById('snapshot-history-modal');
        if (existingModal) {
            console.log('历史记录模态框已存在，显示它');
            existingModal.style.display = 'flex';
            this.loadHistoryData();
            return;
        }

        console.log('创建新的历史记录模态框');

        const modal = document.createElement('div');
        modal.id = 'snapshot-history-modal';
        modal.innerHTML = `
            <div class="history-modal-overlay">
                <div class="history-modal-content">
                    <div class="history-modal-header">
                        <h2>📸 截图历史</h2>
                        <button class="history-close-btn" id="closeHistoryModal">×</button>
                    </div>
                    <div class="history-modal-body">
                        <div class="history-grid" id="historyGrid">
                            <div class="history-loading">
                                <div class="loading-spinner"></div>
                                <p>加载历史截图中...</p>
                            </div>
                        </div>
                    </div>
                    <div class="history-modal-footer">
                        <button class="history-btn secondary" id="clearHistory">清空历史</button>
                        <button class="history-btn primary" id="closeHistoryModal2">关闭</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.addHistoryModalStyles();
        this.bindHistoryEvents();
        this.loadHistoryData();
    }

    // 绑定历史记录事件
    bindHistoryEvents() {
        const modal = document.getElementById('snapshot-history-modal');

        // 关闭按钮
        modal.querySelectorAll('#closeHistoryModal, #closeHistoryModal2').forEach(btn => {
            btn.addEventListener('click', () => {
                modal.style.display = 'none';
            });
        });

        // 点击遮罩关闭
        modal.querySelector('.history-modal-overlay').addEventListener('click', (e) => {
            if (e.target.classList.contains('history-modal-overlay')) {
                modal.style.display = 'none';
            }
        });

        // 清空历史
        modal.querySelector('#clearHistory').addEventListener('click', () => {
            this.clearHistoryData();
        });
    }

    // 加载历史数据
    loadHistoryData() {
        chrome.storage.local.get(['screenshotHistory'], (result) => {
            const history = result.screenshotHistory || [];
            this.renderHistoryGrid(history);
        });
    }

    // 渲染历史网格
    renderHistoryGrid(history) {
        const grid = document.getElementById('historyGrid');

        if (history.length === 0) {
            grid.innerHTML = `
                <div class="history-empty">
                    <div class="empty-icon">📷</div>
                    <h3>暂无历史截图</h3>
                    <p>开始截图后，历史记录将显示在这里</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = history.map((item, index) => `
            <div class="history-item" data-index="${index}">
                <div class="history-image-container">
                    <img src="${item.dataUrl}" alt="截图 ${index + 1}" class="history-image">
                    <div class="history-overlay">
                        <button class="history-action-btn preview-btn" data-index="${index}" title="预览">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                                <circle cx="12" cy="12" r="3"/>
                            </svg>
                        </button>
                        <button class="history-action-btn copy-btn" data-index="${index}" title="复制到剪切板">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                            </svg>
                        </button>
                        <button class="history-action-btn download-btn" data-index="${index}" title="下载">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7,10 12,15 17,10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="history-info">
                    <div class="history-type">${this.getTypeDisplayName(item.type)}</div>
                    <div class="history-time">${new Date(item.timestamp).toLocaleString()}</div>
                </div>
            </div>
        `).join('');

        // 绑定操作按钮事件
        this.bindHistoryItemEvents();
    }

    // 获取类型显示名称
    getTypeDisplayName(type) {
        const typeMap = {
            'visible': '可见区域',
            'element': '元素选择',
            'fullpage': '整页截图',
            'screenshot': '截图'
        };
        return typeMap[type] || '截图';
    }

    // 绑定历史项目事件
    bindHistoryItemEvents() {
        const grid = document.getElementById('historyGrid');

        // 预览按钮
        grid.querySelectorAll('.preview-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                this.previewImage(index);
            });
        });

        // 复制按钮
        grid.querySelectorAll('.copy-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                this.copyToClipboard(index);
            });
        });

        // 下载按钮
        grid.querySelectorAll('.download-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const index = parseInt(btn.dataset.index);
                this.downloadHistoryImage(index);
            });
        });
    }

    // 预览图片
    previewImage(index) {
        chrome.storage.local.get(['screenshotHistory'], (result) => {
            const history = result.screenshotHistory || [];
            const item = history[index];
            if (!item) return;

            this.createImagePreviewModal(item);
        });
    }

    // 创建图片预览模态框
    createImagePreviewModal(item) {
        let existingPreview = document.getElementById('image-preview-modal');
        if (existingPreview) {
            existingPreview.remove();
        }

        const modal = document.createElement('div');
        modal.id = 'image-preview-modal';
        modal.innerHTML = `
            <div class="preview-modal-overlay">
                <div class="preview-modal-content">
                    <div class="preview-header">
                        <h3>${this.getTypeDisplayName(item.type)} - ${new Date(item.timestamp).toLocaleString()}</h3>
                        <button class="preview-close-btn">×</button>
                    </div>
                    <div class="preview-body">
                        <img src="${item.dataUrl}" alt="预览图片" class="preview-image">
                    </div>
                    <div class="preview-footer">
                        <button class="preview-btn-action copy" data-action="copy">复制到剪切板</button>
                        <button class="preview-btn-action download" data-action="download">下载图片</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
        this.addPreviewModalStyles();

        // 绑定事件
        modal.querySelector('.preview-close-btn').addEventListener('click', () => {
            modal.remove();
        });

        modal.querySelector('.preview-modal-overlay').addEventListener('click', (e) => {
            if (e.target.classList.contains('preview-modal-overlay')) {
                modal.remove();
            }
        });

        modal.querySelector('[data-action="copy"]').addEventListener('click', () => {
            this.copyImageToClipboard(item.dataUrl);
        });

        modal.querySelector('[data-action="download"]').addEventListener('click', () => {
            this.downloadImage(item.dataUrl, item.filename || 'screenshot.png');
        });
    }

    // 复制到剪切板
    copyToClipboard(index) {
        chrome.storage.local.get(['screenshotHistory'], (result) => {
            const history = result.screenshotHistory || [];
            const item = history[index];
            if (!item) return;

            this.copyImageToClipboard(item.dataUrl);
        });
    }

    // 复制图片到剪切板
    copyImageToClipboard(dataUrl) {
        // 创建canvas来处理图片
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            canvas.toBlob((blob) => {
                const item = new ClipboardItem({ 'image/png': blob });
                navigator.clipboard.write([item]).then(() => {
                    this.showNotification('图片已复制到剪切板', 'success');
                }).catch(() => {
                    this.showNotification('复制失败，请手动保存', 'error');
                });
            });
        };
        img.src = dataUrl;
    }

    // 下载历史图片
    downloadHistoryImage(index) {
        chrome.storage.local.get(['screenshotHistory'], (result) => {
            const history = result.screenshotHistory || [];
            const item = history[index];
            if (!item) return;

            this.downloadImage(item.dataUrl, item.filename || 'screenshot.png');
        });
    }

    // 下载图片
    downloadImage(dataUrl, filename) {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        this.showNotification('图片下载已开始', 'success');
    }

    // 清空历史数据
    clearHistoryData() {
        if (confirm('确定要清空所有历史截图吗？此操作不可恢复。')) {
            chrome.storage.local.set({ screenshotHistory: [] }, () => {
                this.loadHistoryData();
                this.showNotification('历史记录已清空', 'success');
            });
        }
    }

    // 保存截图到历史
    saveToHistory(dataUrl, type, filename) {
        const historyItem = {
            dataUrl: dataUrl,
            type: type,
            filename: filename,
            timestamp: Date.now()
        };

        chrome.storage.local.get(['screenshotHistory'], (result) => {
            const history = result.screenshotHistory || [];
            history.unshift(historyItem); // 添加到开头

            // 限制历史记录数量（最多50张）
            if (history.length > 50) {
                history.splice(50);
            }

            chrome.storage.local.set({ screenshotHistory: history });
        });
    }

    // 截取可见区域
    captureVisible() {
        if (this.isCapturing) return;
        this.isCapturing = true;
        this.closeSidebar();

        // 发送消息给background script，直接下载
        chrome.runtime.sendMessage({
            type: 'CAPTURE_VISIBLE_TAB',
            directDownload: true
        }, (response) => {
            this.isCapturing = false;
            if (response && response.success) {
                this.showCaptureSuccess('可见区域截图已保存');
            } else {
                this.showCaptureError('可见区域截图失败');
            }
        });
    }

    // 选择元素截屏
    captureElement() {
        if (this.isCapturing) return;
        this.isCapturing = true;
        this.closeSidebar();

        // 启动元素选择模式，设置直接下载
        chrome.runtime.sendMessage({
            type: 'START_ELEMENT_SELECTION',
            directDownload: true
        }, (response) => {
            this.isCapturing = false;
            if (response && response.success) {
                this.showCaptureSuccess('元素截图已保存');
            } else {
                this.showCaptureError('元素截图失败');
            }
        });
    }

    // 整页截屏
    captureFullPage() {
        if (this.isCapturing) return;
        this.isCapturing = true;
        this.closeSidebar();

        // 显示处理中提示
        this.showNotification('正在生成整页截图，请稍候...', 'info', 0);

        // 发送消息给background script，直接下载
        chrome.runtime.sendMessage({
            type: 'CAPTURE_FULL_PAGE',
            directDownload: true
        }, (response) => {
            this.isCapturing = false;
            // 清除处理中提示
            this.clearNotifications();

            if (response && response.success) {
                this.showCaptureSuccess('整页截图已保存');
            } else {
                this.showCaptureError('整页截图失败');
            }
        });
    }

    // 批量下载图片
    downloadImages() {
        if (this.isCapturing) return;
        this.isCapturing = true;
        this.closeSidebar();

        // 显示处理中提示
        this.showNotification('请选择要下载图片的区域...', 'info', 0);

        // 启动元素选择模式，用于批量下载图片
        chrome.runtime.sendMessage({
            type: 'START_IMAGE_DOWNLOAD_SELECTION'
        }, (response) => {
            this.isCapturing = false;
            // 清除处理中提示
            this.clearNotifications();

            if (response && response.success) {
                this.showNotification('图片下载选择模式已启动', 'success', 2000);
            } else {
                this.showNotification('启动图片下载模式失败', 'error', 3000);
            }
        });
    }

    // 显示截图成功消息
    showCaptureSuccess(message) {
        this.showNotification(message, 'success', 3000);
    }

    // 显示截图错误消息
    showCaptureError(message) {
        this.showNotification(message, 'error', 5000);
    }

    // 显示通知
    showNotification(message, type = 'info', duration = 3000) {
        // 移除现有通知
        this.clearNotifications();

        const notification = document.createElement('div');
        notification.className = `sidebar-notification ${type}`;
        notification.textContent = message;

        // 添加到sidebar
        this.sidebar.appendChild(notification);

        // 自动移除
        if (duration > 0) {
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, duration);
        }
    }

    // 清除通知
    clearNotifications() {
        const notifications = this.sidebar.querySelectorAll('.sidebar-notification');
        notifications.forEach(notification => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        });
    }

    // 打开设置
    openSettings() {
        chrome.runtime.sendMessage({
            type: 'OPEN_OPTIONS'
        });
    }

    // 加载设置
    loadSettings() {
        chrome.storage.sync.get(['sidebarEnabled'], (result) => {
            if (result.sidebarEnabled === false) {
                this.sidebar.style.display = 'none';
            }
        });
    }

    // 添加历史记录模态框样式
    addHistoryModalStyles() {
        if (document.getElementById('history-modal-styles')) return;

        const style = document.createElement('style');
        style.id = 'history-modal-styles';
        style.textContent = `
            #snapshot-history-modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 10000;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .history-modal-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.8);
                backdrop-filter: blur(10px);
            }

            .history-modal-content {
                position: relative;
                width: 90%;
                max-width: 1200px;
                height: 80%;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                border-radius: 20px;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .history-modal-header {
                padding: 20px 30px;
                background: rgba(255, 255, 255, 0.1);
                backdrop-filter: blur(10px);
                border-bottom: 1px solid rgba(255, 255, 255, 0.2);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .history-modal-header h2 {
                margin: 0;
                color: white;
                font-size: 24px;
                font-weight: 600;
            }

            .history-close-btn {
                width: 32px;
                height: 32px;
                border: none;
                background: rgba(255, 255, 255, 0.2);
                color: white;
                border-radius: 50%;
                cursor: pointer;
                font-size: 18px;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
            }

            .history-close-btn:hover {
                background: rgba(255, 255, 255, 0.3);
                transform: scale(1.1);
            }

            .history-modal-body {
                flex: 1;
                padding: 20px;
                overflow-y: auto;
            }

            .history-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
                gap: 20px;
            }

            .history-loading {
                grid-column: 1 / -1;
                text-align: center;
                padding: 60px 20px;
                color: white;
            }

            .loading-spinner {
                width: 40px;
                height: 40px;
                border: 3px solid rgba(255, 255, 255, 0.3);
                border-top: 3px solid white;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin: 0 auto 20px;
            }

            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }

            .history-empty {
                grid-column: 1 / -1;
                text-align: center;
                padding: 60px 20px;
                color: white;
            }

            .empty-icon {
                font-size: 48px;
                margin-bottom: 20px;
            }

            .history-empty h3 {
                margin: 0 0 10px 0;
                font-size: 20px;
            }

            .history-empty p {
                margin: 0;
                opacity: 0.8;
            }

            .history-item {
                background: rgba(255, 255, 255, 0.1);
                border-radius: 12px;
                overflow: hidden;
                transition: all 0.3s ease;
                border: 1px solid rgba(255, 255, 255, 0.2);
            }

            .history-item:hover {
                transform: translateY(-5px);
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            }

            .history-image-container {
                position: relative;
                aspect-ratio: 16/9;
                overflow: hidden;
            }

            .history-image {
                width: 100%;
                height: 100%;
                object-fit: cover;
                transition: transform 0.3s ease;
            }

            .history-item:hover .history-image {
                transform: scale(1.05);
            }

            .history-overlay {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.7);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 10px;
                opacity: 0;
                transition: opacity 0.3s ease;
            }

            .history-item:hover .history-overlay {
                opacity: 1;
            }

            .history-action-btn {
                width: 36px;
                height: 36px;
                border: none;
                background: rgba(255, 255, 255, 0.9);
                border-radius: 50%;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
                color: #333;
            }

            .history-action-btn:hover {
                background: white;
                transform: scale(1.1);
            }

            .history-info {
                padding: 12px;
                color: white;
            }

            .history-type {
                font-weight: 600;
                font-size: 14px;
                margin-bottom: 4px;
            }

            .history-time {
                font-size: 12px;
                opacity: 0.8;
            }

            .history-modal-footer {
                padding: 20px 30px;
                background: rgba(255, 255, 255, 0.1);
                backdrop-filter: blur(10px);
                border-top: 1px solid rgba(255, 255, 255, 0.2);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .history-btn {
                padding: 10px 20px;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                font-weight: 600;
                transition: all 0.2s ease;
            }

            .history-btn.primary {
                background: rgba(255, 255, 255, 0.9);
                color: #333;
            }

            .history-btn.primary:hover {
                background: white;
                transform: translateY(-2px);
            }

            .history-btn.secondary {
                background: rgba(255, 255, 255, 0.2);
                color: white;
                border: 1px solid rgba(255, 255, 255, 0.3);
            }

            .history-btn.secondary:hover {
                background: rgba(255, 255, 255, 0.3);
                transform: translateY(-2px);
            }
        `;
        document.head.appendChild(style);
    }

    // 添加预览模态框样式
    addPreviewModalStyles() {
        if (document.getElementById('preview-modal-styles')) return;

        const style = document.createElement('style');
        style.id = 'preview-modal-styles';
        style.textContent = `
            #image-preview-modal {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                z-index: 10001;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .preview-modal-overlay {
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.9);
                backdrop-filter: blur(10px);
            }

            .preview-modal-content {
                position: relative;
                width: 90%;
                height: 90%;
                max-width: 1000px;
                background: white;
                border-radius: 20px;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }

            .preview-header {
                padding: 20px 30px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .preview-header h3 {
                margin: 0;
                font-size: 18px;
                font-weight: 600;
            }

            .preview-close-btn {
                width: 32px;
                height: 32px;
                border: none;
                background: rgba(255, 255, 255, 0.2);
                color: white;
                border-radius: 50%;
                cursor: pointer;
                font-size: 18px;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
            }

            .preview-close-btn:hover {
                background: rgba(255, 255, 255, 0.3);
                transform: scale(1.1);
            }

            .preview-body {
                flex: 1;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                overflow: hidden;
            }

            .preview-image {
                max-width: 100%;
                max-height: 100%;
                object-fit: contain;
                border-radius: 8px;
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
            }

            .preview-footer {
                padding: 20px 30px;
                background: #f8f9fa;
                display: flex;
                justify-content: center;
                gap: 15px;
            }

            .preview-btn-action {
                padding: 12px 24px;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                font-weight: 600;
                transition: all 0.2s ease;
            }

            .preview-btn-action.copy {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
            }

            .preview-btn-action.copy:hover {
                transform: translateY(-2px);
                box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
            }

            .preview-btn-action.download {
                background: #28a745;
                color: white;
            }

            .preview-btn-action.download:hover {
                background: #218838;
                transform: translateY(-2px);
                box-shadow: 0 5px 15px rgba(40, 167, 69, 0.4);
            }
        `;
        document.head.appendChild(style);
    }

    getCSS() {
        return `
        button{
        margin-left: 0 !important;
        }
            button+button{
            margin-left: 0 !important;
            }
            .snapshot-sidebar {
                display:flex;
                flex-direction: column;
                align-items: center;
                gap: 5px;
            }

            .sidebar-toggle {
                width: 32px;
                height: 32px;
                background: linear-gradient(135deg, #ffffff 0%, #ddffff 100%);
                border-radius: 12px 0  0 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                box-shadow: 2px 0 10px rgba(0, 0, 0, 0.1);
                transition: all 0.3s ease;
                color: #333;
            }

            .sidebar-toggle:hover {
                transform: scale(1.25);
                box-shadow: 5px 0 20px rgba(0, 0, 0, 0.2);
            }

            .sidebar-content {
                position: absolute;
                transform: translateY(-50%);
                width:72px;
                background: rgba(255, 255, 255, 0.95);
                backdrop-filter: blur(20px);
                border-radius: 16px;
                box-shadow: -5px 0 30px rgba(0, 0, 0, 0.1);
                transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                border: 1px solid rgba(255, 255, 255, 0.2);
                display: flex;
                flex-direction: column;
            }
            .snapshot-container{
                position: fixed;
                top: 50%;
                right: 0;
                transform: translateY(-50%);
                z-index: 999999;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .snapshot-sidebar .expanded .sidebar-content {
                visibility: visible;
            }

            .sidebar-header {
                padding: 20px 20px 16px;
                border-bottom: 1px solid rgba(0, 0, 0, 0.1);
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .sidebar-title {
                font-size: 18px;
                font-weight: 700;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                -webkit-background-clip: text;
                -webkit-text-fill-color: transparent;
                background-clip: text;
            }

            .close-btn {
                width: 24px;
                height: 24px;
                border: none;
                background: none;
                font-size: 18px;
                color: #666;
                cursor: pointer;
                border-radius: 4px;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.2s ease;
            }

            .close-btn:hover {
                background: rgba(0, 0, 0, 0.1);
                color: #333;
            }

            .sidebar-body {
                display: flex;
                padding: 16px 12px;
                gap: 16px;
                flex: 1;
            }

            .sidebar-tabs {
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .tab-btn {
                width: 100%;
                height: 48px;
                border: none;
                background: rgba(255, 255, 255, 0.8);
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.3s ease;
                font-size: 20px;
                color: #333;
                border: 1px solid rgba(0, 0, 0, 0.1);
                box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .tab-btn:hover {
                background: linear-gradient(135deg, #ffffff 0%, #dddddd 100%);
                color: #000000;
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
            }

            .icon-btn.active {
                color: red;
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
            }

            .sidebar-icons {
                display: flex;
                flex-direction: column;
                gap: 8px;
                align-items: center;
            }
            
            .icon-btn {
                visibility: hidden;
                width: 32px;
                height: 32px;
                border: none;
                background: rgba(255, 255, 255, 0.8);
                border-radius: 12px;
                cursor: pointer;
                transition: all 0.1s ease;
                font-size: 18px;
                color: #333;
                border: 1px solid rgba(0, 0, 0, 0.1);
                box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .icon-btn:hover {
                background: rgba(102, 126, 234, 0.1);
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.2);
            }

            .icon-btn#showHistory:hover {
                background: rgba(255, 107, 107, 0.1);
                box-shadow: 0 4px 12px rgba(255, 107, 107, 0.2);
            }



            .sidebar-btn svg {
                flex-shrink: 0;
            }

            .sidebar-btn span {
                font-weight: 500;
            }



            .sidebar-notification {
                position: fixed;
                top: 50px;
                right:50%
                transform: translateY(-50%);
                padding: 12px 16px;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                text-align: center;
                animation: slideUp 0.3s ease;
                z-index: 1000;
            }

            .sidebar-notification.success {
                background: #d4edda;
                color: #155724;
                border: 1px solid #c3e6cb;
            }

            .sidebar-notification.error {
                background: #f8d7da;
                color: #721c24;
                border: 1px solid #f5c6cb;
            }

            .sidebar-notification.info {
                background: #d1ecf1;
                color: #0c5460;
                border: 1px solid #bee5eb;
            }

            @keyframes slideUp {
                from {
                    transform: translateY(50px);
                    opacity: 0;
                }
                to {
                    transform: translateY(0);
                    opacity: 1;
                }
            }

        
        `;
    }
}

// 初始化侧边栏
if (typeof window !== 'undefined' && !window.snapShotSidebar) {
    window.snapShotSidebar = new SnapShotSidebar();
    // 监听历史更新事件，若面板存在则刷新
    try {
      if (chrome && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((msg) => {
          if (msg && msg.action === 'HISTORY_UPDATED') {
            try {
              const modal = document.getElementById('snapshot-history-modal');
              if (modal) {
                window.snapShotSidebar.loadHistoryData();
              }
            } catch (_) {}
          }
        });
      }
    } catch (_) {}
}