# InfiPlot 修改记录 2026-12-18（第 5 份）：修复 Fish/小米逐句混音

## 改了什么、为什么改

用户反馈同一角色只有少数台词听起来音色不对，且其他同角色台词正常。排查发现浏览器仍保存有效的小米自带配音设置 `infiplot:tts`（只确认配置存在，未读取或输出密钥）。旧逻辑按每句分别尝试小米，失败才转用服务端 Fish，因此一句小米成功、另一句小米失败时会悄悄混用两种音色。

用户此前已指定此项目使用 Fish Audio 参考音色，所以服务器配置为 Fish 时现在以 Fish 为整局统一配音来源；原有小米设置保留但不在 Fish 服务端会话中使用。服务器不是 Fish 时，仍保留小米 BYO 的使用方式。BYO 确实被选中时，如果某一句合成失败，不再悄悄把该句换成服务端另一家声音，而是保持静音并增加现有静音提示计数。

## 做法

1. `lib/engineClient.ts`：`getTtsProvider()` 不再因为浏览器存在小米 TTS 配置而直接返回 `xiaomi`，而是查询 `/api/tts-provider`，让游戏页知道服务器真实服务商。
2. `app/[locale]/play/page.tsx`：记录这次 provider 探测的 Promise。存在已保存 BYO 设置时，首批角色配音等探测完成后再决定服务商，避免开场几句走小米、后续才切到 Fish。服务器返回 `fish` 时禁用逐句 BYO 路径，统一请求 Fish。BYO 路径自身失败时不再跨服务商 fallback。
3. 不改、不清除 `infiplot:tts` 中用户保存的密钥配置；代码日志只记 beat id 和错误，不输出密钥。

## 涉及文件

- `lib/engineClient.ts`
- `app/[locale]/play/page.tsx`
- `InfiPlotHANDOFF.md`
- `历史/InfiPlotHANDOFF-2026-12-18-5.md`（本文件）

## 怎么验证的

- 浏览器本地存储安全检查只打印了 `presetId=payg`、密钥存在与长度，没有打印真实密钥。
- `pnpm typecheck`：通过。
- `GET http://127.0.0.1:3000/api/tts-provider`：返回 `{"provider":"fish"}`，确认当前网页服务器使用 Fish。
- `pnpm lint`：失败，原因是当前 Next 16 项目脚本仍运行 `next lint`，Next 把 `lint` 当作目录并报 `Invalid project directory provided, no such directory: F:\AI\AIstory\lint`；交接文档已记录这是 Next 16 取消该命令导致的已知情况。
- 刷新游戏页后的真实端到端声音一致性：待验证。

## 遗留问题 / 注意

- 浏览器中的当前音频只存活于页面内存，故事自动存档不保存音频本体。刷新游戏页会重新按当前 provider 生成要播放的声音；无需关闭整个服务。
- 如果服务器 provider 查询失败，则采用保守行为：继续 BYO，但 BYO 单句失败不会转去其他服务商，避免再次混音。
