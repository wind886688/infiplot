# InfiPlot 修改记录 2026-12-18（第 3 份）：补修整页刷新后 Fish 配音仍 fallback（音色探测竞态）

## 改了什么、为什么改

用户反馈：修过一次之后，陈然然的配音日志里又出现了 `by=fallback`。

排查发现第一次的合并补丁没有错，但还不够。真正让「整页刷新后第一句配音」退化的，是游戏页刚打开时的一个时间差：

1. 页面加载后，浏览器要先问服务器「你现在用哪家配音」（`GET /api/tts-provider`），这个探测是异步的。
2. 存档从本地读出来以后，页面马上开始给当前这句合成配音。此时探测结果可能还没回来，`serverProviderRef.current` 还是 `null`。
3. `app/[locale]/play/page.tsx` 里 `fetchBeatAudio` 的 `runServerSynth` 只在 `serverProvider === "fish"` 的分支里发送 `fishSlot`；`null` 会走「未知 / 小米」分支，那个分支只发了 `voice`、`stepfunVoiceId`、`voiceDescription`、`characterName`，**没有 `fishSlot`**。
4. 服务端 `resolveVoice` 收不到槽位，只能拿声音描述按关键词兜底 → `f_teen_extra by=fallback`。

这也解释了为什么热更新后看起来好了：探测结果还留在内存里，`serverProvider` 已经是 `"fish"`，走的是正确的分支。一按 F5 整页重来，竞态又出现。存档本身没丢槽位（解析本地存档确认 `陈然然.fishSlot = f_teen_lead`）。

## 修法

`app/[locale]/play/page.tsx` 的 `runServerSynth`：请求体里 **`fishSlot`、`stepfunVoiceId`、`voiceDescription`、`characterName` 四个轻量字段每个分支都带**。只有体积大的小米 `voice`（带参考音频）才按服务商探测结果决定发不发：

- 已确认 Fish：只带 `provider === "fish"` 的 `voice`（很小），不带小米大音频；
- 已确认 StepFun：不带 `voice`；
- 未知 / 小米 / BYO 回退：照旧带 `voice`。

这样探测结果晚到或不准确，也不会影响选音色；服务器拿到 `fishSlot` 就走 `by=llm`。

## 涉及文件

- `app/[locale]/play/page.tsx`：`fetchBeatAudio` → `runServerSynth` 请求体。
- `InfiPlotHANDOFF.md`：最后更新日期、决策第 13 条、踩坑第 13 条、修改历史索引。
- `历史/InfiPlotHANDOFF-2026-12-18-3.md`：本文件。

之前两处合并补丁（`lib/engine/director.ts`、`lib/engineClient.ts` 保留 `fishSlot` / `stepfunVoiceId`）保留不变，仍然是需要的。

## 怎么验证的

- `pnpm typecheck` 通过（exit code 0）。
- 用 `Invoke-WebRequest` 抓开发服务器实际下发的 `/_next/static/chunks/app/%5Blocale%5D/play/page.js`，确认已包含新注释和新逻辑（`Lightweight voice selectors are always sent`、`fishSlot: speaker.fishSlot`）。
- 直接 `POST http://localhost:3000/api/beat-audio`，带上存档里陈然然的 `fishSlot: "f_teen_lead"`、`voiceDescription`、`characterName`，合成 b8 的台词：HTTP 200、`audio/mpeg`、122,462 字节。
- 紧接着看 `.next/dev/logs/next-development.log`：
  - `05:37:05.486 [fish] provision 陈然然: slot=f_teen_lead by=llm ref=7a5e2b09b46e4d3680eddbe04380339f`
  - `05:37:10.562 [voice b8] synth=5076ms fishSlot=f_teen_lead ref=7a5e2b09`
- 修复前同一局 16:17:42 / 16:17:50 的两次日志是 `slot=f_teen_extra by=fallback`；存档文件里槽位确实是 `f_teen_lead`，说明问题出在请求没带槽位，而不是存档或 AI 选错。

## 遗留问题 / 注意

- **浏览器里刷新后的端到端效果还没亲眼确认**：需要用户在游戏页按一次 F5，再点角色台词，看日志是否恢复 `by=llm`。代码已通过类型检查、下发的脚本已更新、带槽位请求已实测成功。
- 之前的说明「旧存档丢掉的槽位找不回来」只适用于更早那次合并 bug 已经写坏的存档；本次这局存档里槽位是完整的，刷新后应能直接用回 `f_teen_lead`。
- 日志里仍偶尔出现 React 的 `useEffect changed size between renders` 警告（`page.tsx:1739` 附近），与本次配音问题无关，但可能造成其他状态异常，后续可以单独排查。
