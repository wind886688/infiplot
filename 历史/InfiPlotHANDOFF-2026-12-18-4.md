# InfiPlot 修改记录 2026-12-18（第 4 份）：给玩家自己的台词加配音

## 改了什么、为什么改

用户反馈：自己在游戏里的对白（界面昵称「土豆」）没有配音，希望按自己扮演的人物判断该用什么音色。

原因不是配音接口坏了，而是引擎一直把玩家当成「第二人称」：玩家的话统一写成 `"你"`，并且规定玩家不进 `characters` 列表、不生成立绘、不配音。`app/[locale]/play/page.tsx` 的 `fetchBeatAudio` 只从 `session.characters` 里按说话人名字找音色，`"你"` 永远找不到，所以玩家台词被静默跳过。

## 做法

1. 新增 `PlayerVoiceProfile` 和 `Session.playerVoice`，和角色列表完全分开。玩家仍然不进 `characters`、不生成立绘，只是多一份自己的音色档案：
   - `voiceDescription`：文字模型写的声音描述；
   - `fishSlot?` / `stepfunVoiceId?`：选中的槽位或预置音色；
   - `voice?`：服务端 provision 出来的实际音色（Fish 路径故意不发给前端）。
2. 新增 `lib/engine/agents/playerVoice.ts` 的 `designPlayerVoice()`：
   - 让文字模型从 `StoryState.protagonist` + `worldSetting` 推断玩家扮演人物的性别、年龄、是不是主角；
   - 明确禁止拿界面昵称（例如「土豆」）当判断依据；
   - Fish 只允许 `_lead` 主角槽，StepFun 从 32 个预置音色里选；
   - 没配置配音时直接返回 `undefined`，不影响文字流程；
   - 任何 LLM 失败、JSON 解析失败都降级，不抛错。
3. `directScene()` 末尾：只有这一局还没有 `playerVoice` 时才调用一次 `designPlayerVoice()`，结果通过 `SceneResponse.playerVoice` / `StartResponse.playerVoice` 回给前端；已有档案时不重复设计、不回传。
4. 新增 `POST /api/player-voice`：给旧存档补档案。页面打开时如果 `session.playerVoice` 不存在，就调一次；每局只试一次，失败只打警告。
5. 前端：
   - `isPlayerSpeaker()` 把 `"你"` 和 `session.playerName` 都认成玩家；
   - `playerVoiceSpeaker()` 把档案包成一个临时「说话人」交给 `fetchBeatAudio`；
   - Fish 只发 `fishSlot`，不发 `voice`，让服务端按槽位重新 provision；
   - 如果旧档案没有 `fishSlot` 或误存了 `_extra`，用 `pickFishSlot(..., { lead: true })` 兜底成主角槽。
6. 存档：`stripSessionVoices()` 保留 `playerVoice` 但剥掉体积大的 `voice`；预取、开局、换场景都带着 `playerVoice` 走；自动存档指纹把 `playerVoice` 算进去，避免补到音色后不保存。
7. `AGENTS.md` 同步改了规则：不再写「玩家不配音」，改成「玩家不生成图片/立绘、不进 `characters`，玩家台词只走 `Session.playerVoice`」。

## 涉及文件

- `lib/types/index.ts`
- `lib/engine/prompts.ts`
- `lib/engine/director.ts`
- `lib/engine/orchestrator.ts`
- `lib/engine/index.ts`
- `lib/engine/agents/playerVoice.ts`（新建）
- `lib/engineClient.ts`
- `lib/persistence/sessionSlim.ts`
- `lib/tts-client/index.ts`
- `app/[locale]/play/page.tsx`
- `app/api/player-voice/route.ts`（新建）
- `AGENTS.md`
- `InfiPlotHANDOFF.md`
- `历史/InfiPlotHANDOFF-2026-12-18-4.md`（本文件）

## 怎么验证的

- `pnpm typecheck` 通过。
- `pnpm lint` 仍然不可用：Next 16 已移除 `next lint`，报 `Invalid project directory provided, no such directory: F:\AI\AIstory\lint`。
- `POST /api/player-voice`（测试 session：38 岁单亲父亲，`playerName: "土豆"`）返回 200：
  - `voiceDescription`：男性、38 岁中年、低沉温厚略带沙哑……
  - `fishSlot: "m_mid_lead"`
  - `voice.referenceId: "59cb5986671546eaa6ca8ae6f29f6d22"`
- `POST /api/beat-audio`（玩家台词「这间教室，还是和那年一样。」）返回 200、`audio/mpeg`、42,213 字节。
- 真实页面日志（`F:\AI\AIstory\.next\dev\logs\next-development.log`）：
  - `[fish] provision player: slot=m_mid_lead by=llm ref=59cb5986671546eaa6ca8ae6f29f6d22`
  - `[voice b12] synth=4149ms fishSlot=m_mid_lead ref=59cb5986`
  - b9 / b6 / b15 / b18 等玩家台词也都成功合成。
- 说明：玩家在合成日志和请求里用 `"player"` 作为角色名，不显示成「土豆」，避免昵称影响选音色。

## 遗留问题 / 注意

- **BYO 小米配音（浏览器自带密钥）那条路没有单独复测**：新逻辑支持，但没有真实浏览器实测。
- 旧存档如果在 bug 期间已经写进了「没有 `fishSlot`」的 `playerVoice`，客户端会用 `pickFishSlot(..., { lead: true })` 兜底；能出声、会用主角槽，但不一定能还原成最初 AI 选的那个槽。
- 玩家音色只按「主角设定」推断，不参考玩家自己的性别/年龄设置；如果用户希望「按我本人的声音」而不是「按我扮演的角色」，需要再加一个设置项。
- 日志里仍有 React 的 `useEffect changed size between renders` 警告（`page.tsx` 附近），和本次功能无关，但后续值得单独排查。
