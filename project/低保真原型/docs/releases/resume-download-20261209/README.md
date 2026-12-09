# 下载我的简历

2026-12-09，本地 `dev / a829d53` 与共享工作区修改。

岗位简历页的表单下方使用居中的「下载我的简历」按钮。它读取当前表单，包括还未保存的文字及条目，沿用当前模板语言和栏目顺序，生成 A4 PDF 后直接开始下载。表单顶部的「查看简历」仍可打开纸面与版本管理。[用户图](reference.jpg) · [实施前线框](design.md)

PDF 在浏览器本地生成，字体从站内按需加载。长内容可以换行和分页，正文支持选择与复制。空白表单会提示先填写内容。

## 本轮验收

- Edge 隔离账户 5 组通过，覆盖空表单提示、中文桌面下载未保存的修改、长网址换行、17 项项目分页、英文 390 px 保存和下载、查看纸面与文件内容一致。下载时无页面跳转、无外部请求、无页面异常。[桌面按钮](actual/account-download-desktop.png) · [手机按钮](actual/account-download-mobile.png)
- Poppler 逐页渲染和提取文字。中文合成简历 3 页，共 36,202 字节，验收包括姓名中的「喆」和全部 17 个项目。英文 1 页，共 7,200 字节。[中文合成 PDF](actual/sample-resume-zh.pdf) · [英文合成 PDF](actual/sample-resume-en.pdf)
- 792 项 Node 测试通过、1 项跳过。16,590 条文案零缺译，账户版和演示版独立构建通过。Edge 演示版的简历与中英文操作引导回归通过。

## 字体维护

下载时按需加载 Noto Sans SC 的静态常规字重，PDF 只嵌入所用字形。少数字库未收录的字符呈现为替代符号。若更新字体，用 FontTools 将上游可变字体实例化为 400 字重，保留 Unicode 映射并去除 hinting 和排版特性，保存为重命名后的静态 TrueType。保存前设定 `font['glyf'].padding = 2`，确保字形偏移满足子集编码。随后用 PDF 阅读器检查渲染并核对提取结果。[上游字体](https://github.com/google/fonts/tree/2894aab31764f10f29c421bdfd2340d3b382d384/ofl/notosanssc) · [字体许可证](../../../public/fonts/noto-sans-sc-resume-OFL.txt)

本轮在本地完成验收，生产发布待安排。
