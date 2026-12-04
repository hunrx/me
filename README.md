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

## 发布

仓库：https://github.com/hunrx/my-pages-site
托管：GitHub Pages，源为 `main` 分支根目录（仓库 Settings → Pages 已配置）。

改完内容后：

    git add -A
    git commit -m "更新内容"
    git push

推送后 1 分钟内自动重新构建，无需其他操作。

## 目录

    index.html          首页
    photography.html    摄影
    blog.html           文字列表
    post.html           文章详情（?s=slug）
    work.html           工作 / 项目列表
    assets/css/         样式（site.css 主样式，nebula.css 摄影页）
    assets/js/          content.js 内容数据；site.js 交互；nebula.js 摄影页效果
    assets/img/         图片

`tools/`、`启动编辑器.bat`、`如何更新内容.md` 为本地工具，已在 `.gitignore` 中排除，不会上传。
