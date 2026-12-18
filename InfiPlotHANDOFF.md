# InfiPlot 项目交接文档（HANDOFF）

> 最后更新：2026-12-18（下午：Fish 配音按参考音色重做；本地改动已推送到 GitHub fork）
> 项目位置：`F:\AI\AIstory`
> 给下一个接手的人（或 AI）：先读完这份文档再动手。

## 一、这个项目是做什么的

InfiPlot 是一个「AI 互动视觉小说 / 文字冒险游戏」网页应用。玩家自己输入剧情设定、选主角、选画风，点「开始」后，AI 会自动写故事、生成场景图和人物立绘、给角色和旁白配音，玩家一路点着看剧情、做选择。界面是中文的，有首页（选预设故事或自定义）和游戏页（看剧情、点画面互动）。

技术底子：Next.js 16（React 19 + TypeScript）。服务器不保存游戏进度，整个游戏状态都由浏览器带着走、每次请求发给服务器。目录里还有 `AGENTS.md`，是原项目作者写的开发规则，改引擎/提示词之前要看。

## 二、现在做到哪一步（2026-12-18）

本地已经能完整玩：

1. 文字模型换成本机的 **basalt**（端口 47631，模型 qwen4-35b-a3b-uncensored），不用花钱的在线文字接口。
2. 图片走 **moark（模力方舟）的 z-image-turbo**（`https://api.moark.com/v1`，2026-12-18 接入，已真实开局验证）。旧的智谱 CogView 配置已从 `.env.local` 换掉，但代码里的适配还留着，随时可以换回去。
3. 配音接入 **Fish Audio**：音色全部来自 `F:\AI\AIAudio\ReferanceVoice` 里的参考音色文件。旁白固定用 `fbe02f8306fc4d3d915e9871722a39d5`；角色按「性别（男/女）× 年龄（老年/中年/青年/少年/童年）× 主角/配角」共 20 个槽位分配（加上旁白一共 21 个）。AI 写角色时直接挑槽位，挑不到就按角色的声音描述（`voiceDescription`）自动打分兜底；带旁白的台词会拆成「旁白引子 + 台词」两段播。首页 6 套预置卡（中/英/日文）已全部写入槽位。
4. 游戏页支持键盘（→ / 空格 / 回车 前进，← / 退格 回退）和手柄（A / 右 前进，B / 左 回退，长按连发）。
5. 修过两个「点了没反应 / 启动失败」的大坑（见下面「踩过的坑」）。
6. 用户在 2026-12-16 确认「可以正常输入剧情、开始剧情了」。

**还没做的**：
- 2026-12-18 下午：本地全部改动已提交到 `main` 分支并推送到用户的 GitHub fork（`https://github.com/wind886688/infiplot`，远程名 `fork`，提交 `d48bf0c`）。原来的 `origin` 仍指向原作者仓库 `zonghaoyuan/infiplot`，以后推送请用 `git push fork main`（当前 `main` 已默认跟踪 `fork/main`）。`.env.local` 在忽略名单里，没有上传，密钥只留在本机。
- 网页自带的「自带配音密钥（BYO）」只支持小米 TTS，不支持 Fish；Fish 用的是服务器 `.env.local` 里的密钥。
- moark 的 z-image-turbo 只能「看文字画图」，**不会参考**之前的场景图或人物立绘（没有视觉连续性锚定，同一个角色在不同场景里长相可能飘）。它按张收费，没有水印，也不会过期。
- moark 只返回 base64 图片数据，不返回图片网址，所以图片直接塞在返回数据里（每张约 1～1.5MB，一局 `/api/start` 响应约 4MB），之后每次请求也会带着走，比 Runware 那种「网址/UUID」方式重。目前能正常玩；以后嫌慢可以把图片存到图床换成网址。
- 2026-12-18 顺手修了服务端配音的 `FileReader is not defined`（见下面第 8 条），现在旁白和角色都能出声了。
- 点画面触发的「视觉互动」需要本机 8790 端口的视觉模型，那个服务不归本项目管；不开只会少一点玩法，不影响基本流程。
- `pnpm lint` 在当前 Next 16 下用不了（Next 16 取消了 lint 子命令），体检请用 `pnpm typecheck`。

## 三、关键文件和入口

