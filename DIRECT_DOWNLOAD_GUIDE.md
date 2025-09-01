# SnapShot 直接下载功能指南

## 🎯 功能概述

SnapShot插件现已支持通过sidebar进行直接下载截图，无需打开编辑器界面。用户可以一键截图并自动保存到本地。

## 🔧 技术实现

### 1. 核心修改

#### content.js
- 添加了 `generateFilename()` 函数用于生成带时间戳的文件名
- 在消息监听器中添加了 `screenshotCaptured` case处理
- 支持 `directDownload` 参数，直接创建下载链接

#### background.js  
- 修改了 `processImage()` 函数
- 截图完成后直接发送到content script进行下载处理
- 传递 `directDownload: true` 参数

#### sidebar.js
- 所有截图按钮已配置 `directDownload: true`
- 截图操作完成后显示"已下载"消息

### 2. 工作流程

```
用户点击sidebar截图按钮
    ↓
background.js处理截图请求
    ↓
调用Chrome API获取截图数据
    ↓
processImage()发送数据到content.js
    ↓
content.js接收screenshotCaptured消息
    ↓
检查directDownload参数
    ↓
创建下载链接并自动点击
    ↓
截图文件保存到下载文件夹
```

## 📋 测试步骤

### 1. 安装插件
```bash
# 在Chrome中加载解压的扩展程序
# 选择项目根目录
```

### 2. 打开测试页面
```bash
# 在浏览器中打开
file:///path/to/test-direct-download.html
```

### 3. 测试功能
1. **可见区域截图**
   - 点击sidebar中的"可见区域"按钮
   - 应该直接下载当前可见内容的截图

2. **元素选择截图**
   - 点击sidebar中的"选择元素"按钮
   - 选择页面中的任意元素
   - 应该直接下载选中元素的截图

3. **整页截图**
   - 点击sidebar中的"整页截屏"按钮
   - 应该直接下载完整页面的截图

### 4. 验证结果
- 检查浏览器的下载文件夹
- 确认截图文件已保存
- 文件名格式：`snapshot_[type]_YYYYMMDD_HHMMSS.png`

## 📁 文件结构

```
snapDOm/
├── manifest.json           # 扩展配置
├── background.js          # 后台脚本（已修改）
├── content.js            # 内容脚本（已修改）
├── src/
│   └── sidebar/
│       └── sidebar.js    # 侧边栏脚本（已配置）
├── test-direct-download.html  # 测试页面
└── DIRECT_DOWNLOAD_GUIDE.md   # 本指南
```

## 🔍 故障排除

### 1. 截图没有下载
- 检查Chrome的下载权限设置
- 确认扩展程序已正确加载
- 查看浏览器控制台是否有错误信息

### 2. 文件名不正确
- 检查 `generateFilename()` 函数是否正确实现
- 确认时间戳格式是否符合预期

### 3. sidebar不显示
- 确认content.js已正确注入
- 检查页面是否允许扩展程序运行

## 📊 功能对比

| 功能 | 之前 | 现在 |
|------|------|------|
| 截图流程 | 截图 → 打开编辑器 → 手动保存 | 截图 → 直接下载 |
| 操作步骤 | 3步 | 1步 |
| 用户体验 | 需要额外操作 | 一键完成 |
| 文件命名 | 手动输入 | 自动生成 |

## ✅ 完成状态

- [x] content.js 直接下载功能
- [x] background.js 消息处理
- [x] sidebar.js 按钮配置
- [x] 文件名自动生成
- [x] 测试页面创建
- [x] 功能文档编写

## 🚀 使用建议

1. **快速截图**：使用sidebar进行日常截图需求
2. **批量截图**：连续点击不同按钮可快速获得多张截图
3. **文件管理**：定期整理下载文件夹中的截图文件
4. **自定义设置**：如需编辑功能，可通过popup界面使用

---

**注意**：此功能专为提高截图效率而设计，如需要编辑截图，请使用popup界面的截图功能。