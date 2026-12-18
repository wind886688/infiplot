# InfiPlot 修改记录 2026-12-18（第 2 份）：修好刷新后角色 Fish 配音退化成 fallback

## 改了什么、为什么改

用户反馈：陈然然的配音日志里出现 `by=fallback`，而修键盘/手柄之前同一句话的配音还是正常的。排查后确认：**不是网络问题，也不是手柄/键盘改动直接弄坏了配音**；真正原因是换场景/刷新存档时把角色「选好的音色槽位」弄丢了。修键盘那次热更新报错后用户按了 F5，刷新把这个问题暴露了出来。

### 根因（三个地方都把音色槽位弄丢了）

1. `lib/engine/director.ts` 的 `mergeCharacters(existing, updates)`：每幕开头把 AI 新设计/复述的角色卡（只有名字、声音描述、外貌描述）合并到已有角色上。它保留了 `voice`、立绘等字段，但漏了 `fishSlot`（Fish 音色槽位）和 `stepfunVoiceId`，被新卡的 `...u` 覆盖成 `undefined`。
2. `lib/engineClient.ts` 的 `mergeCharactersPreserveVoice(local, remote)`：服务端对已认识的角色不再回传 `voice`，客户端只把上一份的 `voice` 补回来，没补 `fishSlot` / `stepfunVoiceId`。所以内存里还听得出原来的声音，但槽位已经丢了。
3. `lib/persistence/sessionSlim.ts` 的 `stripSessionVoices`：存档前把整个 `voice` 删掉（为了省空间），只留下 `fishSlot` 等轻量字段。可这个槽位已经被前两步弄丢，于是刷新后存档里只剩一段 `voiceDescription`。

刷新后点角色台词 → `/api/beat-audio` → `lib/engine/orchestrator.ts` 的 `resolveVoice` 重新给角色配 Fish 音色 → `lib/tts-client/fish.ts` 的 `fishProvision` 找不到有效 `fishSlot`，只能用 `pickFishSlot(voiceDescription)` 按关键词猜 → 描述里没有「主角」字样，猜成 `f_teen_extra`，日志 `by=fallback`。每句台词都重新猜一次。

### 实际有没有变声？

没有。`f_teen_lead` 和 `f_teen_extra` 两个槽位的默认参考音都是 `7a5e2b09b46e4d3680eddbe04380339f`（女·少年只有这一条参考音，配角槽借用了它）；`.env.local` 里也没有 `TTS_VOICE_MAP` 单独覆盖。所以 fallback 选出来的参考音和 AI 原来选的完全一样，只是「选择方式」退化了。

### 修法

- `lib/engine/director.ts`：`mergeCharacters` 里补上 `fishSlot: u.fishSlot ?? prev.fishSlot` 和 `stepfunVoiceId: u.stepfunVoiceId ?? prev.stepfunVoiceId`。
- `lib/engineClient.ts`：`mergeCharactersPreserveVoice` 同样补上这两个字段。
- 两处都写了注释说明为什么必须保留。

## 涉及文件

- `lib/engine/director.ts`：合并角色时保留 Fish / StepFun 音色槽位。
- `lib/engineClient.ts`：客户端合并服务端返回角色时保留这两个槽位。
- `InfiPlotHANDOFF.md`：决策第 13 条、踩坑第 13 条、修改历史索引。
- `历史/InfiPlotHANDOFF-2026-12-18-2.md`：本文件。
- `AGENTS.md`：未改（Fish 选槽机制之前已写清楚）。

## 怎么验证的

- `pnpm typecheck` 通过（exit code 0）。
- 直接测 Fish 语音合成（读 `.env.local` 的配置，用和程序一样的请求格式 POST 到 `/v1/tts`，模型 `s3-pro-free`，`latency: normal`，`chunk_length: 200`）：
  - 旁白参考音 `fbe02f8306fc4d3d915e9871722a39d5`：HTTP 200，约 4.1 秒，68,127 字节，`audio/mpeg`，文件头是合法 MP3。
  - 陈然然参考音 `7a5e2b09b46e4d3680eddbe04380339f`：HTTP 200，约 2.2 秒，35,526 字节，`audio/mpeg`，合法 MP3。
- 看开发日志（`.next\dev\logs\next-development.log`）：
  - 05:09:20～05:09:24 共 6 次 `provision 陈然然: slot=f_teen_extra by=fallback ref=7a5e2b09…`，全在刷新后。
  - 05:13:35～05:13:39 已恢复为 5 次 `provision 陈然然: slot=f_teen_lead by=llm ref=7a5e2b09…`。
  - 05:09 之后 39 条 `[voice …] synth=…` 全部成功，耗时 820 毫秒～6.35 秒，中位数约 3.6 秒；没有一条 `Fish TTS` 报错、超时或 `synth failed`。
  - 结论：Fish 网络和接口正常，不是网络问题。

## 遗留问题 / 注意

- 修复前已经存进 IndexedDB 的旧存档里，丢掉的槽位本身找不回来（本地只存一份 slim 存档，没有旧版本快照）。如果刷新后仍看到 `by=fallback`，开新局或让 AI 重新设计该角色即可拿到 `by=llm` 的槽位；当前用户这局在 05:13 的日志里已经恢复成 `by=llm`。
- 没有做额外的「旧存档自动补槽」逻辑，因为按关键词补出来的槽位可能和 AI 原来选的不同（尤其主角/配角参考音不一样的年龄段），不如让用户重开或重新设计稳妥。
- 热更新后浏览器需要 F5 一次，新合并逻辑才会生效。
