// SnapShot 选项页面脚本
document.addEventListener('DOMContentLoaded', function() {
    // 获取DOM元素
    const defaultCaptureMode = document.getElementById('defaultCaptureMode');
    const defaultImageFormat = document.getElementById('defaultImageFormat');
    const jpegQuality = document.getElementById('jpegQuality');
    const jpegQualityValue = document.getElementById('jpegQualityValue');
    const defaultAddShadow = document.getElementById('defaultAddShadow');
    const defaultTrimWhitespace = document.getElementById('defaultTrimWhitespace');
    const autoSaveCapture = document.getElementById('autoSaveCapture');
    const shortcutVisibleArea = document.getElementById('shortcutVisibleArea');
    const shortcutFullPage = document.getElementById('shortcutFullPage');
    const shortcutSelectElement = document.getElementById('shortcutSelectElement');
    const resetBtn = document.getElementById('resetBtn');
    const saveBtn = document.getElementById('saveBtn');
    
    // 快捷键模态框元素
    const shortcutModal = document.getElementById('shortcutModal');
    const shortcutDisplay = document.getElementById('shortcutDisplay');
    const cancelShortcut = document.getElementById('cancelShortcut');
    const clearShortcut = document.getElementById('clearShortcut');
    const saveShortcut = document.getElementById('saveShortcut');
    
    // 当前正在编辑的快捷键输入框
    let currentShortcutInput = null;
    let currentShortcut = '';
    
    // 默认设置
    const defaultSettings = {
        defaultCaptureMode: 'fullPage',
        defaultImageFormat: 'png',
        jpegQuality: 90,
        defaultAddShadow: true,
        defaultTrimWhitespace: false,
        autoSaveCapture: false,
        shortcutVisibleArea: '',
        shortcutFullPage: '',
        shortcutSelectElement: ''
    };
    
    // 从存储中加载设置
    function loadSettings() {
        chrome.storage.sync.get(defaultSettings, function(items) {
            defaultCaptureMode.value = items.defaultCaptureMode;
            defaultImageFormat.value = items.defaultImageFormat;
            jpegQuality.value = items.jpegQuality;
            jpegQualityValue.textContent = items.jpegQuality;
            defaultAddShadow.checked = items.defaultAddShadow;
            defaultTrimWhitespace.checked = items.defaultTrimWhitespace;
            autoSaveCapture.checked = items.autoSaveCapture;
            shortcutVisibleArea.value = items.shortcutVisibleArea;
            shortcutFullPage.value = items.shortcutFullPage;
            shortcutSelectElement.value = items.shortcutSelectElement;
        });
    }
    
    // 保存设置
    function saveSettings() {
        const settings = {
            defaultCaptureMode: defaultCaptureMode.value,
            defaultImageFormat: defaultImageFormat.value,
            jpegQuality: parseInt(jpegQuality.value),
            defaultAddShadow: defaultAddShadow.checked,
            defaultTrimWhitespace: defaultTrimWhitespace.checked,
            autoSaveCapture: autoSaveCapture.checked,
            shortcutVisibleArea: shortcutVisibleArea.value,
            shortcutFullPage: shortcutFullPage.value,
            shortcutSelectElement: shortcutSelectElement.value
        };
        
        chrome.storage.sync.set(settings, function() {
            showNotification('设置已保存');
        });
    }
    
    // 重置为默认设置
    function resetSettings() {
        if (confirm('确定要恢复默认设置吗？这将覆盖您的所有自定义设置。')) {
            chrome.storage.sync.set(defaultSettings, function() {
                loadSettings();
                showNotification('已恢复默认设置');
            });
        }
    }
    
    // 显示通知
    function showNotification(message) {
        const notification = document.createElement('div');
        notification.style.position = 'fixed';
        notification.style.bottom = '20px';
        notification.style.left = '50%';
        notification.style.transform = 'translateX(-50%)';
        notification.style.backgroundColor = '#4b7df8';
        notification.style.color = 'white';
        notification.style.padding = '12px 24px';
        notification.style.borderRadius = '10px';
        notification.style.boxShadow = '0 5px 15px rgba(0, 0, 0, 0.2)';
        notification.style.zIndex = '1000';
        notification.style.opacity = '0';
        notification.style.transition = 'opacity 0.3s';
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
    
    // 打开快捷键编辑模态框
    function openShortcutModal(inputElement) {
        currentShortcutInput = inputElement;
        currentShortcut = inputElement.value;
        shortcutDisplay.textContent = currentShortcut || '按下快捷键...';
        shortcutModal.style.display = 'flex';
    }
    
    // 关闭快捷键编辑模态框
    function closeShortcutModal() {
        shortcutModal.style.display = 'none';
        currentShortcutInput = null;
        currentShortcut = '';
    }
    
    // 初始化
    loadSettings();
    
    // 事件监听器
    jpegQuality.addEventListener('input', function() {
        jpegQualityValue.textContent = this.value;
    });
    
    saveBtn.addEventListener('click', saveSettings);
    resetBtn.addEventListener('click', resetSettings);
    
    // 快捷键编辑按钮
    document.querySelectorAll('.edit-shortcut').forEach(button => {
        button.addEventListener('click', function() {
            const inputId = this.getAttribute('data-for');
            const inputElement = document.getElementById(inputId);
            openShortcutModal(inputElement);
        });
    });
    
    // 快捷键模态框按钮
    cancelShortcut.addEventListener('click', function() {
        closeShortcutModal();
    });
    
    clearShortcut.addEventListener('click', function() {
        if (currentShortcutInput) {
            currentShortcutInput.value = '';
            shortcutDisplay.textContent = '按下快捷键...';
        }
    });
    
    saveShortcut.addEventListener('click', function() {
        closeShortcutModal();
    });
    
    // 监听键盘事件以捕获快捷键
    document.addEventListener('keydown', function(e) {
        if (shortcutModal.style.display === 'flex') {
            e.preventDefault();
            
            // 忽略单独的修饰键
            if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) {
                return;
            }
            
            let shortcut = [];
            if (e.ctrlKey) shortcut.push('Ctrl');
            if (e.altKey) shortcut.push('Alt');
            if (e.shiftKey) shortcut.push('Shift');
            if (e.metaKey) shortcut.push('Meta');
            
            shortcut.push(e.key.toUpperCase());
            const shortcutString = shortcut.join('+');
            
            shortcutDisplay.textContent = shortcutString;
            if (currentShortcutInput) {
                currentShortcutInput.value = shortcutString;
            }
        }
    });
});