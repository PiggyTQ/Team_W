# AI 对话顶部操作栏背景修复

2026-12-08 · 本地改版 · `dev / 661e908`。

对话顶部操作栏从网站顶栏下沿开始，用一整条浅暖白实色铺到按钮行末端。问题气泡和正文随页面滚入操作栏区域时完整遮住，底部继续显示原有纸纹和动态淡金光晕。工具栏随按钮换行自动增高。

[用户原图](reference.png) · [局部设计](design.md)

## 本地验收

- Edge 隔离账户在 2468 px 复现旧版缝隙和外露的蓝色提问气泡。新版在 2468 和 1440 px 均与滚动区顶边对齐，覆盖两侧，抽查像素为一致的浅暖白。[改前记录](actual/browser-results-baseline.json) · [改后记录](actual/browser-results.json)
- Edge 1440 px 验证右侧依据栏与顶部操作栏互不覆盖，关闭后焦点回到引用按钮。测试调用使用模型桩。[依据栏结果](actual/evidence-browser-results.json)
- Edge 演示版在 1440 和 390 px 检查首问前后、纸纹与动态背景、减少动态效果和横向溢出。390 px 下，工具栏和网站顶栏随页面滚动并保持贴合。
- 38 项相关测试通过，账户版和演示版构建通过，16,450 条双语文案零缺译。生产发布和线上验收待安排。

## 实拍

[宽屏改前](actual/wide-toolbar-before.png) · [宽屏改后](actual/wide-toolbar-after.png) · [桌面依据栏](actual/desktop-evidence-after.png)

[打开本地预览](http://127.0.0.1:5298/assistant)