| 位置 | 干什么的 |
| --- | --- |
| `启动游戏.bat` | **日常启动入口**：起本地文字模型（没开的话）+ 起网页服务 + 自动打开浏览器 |
| `结束游戏.bat` | 关掉 3000 端口的网页服务 |
| `E:\DeskBox\模型启动器\启动AI故事.bat` | 桌面快捷方式指向的旧入口，现在只负责转调上面的 `启动游戏.bat` |
| `app/[locale]/page.tsx` | 首页（预设卡片、自定义表单、点开始） |
| `app/[locale]/play/page.tsx` | 游戏页（对话推进、配音播放、手柄/键盘、预加载） |
| `components/PlayCanvas.tsx` | 游戏画面组件（旁白引子、跳过引子） |
| `lib/config.ts` | 读 `.env.local` 里的各项配置 |
| `lib/engine/director.ts` | 故事总导演：排班、并行、拼装每一幕 |
| `lib/engine/agents/` | 各个 AI 角色（策划、写作、角色设计、分镜、画画） |
| `lib/tts-client/fish.ts` | Fish Audio 配音：21 个音色槽、选音色、合成请求 |
| `scripts/enrich-firstacts-fish.mjs` | 给首页预置卡批量写入 `fishSlot`（离线、不花钱、可重复跑） |
| `lib/tts-client/index.ts` | 判断用哪家配音（fish / stepfun / xiaomi） |
| `lib/ai-client/image.ts` | 图片生成：Runware / OpenAI 兼容 / 原生 OpenAI 三条路；含智谱、moark 的尺寸适配，支持 `url` 和 `b64_json` 两种返回 |
| `.env.local` | **密钥和接口地址**（不进 git，真值不写进任何文档） |
| `docs/排查记录-首页按钮无反应与页面刷新.md` | 两个启动/页面故障的排查记录 |
| `InfiPlotHANDOFF.md` | 本文件 |

### 当前 `.env.local` 的关键配置（值用占位符）

- `TEXT_BASE_URL=http://127.0.0.1:47631/v1`，`TEXT_API_KEY=<占位>`，`TEXT_MODEL=qwen4-35b-a3b-uncensored`
- `VISION_BASE_URL=http://127.0.0.1:8790/v1`，`VISION_MODEL=<占位>`（可选，服务不在也不影响开局）
- `IMAGE_BASE_URL=https://api.moark.com/v1`，`IMAGE_MODEL=z-image-turbo`，`IMAGE_PROVIDER=openai_compatible`，`IMAGE_API_KEY=<占位>`
- `TTS_BASE_URL=https://api.fish.audio`，`TTS_API_KEY=<占位>`，`TTS_MODEL=<占位>`
- `TTS_VOICE_MAP=<占位，旁白/角色默认音色 id>`（可选）
- 没有配 Supabase 的 `NEXT_PUBLIC_SUPABASE_URL / PUBLISHABLE_KEY`，所以**登录功能关闭**，谁打开本机页面都能直接玩。

改完 `.env.local`：开发模式下 Next 会自动重读（日志里出现 `Reload env: .env.local`）；正式运行时必须重启网页服务才生效。

## 四、怎么运行和测试

### 日常启动（给用户）

1. 双击桌面上的 AI 故事快捷方式，或者双击 `F:\AI\AIstory\启动游戏.bat`。
2. 会弹出一个黑窗口，先自动把本地文字模型拉起来（约 45～60 秒加载），再起网页服务；窗口里看到 `Ready` 后浏览器会自动打开 `http://localhost:3000`。
3. 如果文字模型还在加载，稍等十几秒再点「开始」，否则 AI 写不出剧情。
4. 玩完关掉：双击 `F:\AI\AIstory\结束游戏.bat` 关网页服务；文字模型可以在它自己的小窗口里关，或跑 `F:\basalt\stop_basalt.bat`。

新启动脚本会自动处理这些情况：
- 3000 端口已经开着 → 不再重复启动，直接打开浏览器。
- 47631 文字模型没开 → 自动调用 `F:\basalt\start_basalt.bat`（新窗口，加载完会停在那里，不用管）。
- `node_modules` 丢了 → 自动 `pnpm install`。

### 给开发者/助手的命令（在 `F:\AI\AIstory` 里跑）

```powershell
pnpm typecheck        # 类型检查，改完代码必跑
pnpm exec next dev --webpack   # 手动起开发服务器（必须带 --webpack）
pnpm enrich:firstacts:fish     # 改了音色槽或选音色规则后，重写预置卡的角色槽位（可加 -- --dry-run 先看）
git status            # 看改了哪些文件
```

### 怎么确认真的好了

