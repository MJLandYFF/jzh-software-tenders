# 启东·江浙沪软件招标雷达 (JZH Software Tender Radar)

专为**江苏南通启东市**软件创业者与初创开发团队打造的**江浙沪软件类官方招标聚合、资质门槛诊断、智能适配排序与每日变更追踪系统**。支持手机端与电脑端自适应访问。

- 📱 **手机/电脑在线访问地址**：`https://mjlandyff.github.io/jzh-software-tenders/`

---

## 核心功能

1. **江浙沪官方标讯全覆盖（启东同城最高优先级）**
   - **主场核心**：南通市公共资源交易平台（含**启东分中心**、海门、崇川、通州、如东、如皋、海安）及江苏政采苏采云体系。
   - **1小时跨江圈**：上海政府采购网（覆盖上海市级及崇明、浦东、宝山、嘉定等 16 区）、苏南沿江城市圈。
   - **江浙全域**：江苏省各地市公共资源交易中心（南京、常州、泰州、淮安等）及浙江政府采购网（政采云全省 11 地市 90 县区）。
   - **精准过滤**：自动剔除装修、土建、物业、纯硬件采购等无关项目，聚焦**软件定制开发、微信小程序/APP/H5、网站与政务轻应用、信息化运维服务、数据与AI应用**。

2. **专为初创团队定制的智能排序与资质差距诊断**
   - 默认以 **「所在地：启东市 | 个人/初创团队（暂无专项资质） | 目标预算：≤5万 及 5~50万」** 为基准打分（0~100分）。
   - 自动拆解每条招标公告的：
     - ✅ **法定/强制投标资格**（识别“专门面向中小微企业”、免保证金、信用承诺制项目）
     - ⭐ **评分加分项（非强制）**（明确区分软著/本地响应加分与硬性门槛，避免初创团队被非强制条款劝退）
     - 🎯 **针对启东团队的投标建议与缺口补齐指南**
   - 内置 **「我的团队资质实时校准器」**：后续团队拿到软著、ISO、高企、CMMI 或调高目标预算（50~200万+）时，勾选即可实时重算所有项目匹配分与排序。

3. **采购人 & 代理机构联系方式一键直拨**
   - 自动提取官方公告正文中的**采购单位名称、地址、项目联系人、联系电话**及**代理机构电话**，手机端点击即可直接呼出拨号或一键复制。

4. **每日自动巡检更新 & 官网公告变更提醒**
   - 通过 **GitHub Actions**（[`.github/workflows/daily_sync.yml`](.github/workflows/daily_sync.yml)）每天北京时间 `08:00` 自动运行一次采集引擎。
   - 自动与前一日数据快照（`data/tenders.json`）进行字段级比对：一旦原招标信息在地方官网发生**更正、开标延期、预算调整、资格放宽或终止/流标重招**，立即写入 `changelog` 并在手机网页顶部弹出未读高亮提醒与 **变更前后对比（Before → After）**。

---

## 目录结构

```text
jzh-software-tenders/
├── index.html                        # 手机优先响应式主应用页面
├── assets/
│   ├── styles.css                    # 移动端/桌面端自适应样式系统
│   └── app.js                        # 实时重算评分、筛选、收藏跟进、变更未读红点逻辑
├── data/
│   ├── tenders.json                  # 最新官方标讯与变更记录 JSON（支持前端无缓存拉取）
│   └── tenders_bundle.js             # 首屏秒开与本地离线预览数据捆绑包
├── scripts/
│   └── fetch_tenders.py              # 多源官方招标采集、联系人/预算解析与变更检测引擎
├── .github/workflows/
│   └── daily_sync.yml                # GitHub Actions 每日定时更新与自动推送工作流
├── sync_now.bat                      # Windows 本地一键立即抓取并同步上线脚本
└── requirements.txt                  # Python 依赖清单
```

## 手动立即更新方式

- **云端手动触发**：在 GitHub 仓库页面点击 `Actions` → `Daily JZH Tender Sync & Change Monitor` → `Run workflow`。
- **本地一键同步**：在电脑上双击运行 `sync_now.bat`（会先执行 `fetch_tenders.py` 采集、再触发 `notify_digest.py` 晨报推送，最后自动提交推送至 GitHub Pages）。

## 云端鉴权与双人实时协作（Cloudflare Workers + D1）

- **云端 API 地址**：`https://jzh-tenders-api.evan1311427547.workers.dev`
- **已部署能力**：
  - 服务端加盐 SHA-256 密码校验 + HMAC-SHA256 签名令牌（`yff` / `nzy` 修改密码后手机与电脑全部设备立即生效）；
  - 双人共享跟进台账（认领负责人 `yff` / `nzy` / 双方协同、状态流转、联络备忘实时互通与署名）；
  - 个人偏好（资质校准、自定义哨兵词、已读变更）跨设备自动同步；
  - 离线或网络波动时自动优雅降级至浏览器本地缓存。
- **后端代码位置**：[`worker/src/index.js`](worker/src/index.js)、[`worker/schema.sql`](worker/schema.sql)、[`worker/wrangler.jsonc`](worker/wrangler.jsonc)。

## 每日微信 / 邮件晨报推送配置

复制 [`.env.example`](.env.example) 为 `.env`（已被 `.gitignore` 忽略，切勿提交密钥），按需填写以下任意通道即可：
- **PushPlus 微信推送**：填入 `PUSHPLUS_TOKEN`
- **Server酱 微信推送**：填入 `SERVERCHAN_KEY`
- **企业微信 / 钉钉群机器人**：填入 `WECOM_WEBHOOK` 或 `DINGTALK_WEBHOOK`
- **QQ 邮箱 / 通用 SMTP SSL**：填入 `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`（授权码）/ `SMTP_TO`

本地预览晨报效果（不外发）：
```powershell
python scripts/notify_digest.py --dry-run
```

## 本机每天早上自动更新（Windows 计划任务参考）

若 GitHub Actions 处于账号限额或账单暂停状态，可在管理员 PowerShell 中运行以下命令创建每天 08:15 自动巡检并推送的任务（按需手动执行）：
```powershell
schtasks /create /tn "JZH_Tender_Daily_Sync" /tr "d:\AI-Factory\jzh-software-tenders\sync_now.bat" /sc daily /st 08:15
```
