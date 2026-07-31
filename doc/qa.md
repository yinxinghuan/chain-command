# CHAIN COMMAND QA

日期：2026-07-31  
结论：**Keep / 发布候选通过。** 用户已完成触屏与听感复验；正式候选另通过 CRT 媒体、身份、排行榜和 external guest 检查。

## 规则完整性

- 反馈/岗位包装前后 `src/engine.js` SHA-256 均为 `81a87e23d08fdb3854d2bccfcf069c1ebaf9c60ffcf2d2980972447af83cdfd1`。
- `npm test`：8/8 通过；包含同帧权威域、每波严格三发、无自动返还、连锁次级域、30/60fps 同输入同结果、单语言优先级、引擎字节级哈希和反馈总线门禁。
- `npm run build`：通过；相对 `base: './'`，`dist/THIRD_PARTY_NOTICES.txt` 存在且非空。

## 触控、声音和生命周期

- `_qa/interaction.mjs` 在 390×844 真实 touchscreen 首触后确认 `READY→PLAYING`、`3→2` 且 AudioContext 只在手势后创建；快速连按仍最多三发，声部不超过 10。
- `pointercancel` 释放主指针、停止 launch 声部且不重复发射；非主指针忽略。
- SOUND ON/OFF 为 46px 高且单语言；静音写入 `chain_command_muted`，刷新保持。静音、暂停、blur、restart 后 live voices 均为 0；focus 不擅自恢复。
- 控制台/page error/autoplay warning：0。振动仅在未静音且能力存在时调用，视觉/文字仍完整。

## 反馈层证据

- `_qa/ui/platform-layout-hit-*`：投放闸线、真实半径四轴刻度、权威次级域冲击和传递线；判定先发生，特效只读新增域 id/位置/深度。
- `_qa/ui/platform-layout-damage-*`：站点存活同帧变叉，并在真实站位生成确定性硬边碎片与≤100ms短冲击。
- 反馈上限：3 组投放、20 条链线、24 组截断刻线、4 组站损（最多 28 个方块）；音频最多 10 source，命中/深连锁/空仓均限频。
- 声音材质已经代码与生命周期验证；手机扬声器的主观频谱/响度仍需用户真机复验，自动化不冒充听感结论。

## 现场回传证据

- `READY / PLAYING / PAUSED / DEFENDED / COLLAPSED` 已覆盖 `zh/en × 390×844/320×568`。结果照片分别见 `platform-layout-defended-*` 与 `collapsed-*`。
- 守住图按快照绘制存活站体、实际失守破口、末 8 条天空残迹与末次链域；全线失守图绘制四处破口、末域和 `MISS N` 改进线。隐藏标题后仍可由站体结构区分结局，不是固定图换字。
- 结果卡无横向/纵向溢出；320×568 中照片仍为最大单一元素，重开与结果声音按钮均 ≥48px。
- 锁定→7 级显影在 520ms 内结束；自动断言 560ms 时 locking class 已移除。reduced-motion 不安装锁定 class，直接显示静态照片。
- 每局 `evidenceRenderCount===1`；600×360 Canvas 约 0.82MiB RGBA，只生成一次、不加入 rAF 主循环。

## 性能与访客语义

- `_qa/performance.mjs` 180 帧采样：390×844 median `8.3ms` / p95 `9.2ms` / max `9.4ms`；320×568 median `8.3ms` / p95 `9.3ms` / max `9.4ms`。未见相对第一阶段恶化。
- 本地项目按未发布合同不加载 production guest-shell；`?telegram_id=__alteru_guest__&lang=en` 验证独立访客不依赖宿主、单语言和布局，不为不存在的访客栏预留空间。正式化时再做真实 external guest 扩展检查。

## 视觉复验结论

- P0/P1：0。中央权威场保持最大；信息轨只剩真实波次、存活站和三发。声音/暂停不遮挡 320px 英文标题。
- 结果页照片为主角，分数/建议/重开/声音层级后移；守住用 cyan 闭合站体，失守用红色破口/叉/MISS 文本，信息不只靠颜色。
- 早期热敏/打印风险已由 CRT 摄像输入方案取代；仍需真机复验继电器/视频锁定音的相对响度。

## CRT + 预置摄像媒体复验（2026-07-31）

- defended/damaged/collapsed 由存活站点 4 / 1–3 / 0 确定性选择，三张本地 JPEG 均回读 1280×720；没有随机选择或网络媒体。
- zh/en × 390×844/320×568 READY 与三档结果截图位于 `_qa/ui/crt-chain-*`；无页面溢出、媒体 200、console/pageerror=0。窄屏结果宽度已限制在玻璃有效区，未被厚边框裁切。
- reduced-motion 直接锁定静态图，CRT 同步动画为 none。触控 Canvas 与按钮均在机框内，光学层 pointer-transparent。
- `src/engine.js` SHA-256 仍为 `81a87e23d08fdb3854d2bccfcf069c1ebaf9c60ffcf2d2980972447af83cdfd1`；8/8 引擎与输入测试继续通过。
## 2026-08-01 CRT / 大图结算复验

- 390×844 与 320×568：READY、DEFENDED、DAMAGED、COLLAPSED，zh/en 完成截图复验。
- 游玩首帧能直接看到扫描线、荧光栅格、玻璃边缘暗角；结算照片成为最大视觉区域。
- 旧 190px 窄屏照片上限已移除，遥测压为单行，按钮保持至少 44px。
- 8 项测试与生产构建通过；反馈层未改变确定性玩法核心。
