# DokiDoki 记账 💚

一款面向大学生的纯前端记账应用，帮你搞清楚"钱花哪儿了"。

## 特点

- 🎨 **亚克力毛玻璃 UI** — 深绿渐变 + 毛玻璃卡片，深色/浅色双模式
- ⚡ **极速记账** — 四步交互式流程：输金额 → 选分类 → 备注 → 确认
- 📊 **可视化仪表盘** — Chart.js 饼图 + 总预算进度条 + 分类预算卡片
- 📋 **账单管理** — 按日期分组、月份/分类筛选、删除确认
- 🔒 **纯前端** — 数据存 localStorage，无需后端，无需注册

## 技术栈

| 层面 | 选型 |
|------|------|
| 结构 | HTML5 |
| 样式 | CSS3（CSS 变量 + 毛玻璃效果） |
| 逻辑 | Vanilla JavaScript |
| 图表 | Chart.js 4.x（CDN） |
| 存储 | localStorage |

## 项目结构

```
dokidoki/
├── index.html          # 入口 HTML
├── css/
│   └── style.css       # 全局样式
├── js/
│   ├── app.js          # 应用初始化、Tab 路由、事件绑定
│   ├── storage.js      # localStorage CRUD、查询、统计
│   ├── chart.js        # Chart.js 饼图
│   └── ui.js           # DOM 渲染
└── README.md
```

## 快速开始

直接用浏览器打开 `index.html`，或启动本地服务器：

```bash
python3 -m http.server 8080
# 访问 http://localhost:8080
```

## 7 个支出分类

🍔 餐饮 | 🛍️ 购物 | 🚌 交通 | 🎮 娱乐 | 📚 学习 | 🧴 日用 | 📦 其他

## 浏览器支持

支持所有现代浏览器（Chrome、Firefox、Safari、Edge），移动端优先适配。