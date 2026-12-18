# InfiPlot 修改记录 2026-12-18（第 6 份）：修正角色对白被当成旁白

## 改了什么、为什么改

用户反馈当前陈然然的一句明确对白仍用旁白音色播放，并提供原句：“一颗一颗数着倒。倒到我说停。你别拦我，我数的比谁都清楚，我算过一百三十一天，没错过。”检查后发现游戏画面显示完整角色名和冒号，但旧解析器只接受带成对引号的 `陈然然：「台词」` 格式；缺少引号时，整段会进入 `narration`，因此 UI 与配音都按旁白处理。

## 修复方式

1. 新增 `lib/dialogue.ts`：对白只在冒号前精确命中已知角色名时才识别；支持有/无引号的对白，不接受未知名称、空台词或“陈然然看着钟表：……”这类冒号叙述。
2. `lib/engine/stream/proseSplitter.ts`：保留原有带引号规则，并增加“无引号但角色名精确匹配本场 cast / character intents”的兜底；未知名字仍是旁白。
3. `app/[locale]/play/page.tsx`：读取旧故事和 OAuth 恢复进度时，检查历史纯旁白 beat；仅把已知 NPC 名开头的 `姓名：台词` 改成 `speaker/line`。昵称（如“土豆”）和“你”不会进入 NPC 名单。
4. 迁移采用复制修改，保持 beat id、next/choices、visitedBeatIds、storyStateAfter、当前剧情与选择进度不变。旧音频合成请求会取消，页面中的旧音频对象会释放，对应 `.infiplot` 预制音轨会剔除；同场景音频重算后按角色音色合成。迁移后的旧存档允许自动保存。
5. 旧存档修复会提高专用的 `dialogueAudioRefreshToken`，由它触发同场景重新合成；正常音频刷新仍监听场景 id。这样既能捕捉 id 不变的存档修复，又避免普通 InsertBeat 创建新 Scene 对象时清空整场已缓存音频并重复请求 TTS。

## 涉及文件

- `lib/dialogue.ts`（新增）
- `lib/engine/stream/proseSplitter.ts`
- `app/[locale]/play/page.tsx`
- `InfiPlotHANDOFF.md`
- `历史/InfiPlotHANDOFF-2026-12-18-6.md`（本文件）

## 怎么验证的

- `pnpm typecheck`：通过。
- `pnpm lint`：项目脚本仍运行 `next lint`，Next.js 16.2.7 将 `lint` 当作目录并报 `Invalid project directory provided, no such directory: F:\\AI\\AIstory\\lint`；这是现有命令配置不兼容，未改脚本，lint 未完成。
- 临时 TypeScript smoke check：通过无引号对白、带引号对白、未知说话人、普通叙述冒号、空台词、多行混合文本六类断言；另检查旧存档迁移保留选项图、beat id、访问记录、故事记忆及玩家昵称。
- 测试脚本已删除，没有作为临时产物留在项目中。
- 没有直接在用户浏览器里刷新并试听这条原存档，因此最终实际听感仍需用户刷新当前游戏页后确认；不需要新开故事。

## 遗留问题

用户刷新正在玩的页面后，代码会从本机存档读取并自动修补这类对白、重新合成角色声线；本次尚未观察到用户侧播放确认。
