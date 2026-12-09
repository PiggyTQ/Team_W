# 计划排期页面结构

用户截图见本次对话，定位「计划清单」与排期详情的边界、标题高度及保存提示占位。局部对照使用合成计划。

## 在线参考

- Asana 在任务列表旁展示选中任务的详情和日期字段。这个页面将清单与详情放进同一个边框，用分隔线标明编辑范围。[Asana 界面导航与任务详情窗格](https://help.asana.com/s/article/navigating-asana)
- Linear 的列表支持按状态组织并显示分组数量。这里保留「待排期」「已排期」及各自数量，清单优先展示计划名称与已安排的日期时间。[Linear 列表显示选项](https://linear.app/docs/display-options)
- Todoist 支持先选日期、再按需加时间。这里在详情中集中执行安排，截止日期仍显示在计划信息区。[Todoist 的日期和时间安排](https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO)

## 实施前线框

桌面双栏共享上下边界，清单略窄。计划名称和清单标题使用同一顶线，状态位于详情标题旁。日期与时间和确认按钮组成排期区。保存反馈出现在操作之后。扩展职业资料折叠入口放到双栏下方。窄屏按清单、详情、扩展资料的顺序纵排，选中计划时可定位到详情。[桌面与窄屏线框](structure.svg)
