# 简历编辑区纵向排列

2026-12-08 · 本地 `dev / f7b3c23` 与共享工作区更新。

「岗位求职简历」中的个人信息、学历背景和项目经历依次纵向排列。桌面在编辑区右侧显示成稿，窄屏在三个编辑区块下方显示成稿。原有资料链接可直接定位到对应区块。

成稿预览改为单一视图，移除「呈现稿」「依据稿」及两种视图的切换。项目条目仍可通过自己的原文查看入口回查，整份稿件仍可从工具栏核对与保存。

[用户参考与设计说明](design.md) · [桌面及窄屏线框](structure.svg)

## 实拍

[桌面编辑区](actual/desktop-stack-1440.png) · [账户版桌面](actual/account-desktop-stack-1440.png) · [窄屏编辑区](actual/narrow-stack-390.png) · [桌面空态](actual/desktop-empty-stack-1440.png)

## 验收

- Edge 演示版和隔离账户版共通过 12 项浏览器检查，覆盖区块排列、单一成稿预览、项目原文操作与焦点、资料定位、草稿与版本保存，以及英文 390 px 无横向溢出。
- 31 项相关 Node 测试通过。账户和演示构建通过，16,438 条双语文案零缺译。生产发布与线上验收待安排。

[打开本地预览](http://127.0.0.1:5298/reports?tab=%E5%B2%97%E4%BD%8D%E7%AE%80%E5%8E%86) · [演示浏览器结果](actual/browser-results-demo.json) · [账户浏览器结果](actual/browser-results-account.json)