- `http://127.0.0.1:3000/` 返回 200，首页能看到 30 张故事卡片，输入框能打字，点「开始」不会刷新页面。
- 浏览器开发者工具 Console 里没有红色报错。
- `http://127.0.0.1:47631/v1/models` 返回的内容里模型状态是 `ready`（刚启动时是 `loading`）。
- 真正开局一次，能出字、能出图、能出声，就算通过。

## 五、做过哪些决定和改动

1. **文字模型用本机 basalt**：不花钱、数据不出本机；代价是启动要等约 1 分钟，显存/内存占用大（32GB 内存的机器刚好够用）。
2. **图片用 moark z-image-turbo**（2026-12-18 起）：用户指定接入，质量好、无水印、出图约 7～12 秒。代价是不能参考参考图（纯文字生图），且只回 base64。智谱 CogView 的适配保留在代码里作备选。
3. **配音用 Fish Audio 的 17 个固定参考音色**：角色设计时让 AI 直接选槽位，选不到或失效就用关键词打分兜底；旁白单独一个槽。没有用「每个角色克隆一个新声音」，因为那样太慢、太贵。
4. **旁白引子和台词拆两段播**：为了旁白用旁白音色、角色用角色音色；前奏最多等 8 秒，超时就先播台词，避免卡住。
5. **开发服务器固定用 webpack 模式**（`package.json` 的 `dev` 已改成 `next dev --webpack`）：Turbopack 加载 Google 字体有 bug，会让整个页面 JS 失效。
6. **启动逻辑只保留一份**：放在 `F:\AI\AIstory\启动游戏.bat`；桌面启动器目录里那份只是转发，避免以后改了这头忘了那头。
7. **moark 接入方式**（只改了 `lib/ai-client/image.ts` 和配置，没动引擎）：
   - 新增 `ASPECT_DIALECTS` 里的 `moark.com` 条目：横屏发 `width:1280, height:720`，竖屏发 `width:720, height:1280`。**不能发 `size`**，发了会 400「参数无效 'size'」。
   - 对 moark 请求自动加 `X-Failover-Enabled: true` 请求头（照官方示例）。
   - 返回解析同时认 `data[0].url` 和 `data[0].b64_json`；后者按文件头识别真实格式（moark 实际回 PNG），包成 `data:image/png;base64,...` 直接给前端显示。
   - 重试判断里加了中文「参数 / 无效」关键词，平台用中文报参数错时也能触发「去掉尺寸重试」。
   - 验证：`pnpm typecheck` 通过；直接调接口确认 1024x1024、1280x720、720x1280 都能出图；真实 `POST /api/start` 63 秒返回 200，日志两次生图都打到 `api.moark.com/v1/images/generations`，场景图 1280x720、角色立绘 1280x720 都是 moark 画的，画面正常。
