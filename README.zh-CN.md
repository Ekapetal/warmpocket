# 暖袋 WarmPocket

[English](README.md) · **中文**

一个部署在 Gno.land 测试网上的链上红包与周期赠与协议。用户可以创建一次性红包，或创建按月 / 季度 / 年发放的成长基金、工资、奖励；领取人打开链接即可领取，创建者可以随时取消并取回未领取余额。

本项目为 Gnome Tavern Hackathon 参赛作品。**项目名不含 Gno 前缀**，不使用任何暗示官方背书的表述。

网页默认英文，右上角可一键切换中文。语言偏好保存在本机，也可通过 `?lang=zh` 预先指定；分享的领取链接会保留该语言选择。

## 功能一览

- **即领红包**：附上金额 → 生成分享链接 → 领取人一点即领。
- **周期心意**：按月 / 季 / 年，可设期数、首次领取日、**具体时刻**与**时区**（本地 / UTC / 指定时区），后续每期在同一日期与时间解锁。
- **定向或凭链接领取**：留空领取地址则持链接者可领；指定地址则仅该地址可领。
- **随时取消退款**：创建者随时可取消，未领取余额原路退回链上。
- **人群主题**：家庭暖心、恋人甜蜜、孩子成长、伙伴同事、粉丝社群，并支持自定义名称、称呼、图标与配色。
- **独立领取页**：持链接者只会看到一个安静的页面——会浮动的红包、点击开盖、领取成功的彩纸屑卡片，以及「返回主页」入口。另附 6 套红包动画风格（经典、霓虹、纸感、鎏金、花瓣、金币），可在 `web/envelope-styles.html` 预览。
- **双语零构建**：单个无依赖 HTML 文件，无需框架、打包器或任何密钥。

## 赛事契合点

| 评审维度 | 权重 | 本项目的对应设计 |
| --- | --- | --- |
| 技术质量 | 40% | 真实 Gno realm，资金由合约托管；EOA 校验 + OriginSend 校验 + RealmSend 付款；公开源码与链上交易可验证 |
| 用户吸引力 | 20% | 红包是高频、强分享场景；一次链接领取覆盖朋友、家人、孩子、同事、粉丝等人群 |
| 创意 | 20% | 把“红包”从一次性赠礼扩展为可自定义时间表的链上周期关怀，且保留取消退款 |
| 文档与演示 | 20% | README、链上 Render 页面、示例交易、演示脚本齐备 |

## 已部署地址

- 主站 / 主页：<https://nomadlab.site>
- 网页应用（子页面）：<https://warmpocket.nomadlab.site>
- 动画展示页：<https://warmpocket.nomadlab.site/envelope-styles>
- 网络：Onyx / Test17（`onyx-1`）
- RPC：`https://rpc.onyx.testnets.gno.land:443`
- 合约路径：`gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen`
- 链上页面：<https://latest.testnets.gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen>
- 部署交易哈希：`622D145B88C263D6FA65A0F01178420C302BA7BC73529F6AC67F7E1140A8431D`
- 部署高度：`1655670`

示例数据（已上链）：

- `welcome2026` —— 一次性红包，1 GNOT，已领取
- `grow2026plan` —— 成长基金，0.5 GNOT × 6 期，按月
- `gift2023` —— 一次性红包，2 GNOT，已被领取
- `plan2042` —— 成长基金，5 GNOT × 6 期，已领取首期

## 目录结构

```text
warmpocket/
├── README.md              # 英文主文档
├── README.zh-CN.md        # 中文版
├── realm/
│   ├── gnomod.toml
│   ├── warmpocket.gno        # 核心合约（旧路径）
│   ├── warmpocket_test.gno   # 单元测试
│   ├── gnomod-en.toml
│   ├── warmpocketen.gno      # 实际部署的合约（英文链上页）
│   └── warmpocketen_test.gno # 实际部署包的单元测试
├── web/
│   ├── index.html            # 零依赖双语单页应用
│   ├── envelope-styles.css   # 红包动画共享样式
│   └── envelope-styles.html  # 六套动画风格预览页
└── scripts/
    ├── deploy.mjs            # 部署合约
    ├── demo.mjs              # 生成链上演示数据
    ├── send-test.mjs         # 向指定地址发送红包（用于领取测试）
    ├── make-plan.mjs         # 按指定计划创建周期任务
    ├── refresh-demo.mjs      # 刷新链上演示记录
    ├── publish-github.mjs     # 通过 GitHub Contents API 发布仓库
    ├── push-github.sh         # 本地终端用的 git push 辅助脚本
    └── node_modules/         # 本地依赖，勿提交
```

