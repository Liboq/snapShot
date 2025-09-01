class ImageEditor {
    constructor() {
        this.imageCanvas = document.getElementById('imageCanvas');
        this.drawingCanvas = document.getElementById('drawingCanvas');
        this.imageCtx = this.imageCanvas.getContext('2d');
        this.drawingCtx = this.drawingCanvas.getContext('2d');
        
        this.currentTool = 'select';
        this.isDrawing = false;
        this.startX = 0;
        this.startY = 0;
        this.currentColor = '#ff0000';
        this.currentSize = 3;
        
        this.history = [];
        this.historyStep = -1;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadImage();
        this.saveState();
    }

    setupEventListeners() {
        // 工具按钮
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentTool = btn.dataset.tool;
                this.updateCursor();
            });
        });

        // 颜色选择器
        const colorPicker = document.getElementById('colorPicker');
        const colorPreview = document.querySelector('.color-preview');
        colorPicker.addEventListener('change', (e) => {
            this.currentColor = e.target.value;
            colorPreview.style.background = this.currentColor;
        });

        // 画笔大小
        const brushSize = document.getElementById('brushSize');
        const sizeValue = document.getElementById('sizeValue');
        brushSize.addEventListener('input', (e) => {
            this.currentSize = parseInt(e.target.value);
            sizeValue.textContent = this.currentSize;
        });

        // 画布事件
        this.drawingCanvas.addEventListener('mousedown', this.startDrawing.bind(this));
        this.drawingCanvas.addEventListener('mousemove', this.draw.bind(this));
        this.drawingCanvas.addEventListener('mouseup', this.stopDrawing.bind(this));
        this.drawingCanvas.addEventListener('mouseout', this.stopDrawing.bind(this));

        // 触摸事件支持
        this.drawingCanvas.addEventListener('touchstart', this.handleTouch.bind(this));
        this.drawingCanvas.addEventListener('touchmove', this.handleTouch.bind(this));
        this.drawingCanvas.addEventListener('touchend', this.stopDrawing.bind(this));

        // 操作按钮
        document.getElementById('undoBtn').addEventListener('click', this.undo.bind(this));
        document.getElementById('redoBtn').addEventListener('click', this.redo.bind(this));
        document.getElementById('clearBtn').addEventListener('click', this.clearCanvas.bind(this));
        document.getElementById('saveBtn').addEventListener('click', this.saveImage.bind(this));
        document.getElementById('closeBtn').addEventListener('click', this.closeEditor.bind(this));

        // 文字工具
        document.getElementById('confirmText').addEventListener('click', this.confirmText.bind(this));
        document.getElementById('cancelText').addEventListener('click', this.cancelText.bind(this));

        // 键盘快捷键
        document.addEventListener('keydown', this.handleKeyboard.bind(this));
    }

    async loadImage() {
        try {
            // 从URL参数获取图片数据
            const urlParams = new URLSearchParams(window.location.search);
            const imageData = urlParams.get('image');
            
            if (imageData) {
                const img = new Image();
                img.onload = () => {
                    this.resizeCanvas(img.width, img.height);
                    this.imageCtx.drawImage(img, 0, 0);
                    this.saveState();
                };
                img.src = imageData;
            } else {
                // 从Chrome存储获取最新截图
                const result = await chrome.storage.local.get(['latestScreenshot']);
                if (result.latestScreenshot) {
                    const img = new Image();
                    img.onload = () => {
                        this.resizeCanvas(img.width, img.height);
                        this.imageCtx.drawImage(img, 0, 0);
                        this.saveState();
                    };
                    img.src = result.latestScreenshot;
                }
            }
        } catch (error) {
            console.error('加载图片失败:', error);
        }
    }

    resizeCanvas(width, height) {
        // 设置画布大小
        this.imageCanvas.width = width;
        this.imageCanvas.height = height;
        this.drawingCanvas.width = width;
        this.drawingCanvas.height = height;

        // 设置画布样式
        const maxWidth = window.innerWidth - 100;
        const maxHeight = window.innerHeight - 150;
        
        let displayWidth = width;
        let displayHeight = height;
        
        if (width > maxWidth || height > maxHeight) {
            const scale = Math.min(maxWidth / width, maxHeight / height);
            displayWidth = width * scale;
            displayHeight = height * scale;
        }

        this.imageCanvas.style.width = displayWidth + 'px';
        this.imageCanvas.style.height = displayHeight + 'px';
        this.drawingCanvas.style.width = displayWidth + 'px';
        this.drawingCanvas.style.height = displayHeight + 'px';
    }

    updateCursor() {
        const cursors = {
            select: 'default',
            pen: 'crosshair',
            highlighter: 'crosshair',
            text: 'text',
            arrow: 'crosshair',
            rectangle: 'crosshair',
            circle: 'crosshair'
        };
        this.drawingCanvas.style.cursor = cursors[this.currentTool] || 'crosshair';
    }

    getMousePos(e) {
        const rect = this.drawingCanvas.getBoundingClientRect();
        const scaleX = this.drawingCanvas.width / rect.width;
        const scaleY = this.drawingCanvas.height / rect.height;
        
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY
        };
    }

    startDrawing(e) {
        if (this.currentTool === 'select') return;
        
        this.isDrawing = true;
        const pos = this.getMousePos(e);
        this.startX = pos.x;
        this.startY = pos.y;

        if (this.currentTool === 'text') {
            this.showTextInput(e.clientX, e.clientY);
            return;
        }

        this.drawingCtx.beginPath();
        this.drawingCtx.moveTo(pos.x, pos.y);
        
        // 设置绘图样式
        this.setDrawingStyle();
    }

    draw(e) {
        if (!this.isDrawing || this.currentTool === 'select' || this.currentTool === 'text') return;

        const pos = this.getMousePos(e);

        if (this.currentTool === 'pen' || this.currentTool === 'highlighter') {
            this.drawingCtx.lineTo(pos.x, pos.y);
            this.drawingCtx.stroke();
        } else if (this.currentTool === 'rectangle' || this.currentTool === 'circle' || this.currentTool === 'arrow') {
            // 清除临时绘制
            this.redrawCanvas();
            this.drawShape(this.startX, this.startY, pos.x, pos.y);
        }
    }

    stopDrawing() {
        if (this.isDrawing) {
            this.isDrawing = false;
            this.mergeCanvases();
            this.saveState();
        }
    }

    setDrawingStyle() {
        this.drawingCtx.strokeStyle = this.currentColor;
        this.drawingCtx.fillStyle = this.currentColor;
        this.drawingCtx.lineWidth = this.currentSize;
        this.drawingCtx.lineCap = 'round';
        this.drawingCtx.lineJoin = 'round';

        if (this.currentTool === 'highlighter') {
            this.drawingCtx.globalAlpha = 0.3;
            this.drawingCtx.lineWidth = this.currentSize * 3;
        } else {
            this.drawingCtx.globalAlpha = 1;
        }
    }

    drawShape(startX, startY, endX, endY) {
        this.setDrawingStyle();
        this.drawingCtx.beginPath();

        switch (this.currentTool) {
            case 'rectangle':
                const width = endX - startX;
                const height = endY - startY;
                this.drawingCtx.rect(startX, startY, width, height);
                this.drawingCtx.stroke();
                break;

            case 'circle':
                const radius = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
                this.drawingCtx.arc(startX, startY, radius, 0, 2 * Math.PI);
                this.drawingCtx.stroke();
                break;

            case 'arrow':
                this.drawArrow(startX, startY, endX, endY);
                break;
        }
    }

    drawArrow(startX, startY, endX, endY) {
        const headLength = 20;
        const angle = Math.atan2(endY - startY, endX - startX);

        // 绘制箭头线
        this.drawingCtx.moveTo(startX, startY);
        this.drawingCtx.lineTo(endX, endY);
        this.drawingCtx.stroke();

        // 绘制箭头头部
        this.drawingCtx.beginPath();
        this.drawingCtx.moveTo(endX, endY);
        this.drawingCtx.lineTo(
            endX - headLength * Math.cos(angle - Math.PI / 6),
            endY - headLength * Math.sin(angle - Math.PI / 6)
        );
        this.drawingCtx.moveTo(endX, endY);
        this.drawingCtx.lineTo(
            endX - headLength * Math.cos(angle + Math.PI / 6),
            endY - headLength * Math.sin(angle + Math.PI / 6)
        );
        this.drawingCtx.stroke();
    }

    showTextInput(x, y) {
        const textInput = document.getElementById('textInput');
        const textField = document.getElementById('textInputField');
        
        textInput.style.display = 'block';
        textInput.style.left = x + 'px';
        textInput.style.top = y + 'px';
        
        textField.focus();
        textField.value = '';
        
        this.textX = this.startX;
        this.textY = this.startY;
    }

    confirmText() {
        const textField = document.getElementById('textInputField');
        const fontFamily = document.getElementById('fontFamily').value;
        const fontSize = document.getElementById('fontSize').value;
        
        if (textField.value.trim()) {
            this.drawingCtx.font = `${fontSize}px ${fontFamily}`;
            this.drawingCtx.fillStyle = this.currentColor;
            this.drawingCtx.fillText(textField.value, this.textX, this.textY);
            
            this.mergeCanvases();
            this.saveState();
        }
        
        this.cancelText();
    }

    cancelText() {
        document.getElementById('textInput').style.display = 'none';
    }

    mergeCanvases() {
        // 将绘图画布合并到图像画布
        this.imageCtx.drawImage(this.drawingCanvas, 0, 0);
        this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
    }

    redrawCanvas() {
        // 重新绘制画布（用于实时预览）
        this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
    }

    saveState() {
        this.historyStep++;
        if (this.historyStep < this.history.length) {
            this.history.length = this.historyStep;
        }
        this.history.push(this.imageCanvas.toDataURL());
    }

    undo() {
        if (this.historyStep > 0) {
            this.historyStep--;
            this.restoreState();
        }
    }

    redo() {
        if (this.historyStep < this.history.length - 1) {
            this.historyStep++;
            this.restoreState();
        }
    }

    restoreState() {
        const img = new Image();
        img.onload = () => {
            this.imageCtx.clearRect(0, 0, this.imageCanvas.width, this.imageCanvas.height);
            this.imageCtx.drawImage(img, 0, 0);
        };
        img.src = this.history[this.historyStep];
    }

    clearCanvas() {
        if (confirm('确定要清除所有编辑内容吗？')) {
            this.imageCtx.clearRect(0, 0, this.imageCanvas.width, this.imageCanvas.height);
            this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
            this.loadImage(); // 重新加载原始图片
        }
    }

    async saveImage() {
        try {
            // 创建最终图像
            const finalCanvas = document.createElement('canvas');
            const finalCtx = finalCanvas.getContext('2d');
            
            finalCanvas.width = this.imageCanvas.width;
            finalCanvas.height = this.imageCanvas.height;
            
            // 绘制图像和编辑内容
            finalCtx.drawImage(this.imageCanvas, 0, 0);
            finalCtx.drawImage(this.drawingCanvas, 0, 0);
            
            // 转换为blob并下载
            finalCanvas.toBlob((blob) => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `snapshot-edited-${Date.now()}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 'image/png');
            
            // 显示保存成功提示
            this.showNotification('图片已保存到下载文件夹');
            
        } catch (error) {
            console.error('保存图片失败:', error);
            this.showNotification('保存失败，请重试', 'error');
        }
    }

    closeEditor() {
        if (confirm('确定要关闭编辑器吗？未保存的更改将丢失。')) {
            window.close();
        }
    }

    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#dc3545' : '#28a745'};
            color: white;
            padding: 12px 20px;
            border-radius: 6px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 10000;
            animation: slideIn 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 3000);
    }

    handleTouch(e) {
        e.preventDefault();
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent(e.type === 'touchstart' ? 'mousedown' : 
                                        e.type === 'touchmove' ? 'mousemove' : 'mouseup', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        this.drawingCanvas.dispatchEvent(mouseEvent);
    }

    handleKeyboard(e) {
        if (e.ctrlKey || e.metaKey) {
            switch (e.key) {
                case 'z':
                    e.preventDefault();
                    if (e.shiftKey) {
                        this.redo();
                    } else {
                        this.undo();
                    }
                    break;
                case 's':
                    e.preventDefault();
                    this.saveImage();
                    break;
            }
        }
        
        if (e.key === 'Escape') {
            this.cancelText();
        }
    }
}

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// 初始化编辑器
document.addEventListener('DOMContentLoaded', () => {
    new ImageEditor();
});