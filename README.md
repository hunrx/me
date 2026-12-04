# Hunr 的个人网站

建筑师 / 摄影师 / 作者的个人主页，含首页、摄影、文字、工作四个板块。

纯静态站点（HTML + CSS + 原生 JS），无构建步骤，任何静态托管都能直接部署。

线上地址：https://hunrx.github.io/me/

## 本地预览

双击项目根目录的 `启动编辑器.bat`（该文件只在本地保留，未入库）；或手动启动：

    python tools/serve.py

然后打开 http://127.0.0.1:8080/

## 更新内容

网站文字、照片、项目都写在 `assets/js/content.js` 一个文件里，改完推送即自动重新发布。

## 发布

仓库：https://github.com/hunrx/me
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

## 导航 dock

底部一行文字，不画框、不垫底色，靠底部的 `.bottom-fade` 保证在图片上也读得清。
当前页的标签加粗加深并带投影，下面那条线由 `site.js` 的 `positionInk()` 定位：
宽度 1px，用 `translate3d` + `scaleX` 拉伸到标签宽度；从上一页跳过来时会从上一个
标签滑到当前标签（位置存在 sessionStorage 的 `dock.at`）。

## 动效与性能

流畅度优先于装饰。改样式时守这几条，否则会重新变卡：

- 不要给全屏固定层加 `mix-blend-mode`（颗粒层、光晕、自定义光标都曾用，已去掉）。
  混合模式会让整个视口每帧重新混合，是滚动和移动鼠标时最大的开销。
- 不要让 `mask-image` 盖住正在做位移动画的层。首页影像带的两侧渐隐已改成两个渐变遮罩元素。
- 导航指示线只用 `transform`，不做 `width` / `left` 动画。
- 背景方块画布（`nebula.js`）分辨率固定 1.5 倍；开场和横移结束后**画完一帧就停**，
  落定后主线程不再有 rAF 循环。改窗口或切主题时用 `paintIdle()` 补一帧。
- 手机（≤720px）关掉颗粒层的位移动画。
- 时钟每秒只改两段文本节点，不重建 `innerHTML`。
- `body` 上不要做 `filter` 过渡，等于让整页重新光栅化。
- 列表/照片的入场靠 IntersectionObserver；直接跳到底时中间元素从没进过视口，
  由 `sweepReveal()` 在滚动停止后补一次扫描（不要放进滚动帧里，会强制布局）。