8. **修了服务端配音的 `FileReader is not defined`**（2026-12-18）：`lib/tts-client/fish.ts` 和 `lib/tts-client/stepfun.ts` 里的 `arrayBufferToBase64` 原来用的是浏览器才有的 `FileReader`，接口跑在 Node 上根本没有这个对象，导致每次配音都失败、自动降级成静音。改成 `Uint8Array` + 分段 `String.fromCharCode` + `btoa`，Node 和浏览器都能用。验证：`POST /api/beat-audio`（旁白）返回 200、`audio/mpeg`、33,854 字节，日志 `[voice test-narr-1] synth=2954ms`，不再报错。`lib/exportAudio.ts` 里的 FileReader 是浏览器导出音频用的，不用改。
9. **Fish 配音按参考音色重做**（2026-12-18 下午）：用户要求旁白用 `fbe02f8306fc4d3d915e9871722a39d5`，角色按年龄、性别、主角/配角分配，音色取自 `F:\AI\AIAudio\ReferanceVoice`（参考 `F:\AI\AIAudio\Drama3\配音测试` 的思路：文件上传成 Fish 参考音色，文件名就是 reference_id）。
   - 音色表（`lib/tts-client/fish.ts` 的 `FISH_SLOTS`）从原来 17 个（部分还是旧 id）改成 21 个：旁白 1 个 + 男 10 个 + 女 10 个（性别 × 老年/中年/青年/少年/童年 × 主角/配角，五档年龄都有主角和配角）。所有 id 都用参考文件夹里现在这版「起伏」音色；`F:\AI\AIAudio\Drama3\配音测试\备份-平版` 里的旧版不用。
   - 选音色规则：给 AI 的提示词里列出 20 个角色槽（旁白不让 AI 选）；AI 直接填 `fishSlot`。AI 没填、填错、或角色是预置卡里自带的小米音色时，由 `pickFishSlot(voiceDescription, 角色名, { lead })` 兜底：先看性别词，再看年龄（支持「约六十出头」「七八岁」这类中文数字），再看主角/配角词，最后按是不是第一个角色（主角）定。原来的兜底函数拼出来的 id 是 `m_middle_extra` 这种，和真实槽位 `m_mid_extra` 对不上，已修。
   - 有 3 个角色的声音描述是模板句（“请根据角色名「X」推断其性别…”），脚本里人工指定：立绘版 `f14` 混沌之音 → `m_old_extra`（低沉沙哑、有回响的无形存在）；立绘版 `f26` 精灵（银叶）→ `f_child_extra`（巴掌大的小精灵）；立绘版 `m17` 洛琳 → `f_young_extra`（被追赶的年轻女性）。模板句会被打分函数忽略（否则“女性向/男性向”会被误当成性别）。
   - 预置卡：新增 `scripts/enrich-firstacts-fish.mjs`（`pnpm enrich:firstacts:fish`），6 个目录共写入 441 个角色槽位、改动 318 张卡。中文两套按声音描述打分（第一个人物算主角），英文、日文版照抄同编号卡同编号角色的槽位。每套人数：普通版 63 人、立绘版 84 人。
   - 验证：`pnpm typecheck` 通过；36 条各年龄性别的声音描述全部选中预期槽位；25 种「性别×年龄×主配」组合全是合法槽位；`/api/beat-audio` 实测旁白（63,111 字节）、男童配角（48,065 字节）、中年女配（41,377 字节）都返回 200 且是 mp3；真实 `POST /api/start` 69.2 秒返回 200，60 岁上下的祝伯拿到 `m_old_extra`（参考音色 `617543ad…`），28 岁的陈默拿到 `m_young_lead`（`530a14ad…`），AI 乱写的一个角色名也按兜底拿到合法音色 `f_young_extra`（`faccba1a…`）。
10. **修了「开局第一句旁白没有配音，第二句起才有」**（2026-12-18）：`components/PlayCanvas.tsx` 里原来有一条规则——只要配音到达时这一句的字已经全部显示完（`typingDone`），就把配音当成「来晚了」直接不播，怕玩家读完了又被念一遍。可开局时第一句的配音是现合成的，日志显示它用了 7.6 秒（其余句子 1～4 秒，因为在它之后并行合成、玩家读第一句时已经准备好），文字早就显示完了，于是第一句被吞掉。现在改成：只有玩家**自己点击跳过打字**的那一句才不补播；文字自然显示完的，配音晚到也照常补播，并且把已经显示完的字「钉住」（调用 `skipTypewriter()`），免得配音元数据到了以后文字又从头打一遍。改动：`useTypewriter` 不变，新增 `skippedByUserRef`，两处点击跳过的地方置真，换句时清零。`pnpm typecheck` 通过。注意：当时日志里只有耗时记录，不记录角色用了哪个音色槽；2026-12-18 下午已补上诊断日志（见第 11 条）。
11. **给 Fish 选音色加了诊断日志**（2026-12-18）：为了查「某个角色最后用了哪个音色、是谁选的」，改了三处（只加日志，不改选音色的逻辑）：
    - `lib/tts-client/fish.ts` 的 `fishProvision`：每次给角色定音色打一行 `[fish] provision 角色名: slot=槽位 by=forced|llm|fallback ref=参考id desc="声音描述前80字"`。`by=llm` 是 AI 直接选的槽位；`by=fallback` 是 AI 没选或选错、由关键词打分兜底；`by=forced` 是旁白固定槽。
    - `lib/engine/agents/characterDesigner.ts` 的 `designCharacterCard`：Fish 模式下打一行 `[charDesigner 角色名] fishSlot llm="AI原样填的槽位" valid=true/false voiceDescription="前100字"`，用来看 AI 是没填还是填错。
    - `lib/engine/voice.ts` 的 `synthesizeBeat`：每句合成完的耗时后面加上实际用的音色，例如 `[voice b18] synth=3239ms fishSlot=f_young_extra ref=faccba1a`。
    - 日志位置：`F:\AI\AIstory\.next\dev\logs\next-development.log`（每行一条 JSON，看 `message` 字段）。`pnpm typecheck` 通过。
    - 首次用新日志查到的情况：某局角色设计阶段只设计了「陈圆圆」（`[charDesigner 陈圆圆] design LLM`），但台词里说话人写的是「圆圆」，名字对不上，被当成「没设计过的临时角色」走 `provisionVoiceForName`，声音描述是模板句「请根据角色名「圆圆」推断…」；模板句会被打分函数当成空描述，于是默认「女 + 青年 + 配角」→ `f_young_extra`（参考音色 `faccba1a…`，青年女配），日志为 `[fish] provision 圆圆: slot=f_young_extra by=fallback`。即：不是 AI 选错槽，而是这个角色根本没走 AI 选槽，走的是兜底默认值。根子上的小毛病是「说话人名字（圆圆）和设计好的角色名（陈圆圆）不一致时会被当成两个人」——这条还没改，只是查清楚了。

