# CHAIN COMMAND 技术文档

## 1. 技术栈

- 原生 JavaScript、Canvas 2D、CSS 与 Vite 5；构建 `base: './'`，产物可部署到任意子路径。
- 固定逻辑场地 `360×640`，CSS 负责竖屏铺满，Canvas 依设备像素比绘制。
- Web Audio 仅在首次真实交互后解锁；正式版通过共享 runtime 接入 Aigram 身份、排行榜、永久 UUID 和平台外诚实降级。

## 2. 目录结构

- `src/engine.js`：确定性波次、轨迹、权威截击域、连锁、站点损失与计分。
- `src/main.js`：Pointer 输入、固定步长主循环、Canvas 绘制、暂停/重开和结果 UI。
- `src/main.js` 负责冻结只读结果快照，并按存活站点确定性选择 1280×720 本地摄像媒体；旧 600×360 证据 Canvas 已退出用户可见路径。
- `src/i18n.js`：中英文单语言字典与宿主/query/storage/browser 语言检测。
- `src/audio.js`：交互后解锁的程序化分层音频、总线压缩、限频、voice stealing、静音持久和节点清理。
- `src/style.css`：全屏布局、44px 控件、覆盖层和 reduced-motion。
- `tests/`：引擎确定性、资源、连锁与 i18n 断言。
- `_qa/`：真实触控行为与双语言、双尺寸全状态截图脚本。
- `worker/index.js`：自托管部署所需的 frontend-only handler；仅提供 `/api/health`，不创建游戏后端、存档或数据库。

## 3. 核心模块

`createGame()` 创建五个 6 秒短波；每波严格重置为 3 发，波内无自动恢复。`fire()` 在触点同帧创建起始半径 12px 的权威菱形域，150ms 扩至最大值。`update()` 以 `1/120s` 固定步长推进目标和碰撞；目标进入域后生成可继续截击的次级域。渲染只读取引擎状态，不参与判定。反馈层以 `knownDomains` 对新增权威域做状态差分：域 id/位置/深度驱动传递线、冲击刻线和分层命中音；站点存活数差分驱动损伤碎片与重击音。反馈数组有硬上限且绝不回写 `engine.js`。

`AudioBus` 首次手势才创建 AudioContext；oscillator/noise 进入 DynamicsCompressor 与 master gain，最多保留 10 个 source。事件限频与 voice stealing 防止密集连锁形成机关枪噪声；`pointercancel` 清除 launch 声部，静音/暂停/blur/restart 清除全部声源，恢复必须再次由用户明确操作。Pointer 输入只监听 Canvas `pointerdown`；非主指针被忽略，`pointerup / pointercancel / lostpointercapture` 清理活动指针。页面失焦或隐藏会暂停且不补算离屏时间。语言顺序为宿主暴露的 locale、URL `lang/locale`、`game_locale`、`navigator.language`、英文默认；页面始终只渲染一种语言。

结局时 `freezeResultSnapshot()` 复制而不引用权威状态：站点、最后损失、最后父子链域、末 8 条威胁、分数/拦截/结局与局内时间。可见结果按 `alive===4 / alive>0 / alive===0` 选择 defended/damaged/collapsed 媒体；`evidenceRenderCount` 记录选档次数。旧 `drawEvidence()` 留作改造前证据，不再调用。任务标签不读取 session_id 或身份。

CRT 使用 `.crt-terminal/.crt-optics/.crt-vsync`，不引入 WebGL 或额外逐帧 Canvas；光学层为 pointer-transparent。三张图片总计约 220KB，按结果档位加载；路径由 `document.baseURI` 绝对化，构建仍可部署到任意子路径。

## 4. 扩展点

- 调整波型、ETA、站点和连锁参数：`src/engine.js`。
- 调整绘图、HUD、结果和触控映射：`src/main.js`。
- 调整色彩、响应式和控件状态：`src/style.css` 与 `doc/visual.md`。
- 调整文案/语言：`src/i18n.js`。
- 平台接入位于 `src/identity.js`、`src/leaderboard.js` 与 `src/shared/runtime/`；排行榜 session_id 为永久 UUID `f34fed71-e98e-4a8c-9060-013c245ae051`。
- 用户/资料判断在动作发生时通过 `isInAigramNow()` 实时读取 `window.Aigram.isInAigram`；页面加载不为外部访客预取资料或榜单，主动打开榜单与结算上传不预判登录状态。
- 正式前端由同一 `dist/` 双部署到 UUID 自托管主站与 GitHub Pages；`worker/index.js` 只报告健康状态。
## 2026-08-01 结果显示层

结果层改为四行 Grid：频道标题、弹性摄像画面、紧凑遥测、操作。媒体通过 `object-fit: cover` 在两种手机比例内占满可用空间。CRT 光学层使用多重 CSS 背景与内阴影，`pointer-events: none`，不影响截击判定和输入。
