# InfiPlot 修改记录 2026-12-18：修好键盘和手柄翻页

## 改了什么、为什么改

用户反馈：「我试了下，手柄和键盘翻页并没有生效」。

排查 `app/[locale]/play/page.tsx` 后找到三个问题：

1. **键盘完全没反应**
   - 键盘 `keydown` 的 `useEffect` 依赖数组只有 `[togglePresentation, presentation]`，里面调用的 `onAdvance()` / `onRetreat()` 是当次渲染的函数。
   - 这个 effect 在页面刚加载（`phase` 还是 `loading-first`）时只跑了一次；之后 `phase` 变成 `ready` 也不会重跑，回调里拿到的 `phase` 永远是加载中，所以每次都在 `if (phase !== "ready") return` 被拦掉。
   - 改为调用 `onAdvanceRef.current?.()` / `onRetreatRef.current?.()`，这两个 ref 每次渲染后都会更新成最新函数。
   - 忽略按住不放时浏览器自动重复的 `keydown`（`e.repeat`），一次按键只翻一页。
   - effect 依赖保持原来的 `[togglePresentation, presentation]` 不变（中途试过往依赖数组里加弹窗状态，但开发模式热更新时 React 报 `The final argument passed to useEffect changed size between renders`，已经改回；改完要刷新一次页面）。

2. **手柄轻按没反应，十字键也没认对**
   - 原逻辑只有「按住超过 0.4 秒」才第一次调用 `onAdvance`，轻点一下 A/B 完全不会触发。
   - 原逻辑把 `axes[0]` 当十字键右/左；那是左摇杆，标准手柄映射里十字键是 `buttons[15]`（右）/ `buttons[14]`（左）。
   - 改为：按下的那一帧立刻翻一页；继续按住超过 0.4 秒后，每 0.15 秒连发一次。
   - 前进：A（`buttons[0]`）、十字键右（`buttons[15]`）、左摇杆向右（`axes[0] > 0.75`）。
   - 回退：B（`buttons[1]`）、十字键左（`buttons[14]`）、左摇杆向左（`axes[0] < -0.75`）。
   - `phase` 不是 `ready` 时清空按住状态，避免加载完成后误触发连发。

3. **回退会来回弹，且旧分支留在上下文里**
   - `visitedBeatsRef` 在 `currentBeatId` 变化时会把新值追加到末尾（这是记录走过的主路径，会写进 `session.history[].visitedBeatIds`，也会随存档保存）。
   - 原 `onRetreat` 直接 `setCurrentBeatId(上一句)`，副作用又把上一句追加一次，记录变成 `[b1,b2,b3,b2]`；再按回退，取倒数第二个又回到 `b3`，来回弹。
   - 改为把 `visitedBeatsRef` 当路径栈：回退时找到当前句在栈里的位置，截到它前面（`visited.slice(0, idx)`），当前句变成上一句；同时同步把 `session.history` 最后一幕的 `visitedBeatIds` 改成截短后的数组。
   - 因为截短后栈顶就是目标句，`currentBeatId` 变化的副作用看到「栈顶已经是当前句」不会再重复追加。再往前翻时副作用会正常追加。

## 涉及文件

- `app/[locale]/play/page.tsx`：上述三处修改。
- `InfiPlotHANDOFF.md`：更新日期、进度、决策第 12 条、踩坑第 12 条、修改历史索引。
- `历史/InfiPlotHANDOFF-2026-12-18.md`：本文件。
- `AGENTS.md`：未改（之前已写明键盘/手柄键位；具体实现细节在本文件里）。

## 怎么验证的

- 在 `F:\AI\AIstory` 运行 `pnpm typecheck`，通过（exit code 0）。
- `git diff --stat` 确认只有 `app/[locale]/play/page.tsx` 的代码改动（加上 HANDOFF 文档）。
- 开发服务器（端口 3000，进程 27760/28700）当时在运行，Next 会自动热更新。
- 热更新时发现依赖数组从 2 个临时改成 6 个会让浏览器报错，已恢复成 2 个依赖；改完后需要按 F5 刷新一次页面。

## 遗留问题

- 没有真实手柄，也没有在真实浏览器里手动按键复测；需要用户实测键盘方向键/空格/回车、手柄 A/B 和十字键。
- 如果手柄仍无反应：确认手柄在系统里被识别、页面保持焦点（浏览器只给聚焦页面分发手柄状态）；可以在浏览器 Console 里输入 `navigator.getGamepads()` 看手柄对象的 `mapping`、`buttons`、`axes`，确认它的键位编号是否标准。
- 顺带发现但未改：点击画面插入临时旁白时 `nextVisited` 已经包含新插入的句子 id，`currentBeatId` 变成第一句新 id 后记录副作用可能又把第一句追加一次，造成重复。与本次翻页问题无关，先没动。