## 六、踩过的坑（很重要）

1. **页面能打开，但点按钮没反应、页面刷新、输入的字消失**
   → 不是网络也不是数据问题。是 Turbopack 编译 Google 字体失败，客户端 JS 没跑起来，表单变成了浏览器默认提交。
   → 解决：`pnpm dev` 改成 `pnpm exec next dev --webpack`，删掉 `.next` 文件夹重启。详细过程见 `docs/排查记录-首页按钮无反应与页面刷新.md`。

2. **启动时黑窗口报 `Command "next" not found`**
   → 旧启动脚本写的是「进入脚本自己所在的文件夹」，而它自己在 `E:\DeskBox\模型启动器`，那里没有项目的依赖。
   → 解决：脚本开头必须 `cd /d "F:\AI\AIstory"`。新脚本已经这样写了。

3. **批处理文件（`.bat`）的格式坑**
   → 必须是 Windows 换行（CRLF），否则会冒出一堆 `'le' is not recognized...` 之类的怪报错。
   → `.bat` 里尽量别写中文；写了中文要么存成 UTF-8 并在开头 `chcp 65001`，要么干脆用英文路径。这次就因为把中文文件名存成了 `??.bat`，`?` 被当成通配符，误匹配到了「停止.bat」。
   → 用工具写 `.bat` 时，写完记得把换行转成 CRLF。

4. **`.next` 缓存损坏**：报 `Unexpected non-whitespace character after JSON` 之类的错，删掉 `F:\AI\AIstory\.next` 再启动即可。

5. **3000 端口被占**：先跑 `Get-NetTCPConnection -LocalPort 3000` 看是谁占的；新脚本检测到已监听会直接开浏览器。

6. **Node 里没有 `btoa`**：Fish 合成返回的音频要用 `FileReader` 转 base64，别在服务端用 `btoa`。

7. **文档和代码里的密钥**：真密钥只在 `.env.local`，任何文档、提交、聊天里都用占位符。

8. **moark 生图的三个脾气**（2026-12-18 实测）
   → 它不认 `size`，只认 `width`/`height`（宽高都试过 1024、1280x720、720x1280，正常）。
   → 它只回 `b64_json`，不回 `url`；老代码只认 `url`，会报「No image URL」，所以必须走新加的 base64 分支。
   → 它回的是 PNG，哪怕你按 jpg 去存；前端用 `data:image/png;base64,...` 没问题。

9. **服务端配音全部变成静音，日志报 `FileReader is not defined`**（2026-12-18）
   → 接口跑在 Node（服务器端）里，`FileReader` 只有浏览器才有；`fish.ts`、`stepfun.ts` 用它把音频转 base64，所以必挂。`btoa` 在 Node 22 和浏览器里都有，可以放心用。
   → 以后写「接口和浏览器共用」的代码，别用 `FileReader`、`window`、`document` 这类浏览器专属的东西。

10. **Fish 选音色的两个小坑**（2026-12-18）
    → 旧兜底函数把「中年」拼成 `middle`，可真实槽位 id 是 `mid`（`m_mid_extra`、`f_mid_lead` 等），一选中年的角色就会拿到一个不存在的音色。现在统一拼 `mid`。
    → 少数角色的声音描述是一句模板（“请根据角色名「X」推断其性别…”），里面同时出现“女性向/男性向”（这是说游戏面向谁，不是角色性别）。打分前先识别并丢掉模板句，否则会分错性别。
    → 预置卡自带的小米样例音色在 Fish 下不会被直接用：服务器会按 `fishSlot` 重新登记 Fish 音色。所以改了 `fishSlot` 之后不需要重做卡里的 `voice` 字段。

