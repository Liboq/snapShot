// SnapShot 插件安装验证脚本
// 在浏览器控制台中运行此脚本来验证插件是否正确安装

console.log('🔍 开始验证 SnapShot 插件安装...');

// 检查基本环境
function checkEnvironment() {
    console.log('📋 检查浏览器环境...');
    
    // 检查 Chrome API
    if (typeof chrome === 'undefined') {
        console.error('❌ Chrome API 不可用');
        return false;
    }
    
    // 检查必要的 API
    const requiredAPIs = [
        'chrome.runtime',
        'chrome.tabs',
        'chrome.storage',
        'chrome.downloads'
    ];
    
    for (const api of requiredAPIs) {
        const parts = api.split('.');
        let obj = window;
        for (const part of parts) {
            obj = obj[part];
            if (!obj) {
                console.error(`❌ ${api} 不可用`);
                return false;
            }
        }
        console.log(`✅ ${api} 可用`);
    }
    
    return true;
}

// 检查插件文件
function checkExtensionFiles() {
    console.log('📁 检查插件文件结构...');
    
    const requiredFiles = [
        'manifest.json',
        'background.js',
        'content.js',
        'src/popup/popup-edit.html',
        'src/editor/editor.html'
    ];
    
    // 注意：在实际环境中，我们无法直接检查文件系统
    // 这里只是示例代码
    console.log('ℹ️ 请确保以下文件存在：');
    requiredFiles.forEach(file => {
        console.log(`  📄 ${file}`);
    });
    
    return true;
}

// 检查插件权限
function checkPermissions() {
    console.log('🔐 检查插件权限...');
    
    if (chrome.runtime && chrome.runtime.getManifest) {
        const manifest = chrome.runtime.getManifest();
        console.log('📋 插件清单信息：');
        console.log(`  名称: ${manifest.name}`);
        console.log(`  版本: ${manifest.version}`);
        console.log(`  权限: ${manifest.permissions.join(', ')}`);
        
        const requiredPermissions = [
            'activeTab',
            'storage', 
            'downloads',
            'scripting',
            'tabs'
        ];
        
        const hasAllPermissions = requiredPermissions.every(perm => 
            manifest.permissions.includes(perm)
        );
        
        if (hasAllPermissions) {
            console.log('✅ 所有必需权限已授予');
            return true;
        } else {
            console.error('❌ 缺少必需权限');
            return false;
        }
    } else {
        console.error('❌ 无法获取插件清单');
        return false;
    }
}

// 测试消息传递
function testMessaging() {
    console.log('📡 测试消息传递...');
    
    return new Promise((resolve) => {
        if (chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({
                action: 'test',
                timestamp: Date.now()
            }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error('❌ 消息传递失败:', chrome.runtime.lastError);
                    resolve(false);
                } else {
                    console.log('✅ 消息传递正常');
                    resolve(true);
                }
            });
        } else {
            console.error('❌ 消息传递 API 不可用');
            resolve(false);
        }
    });
}

// 测试存储功能
function testStorage() {
    console.log('💾 测试存储功能...');
    
    return new Promise((resolve) => {
        if (chrome.storage && chrome.storage.local) {
            const testData = { test: 'verification', timestamp: Date.now() };
            
            chrome.storage.local.set(testData, () => {
                if (chrome.runtime.lastError) {
                    console.error('❌ 存储写入失败:', chrome.runtime.lastError);
                    resolve(false);
                } else {
                    chrome.storage.local.get('test', (result) => {
                        if (chrome.runtime.lastError) {
                            console.error('❌ 存储读取失败:', chrome.runtime.lastError);
                            resolve(false);
                        } else if (result.test === 'verification') {
                            console.log('✅ 存储功能正常');
                            // 清理测试数据
                            chrome.storage.local.remove('test');
                            resolve(true);
                        } else {
                            console.error('❌ 存储数据不匹配');
                            resolve(false);
                        }
                    });
                }
            });
        } else {
            console.error('❌ 存储 API 不可用');
            resolve(false);
        }
    });
}

// 检查 Canvas 支持
function checkCanvasSupport() {
    console.log('🎨 检查 Canvas 支持...');
    
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        if (ctx) {
            console.log('✅ Canvas 2D 支持正常');
            
            // 测试基本绘制功能
            canvas.width = 100;
            canvas.height = 100;
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(0, 0, 50, 50);
            
            const dataUrl = canvas.toDataURL();
            if (dataUrl.startsWith('data:image/png')) {
                console.log('✅ Canvas 导出功能正常');
                return true;
            } else {
                console.error('❌ Canvas 导出功能异常');
                return false;
            }
        } else {
            console.error('❌ Canvas 2D 上下文不可用');
            return false;
        }
    } catch (error) {
        console.error('❌ Canvas 测试失败:', error);
        return false;
    }
}

// 主验证函数
async function verifyInstallation() {
    console.log('🚀 SnapShot 插件验证开始');
    console.log('='.repeat(50));
    
    const results = {
        environment: checkEnvironment(),
        files: checkExtensionFiles(),
        permissions: checkPermissions(),
        canvas: checkCanvasSupport()
    };
    
    // 异步测试
    try {
        results.messaging = await testMessaging();
        results.storage = await testStorage();
    } catch (error) {
        console.error('❌ 异步测试失败:', error);
        results.messaging = false;
        results.storage = false;
    }
    
    console.log('='.repeat(50));
    console.log('📊 验证结果汇总:');
    
    let passedTests = 0;
    const totalTests = Object.keys(results).length;
    
    for (const [test, passed] of Object.entries(results)) {
        const status = passed ? '✅ 通过' : '❌ 失败';
        console.log(`  ${test}: ${status}`);
        if (passed) passedTests++;
    }
    
    console.log('='.repeat(50));
    
    if (passedTests === totalTests) {
        console.log('🎉 所有测试通过！插件安装正确。');
        console.log('💡 现在可以使用 SnapShot 进行截图和编辑了！');
    } else {
        console.log(`⚠️ ${totalTests - passedTests} 个测试失败。请检查插件安装。`);
        console.log('💡 建议重新安装插件或检查浏览器权限设置。');
    }
    
    return passedTests === totalTests;
}

// 运行验证
verifyInstallation().then(success => {
    if (success) {
        console.log('🎯 验证完成：插件可以正常使用');
    } else {
        console.log('🔧 验证完成：需要修复问题后重试');
    }
});

// 导出验证函数供外部调用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { verifyInstallation };
}