# 职业报告三页签横滑

2026-12-08 · 本地基线 `dev / fa4f705` 与共享工作区更新。

「能力背景」「兴趣爱好」「综合职业推荐」正文按选择方向横向滑入，页签栏保持原位。过渡复用报告与简历的 320 毫秒节奏。跨过中间页签时直达所选页签，连续切换时从当前画面位置接续。切回原页签可以接着查看已展开内容，打开深链接或启用减少动态效果时直接定位。

[用户参考](reference.jpg) · [实施前说明](design.md) · [动效线框](structure.svg)

- [修改前中文桌面](actual/before-desktop-zh.png)
- [能力背景向兴趣爱好滑动](actual/ability-to-interests-desktop-zh.png) · [兴趣爱好向能力背景滑动](actual/interests-to-ability-desktop-zh.png)
- [英文 390 px 滑向综合职业推荐](actual/interests-to-recommendations-mobile-en.png)

Edge 实测中文 1440 px 和英文 390 px，核对双向位移、直接跨页签、连续切换及反向续动、键盘、展开状态、旧深链接与浏览器返回。验证外层报告与简历双向切换，减少动态效果时即时切换。两种视口无横向溢出。[浏览器测量结果](browser-results.json)

67 项相关测试通过，16,444 条双语文案零缺译，演示与账户构建成功。生产发布和线上验收待安排。