## 合约接口

| 函数 | 说明 |
| --- | --- |
| `CreateInstant(code, title, theme, recipient, amount)` | 创建一次性红包，附带 `amount` ugnot |
| `CreatePlan(code, title, theme, recipient, amount, periodMonths, installments, startUnix)` | 创建周期计划，附带 `amount × installments` ugnot |
| `Claim(code)` | 领取红包或一期计划资金 |
| `Cancel(id)` | 创建者取消，未领取余额原路退回 |
| `GetGift(id)` / `GetByCode(code)` | 只读查询，供前端展示 |
| `Count()` / `IDAt(i)` | 只读分页遍历 |
| `Render(path)` | gnoweb 文本展示页（源码为英文版） |

安全约束：

1. 所有状态变更函数要求 `cur.Previous().IsUserCall()`，拒绝跨合约代理调用。
2. 入金通过 `unsafe.OriginSend().AmountOf("ugnot")` 校验，且必须与 EOA 校验成对出现。
3. 出金使用 `banker.NewBanker(banker.BankerTypeRealmSend, cur)`，从合约自身余额支付。
4. 领取码是 bearer secret；若同时指定领取地址，则只有该地址可领。

## 网页使用

1. 打开 `web/index.html`（可用任意静态服务器托管）。
2. 未连接钱包时自动进入演示模式，可体验完整交互，但不产生链上交易。
3. 必须通过 `http://` 或 `https://` 打开本页（本地服务器即可）。Adena 无法注入 `file://` 页面或嵌入式预览面板——若浏览器工具栏已显示扩展图标、但状态面板仍报"未检测"，请复制页面地址到普通浏览器标签页打开。状态面板会分别显示扩展 / 账户 / 网络状态，并提供「复制页面地址」按钮。
4. 点击带 Adena 官方图标的「连接 Adena 钱包」，钱包需切换到 Onyx 测试网（`onyx-1`），并在弹窗中批准连接。
5. 选择主题人群（家庭、恋人、孩子、同事、粉丝、自定义），填写标题、祝福语、金额。
6. 一次性红包：直接创建并复制链接；朋友打开 `?c=<领取码>` 页面即可领取。
7. 周期心意：选择每月 / 每季度 / 每年、期数、首次领取日、首次领取**时刻**与**时区**；表单下方会实时显示准确的解锁时刻。每期到账后由领取人点击领取。
8. 创建者可在“我的暖袋”中取消并退款（列表默认显示最新 4 条，其余通过「展开更多」查看）。
9. 顶栏可在 **EN / 中文** 之间切换；语言会被记住并写入分享链接。

只读查询使用 RPC 的 `vm/qeval`，无需钱包、无需 gas：

```bash
D=$(printf '%s' 'gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocket.GetByCode("welcome2026")' | base64 -w0)
curl -s "https://rpc.onyx.testnets.gno.land:443/abci_query?path=%22vm/qeval%22&data=%22$D%22"
```

## 本地复现

```sh
# 安装依赖（仅部署脚本需要）
npm install --prefix scripts @gnolang/gno-js-client@4.0.0 @gnolang/tm2-js-client@4.0.0

# 部署（脚本会在运行时读取上级目录的钱包说明文件，不会打印私钥）
node scripts/deploy.mjs

# 生成示例交易
node scripts/demo.mjs

# 可选：向指定地址发送红包 / 按指定计划创建周期任务
node scripts/send-test.mjs g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e 250000 myclaimcode
node scripts/make-plan.mjs myplancode g1mm2hly28c4hej6trj9xcum2jqju8hgw5as5p7e
```

如需用官方工具链运行测试：

```sh
cd realm
gno fmt ./...
gno lint ./...
gno test ./...
```

## 演示视频

