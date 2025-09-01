@echo off
echo 启动测试服务器...
echo 请在浏览器中访问: http://localhost:8000/test.html
echo 按 Ctrl+C 停止服务器
python -m http.server 8000