11. **Fish 选音色的诊断日志和「玩家自带小米 TTS」冲突**（2026-12-18）
    → 新增日志：`[charDesigner 名字] fishSlot llm="..." valid=true/false voiceDescription="..."` 和 `[fish] provision 名字: slot=... by=llm/fallback/forced ref=... desc="..."`。`by=fallback` 表示 AI 没给出合法槽位、走了关键词兜底；`by=forced` 只用于旁白。
    → 现象：日志里陈圆圆、圆圆全是 `by=fallback`，而且开场时没有登记任何角色音色。原因是浏览器 localStorage 里还留着旧的小米自带 key（`infiplot:tts`），页面开场请求带了 `clientTts:true`，服务器就把 TTS 配置整个丢掉，CharacterDesigner 看不到 Fish 音色清单，开场也不登记音色；等自带小米 key 失败回退到服务器时，只能用兜底打分。
    → 修复：`lib/config.ts` 新增 `loadRequestEngineConfig(clientTts)`，`/api/start`、`/api/scene`、`/api/insert-beat` 都改用它。服务器本身跑 Fish 时，即使客户端带了 `clientTts:true` 也保留 Fish 配置（Fish 的「登记」只是本地查表，不联网、不花钱）；服务器是小米/StepFun 时仍然按原样丢掉。
    → 修复：`lib/engine/director.ts` 在孤儿说话人兜底之前做两步规范化：① 把 `speaker === session.playerName` 的台词改回 `"你"`，并从 `activeCharacters` 去掉玩家名；② 说话人是某个已设计角色名的唯一前缀/后缀（如「圆圆」对「陈圆圆」）时，改写为正式角色名，复用已设计好的音色，不再另建孤儿音色。
    → 已验证：带 `clientTts:true` 调 `/api/start`（短测试故事），日志显示 `fishSlot llm="m_young_lead" valid=true`、`[fish] provision 顾言: slot=m_young_lead by=llm`，说明 LLM 选槽位已生效。
    → 「土豆」是设置里的「玩家名字」：`components/PlayCanvas.tsx:249-250` 把说话人为 `"你"` 的台词署名换成玩家名字；玩家自己的台词本来就不配音（不给「你」生成立绘/配音是项目约定）。在设置里清空玩家名字就显示回「你」，填「陈立」就显示陈立。

## 七、怎么退回上一版

- 小范围退回某个文件：`git diff -- <文件>` 看改了什么，再 `git checkout -- <文件>` 还原（会丢掉这个文件的所有未提交改动，先确认）。
- 整体退回到最后一次提交：`git stash -u`（把改动先存起来，以后还能取回），或 `git reset --hard HEAD`（**直接丢弃所有未提交改动，慎用**）。
- `.env.local` 不在 git 里，退回代码不会动它；改坏了要自己手动改回。
- 旧的桌面启动脚本原本只有 6 行（`cd /d "%~dp0"` + 打开浏览器 + `call pnpm exec next dev --webpack`），已经不能用了，不建议退回去。

## 八、下一步建议

1. 确认新启动脚本在**用户真实双击快捷方式**的场景下没问题（本轮已由助手用命令行验证：3000 和 47631 都起来了，首页返回 200）。
2. 可以考虑把这一轮改动整理成一次提交，方便以后退回。
3. 如果想省掉每次 1 分钟的文字模型加载，可以研究让 basalt 常驻或开机自启（注意显存/内存占用）。
4. 视觉互动（点画面）需要 8790 端口的视觉模型，要用的话得把那个服务也拉起来。
5. 想换回智谱 CogView：把 `.env.local` 的 `IMAGE_BASE_URL` 改回 `https://open.bigmodel.cn/api/paas/v4`、`IMAGE_MODEL=cogview-3-flash`、填旧 key，删掉 `IMAGE_PROVIDER` 那行，等自动重读即可。
6. 玩的时候如果觉得「人物在不同场景里长得不一样」，那是 moark 纯文字生图、不参考立绘导致的，属于平台能力限制；想要人物一致就得换回支持参考图的模型（Runware 或原生 OpenAI gpt-image）。
7. Fish 音色槽目前是「男 10 + 女 10 + 旁白 1」。如果以后想换某个音色，把新参考文件上传 Fish 拿到 id，改 `lib/tts-client/fish.ts` 的 `FISH_SLOTS` 里对应那一行，再跑一次 `pnpm enrich:firstacts:fish` 即可。
8. 本机文字模型偶尔会把玩家「你」误当成一个叫「你说」的角色写进角色表（2026-12-18 实测遇到一次）。这不影响配音（兜底会给它合法音色），但属于文字模型抽风；如果经常出现，可以在角色整理的代码里把名字带「你」的假角色过滤掉。