**参赛视频：** [`demo/warmpocket-demo-metallic.mp4`](demo/warmpocket-demo-metallic.mp4)（93 秒，H.264，无背景金属字幕）。旧版 `warmpocket-demo.mp4` 与 `warmpocket-demo-gray-shadow.mp4` 保留供对比。

录制的演示视频完整走通 **Gno.land 测试网**流程，每一步都是**真实链上交易**（每笔都有可核验的 tx hash）：

| 时间 | 画面 |
| --- | --- |
| 0–4 秒 | 链上 Render 页面——礼物总数与示例记录 |
| 4–11 秒 | 网页首页：*Put your heart into an envelope that keeps time* |
| 11–21 秒 | 钱包连接到 Onyx 测试网（`onyx-1`） |
| 21–30 秒 | 选择「孩子成长」主题，设置按月、6 期、首次领取日期与时区 |
| 30–37 秒 | 创建计划——一笔签名交易，资金托管上链——并弹出分享对话框 |
| 37–44 秒 | 第二笔交易：周期计划创建成功 |
| 44–51 秒 | 领取方打开领取链接：独立的浮动红包页 |
| 51–60 秒 | 红包开盖——成功卡片与彩纸屑 |
| 60–69 秒 | 领取一期计划，状态显示 **Paid 1/6** |
| 69–77 秒 | 「我的暖袋」：每条记录带进度与下次解锁时间 |
| 77–85 秒 | 六种红包动画风格 |
| 85–94 秒 | 双语界面——英文优先，一键切中文 |

画面中的每个数字都是真实的：视频中的计划托管 5 GNOT × 6 期，已领取一期，剩余余额仍在 realm 中。

自行录制：

```sh
# 1. 启动网页服务
python -m http.server 8777 --directory web

# 2. 启动本地钱包桥接（签名并广播真实交易）
node scripts/wallet-bridge.mjs

# 3. 录制
npm install --prefix scripts playwright-core
node scripts/record-demo.mjs --out demo
```

`scripts/cut-demo.py` 会把原始素材剪成最终成片。

## 提交清单

- [x] 已部署到 Gno.land 测试网并提供部署链接（见上文）
- [x] 真实 Gno 组件：`warmpocket` realm，可调用且在链上真实托管资金
- [x] 说明项目做什么、如何使用的 README（本文件 + 英文版）
- [x] 简短项目描述（见下文）
- [x] 公开代码仓库 —— <https://github.com/Ekapetal/warmpocket>（本目录，不含 `node_modules` 与任何钱包文件）
- [x] 演示视频 —— `demo/warmpocket-demo-metallic.mp4`（93 秒，真实测试网交易），可上传
- [x] 主站 / 主页 —— <https://nomadlab.site>
- [ ] 在 **12 月 18 日 01:00 UTC** 前于 DoraHacks 提交，演示视频上传 metallic 版本

**简短描述（英文）**

> WarmPocket turns gifting into a scheduled, verifiable on-chain promise: send a one-off envelope, or set a monthly / quarterly / yearly care plan with a precise unlock date, time, and time zone. The recipient claims from a single clean link, the creator can cancel and refund at any time, and every step is verifiable on Gno.land.

## 已知限制

- Gno 链无法主动定时转账，周期计划采用“到期后由领取人触发领取”的 pull 模型；创建者资金始终由合约托管，不会被自动划走。
- 本项目部署在测试网；测试网可能重置，正式参赛提交前请再次确认部署链接可访问。
- Gno realm 无法原地升级（重复部署会返回 `PkgExistError`），因此线上 realm 使用全新包路径 `warmpocketen` 部署，其链上 Render 页面为英文优先；网页界面始终支持双语切换。
- 网页依赖 Adena 浏览器扩展；无钱包时提供演示模式，但演示模式不产生链上交易。
- 测试网 gas 成本不可忽略：单次领取约消耗 0.25 GNOT，录制演示建议使用较大金额（如 5 GNOT 以上），否则净额接近 0 容易被误解。
- 公开代码仓库已就绪：<https://github.com/Ekapetal/warmpocket>。钱包说明文件必须排除在仓库之外。

## 隐私与安全

仓库中不应包含 `Adena wallet *.txt`、`node_modules`、任何助记词或私钥。若该钱包说明文件曾外发，建议在赛事结束后更换钱包地址。
