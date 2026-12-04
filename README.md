# Hunr 的个人网站

建筑师 / 摄影师 / 作者的个人主页，含首页、摄影、文字、工作四个板块。

纯静态站点（HTML + CSS + 原生 JS），无构建步骤，任何静态托管都能直接部署。

线上地址：https://hunrx.github.io/my-pages-site/

## 本地预览

双击项目根目录的 `启动编辑器.bat`（该文件只在本地保留，未入库）；或手动启动：

    python tools/serve.py

然后打开 http://127.0.0.1:8080/

## 更新内容

网站文字、照片、项目都写在 `assets/js/content.js` 一个文件里，改完推送即自动重新发布。
