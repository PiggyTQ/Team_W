# 展开与收起动效修复

2026-12-08 · 本地基线 `dev / fa4f705` 与共享工作区更新。

常用页面折叠区按实际高度进行双向过渡。常规过渡 320 毫秒，高度变化较大的折叠区使用 380 毫秒并减缓起步。快速反向时沿用当前高度，过渡中的延迟内容加入后更新结束高度。按钮保持原有尺寸，系统开启「减少动态效果」时即时切换。课程 Tutor 侧栏也使用同一套展开与收起动画。

[用户参考](reference.jpg) · [交互说明](design.md) · [改前浏览器记录](before/browser-results.json)

## 本地验收

- Edge 中文桌面和英文 390 px 实测职业报告「查看工作方式和技能自评」。桌面折叠区从 52 px 平滑展开到 1,033 px，再收回至 52 px。过渡途中加入延迟内容后，新目标高度正确，反向切换前后高度差小于 1 px。另验证报告能力背景、设置、FAQ 批量开合、减少动态效果和模拟缺少原生高度过渡支持的环境。[实拍](actual/interest-expanded-desktop-zh.png) · [高度记录](browser-results.json)
- 隔离账户 Edge 验证报告键盘操作、职业资料延迟加载和关闭时正文保留，以及课程 Tutor 的开合与焦点归还。[账户记录](browser-results-account.json) · [Tutor 记录](tutor-browser-results.json) · [Tutor 实拍](actual/tutor-expanded-desktop-zh.png)
- 职业报告页签横滑回归通过。全量 752 项通过、1 项跳过，16,453 条双语文案零缺译，演示版与账户版构建通过。

本地账户预览仍使用 [5295 端口](http://127.0.0.1:5295/reports#interests)。生产发布与线上验收待安排。
