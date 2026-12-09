# 简历版本管理页背景

2026-12-09，本地 `dev / d7bd7be` 与共享工作区修改。

版本管理页和旧成稿页的外壳改为透明。标题、按钮和纸面之间透出工作区底色，简历纸面仍为白色。[参考图说明](design.md) · [旧样式复现](actual/account-version-desktop-before-recreated.png) · [修复后桌面](actual/account-version-desktop-after.png)

## 背景验收

- Edge 隔离账户 4 组通过。中文版 1440 px 和英文版 390 px 都验证了版本管理页与旧成稿页。修复后实测标题区与相邻工作区像素均为 `#FCF9F2`，纸面为 `#FFFFFF`。英文手机页无横向溢出。[手机页](actual/account-version-mobile-en-after.png)
- 保存到账号、展开历史、打开记录及返回编辑通过。页面异常和外部请求均为零。[历史记录](actual/account-version-history.png)
- 演示版、账户版独立构建通过。生产发布待安排。
