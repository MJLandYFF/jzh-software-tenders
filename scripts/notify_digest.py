#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
启东 · 江浙沪软件招标雷达 — 每日微信 / 邮件晨报推送引擎（纯标准库，零额外依赖）

支持通道（在 .env 或环境变量中配置任意一个或多个即自动启用）：
  1. PushPlus 微信推送：PUSHPLUS_TOKEN
  2. Server酱 微信推送：SERVERCHAN_KEY
  3. 企业微信群机器人：WECOM_WEBHOOK
  4. 钉钉群机器人：DINGTALK_WEBHOOK
  5. QQ 邮箱 / 通用 SMTP SSL：SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_TO

用法：
  python scripts/notify_digest.py            # 自动读取 .env 并推送已启用的通道
  python scripts/notify_digest.py --dry-run  # 仅在终端预览晨报内容，不实际发送
"""

import argparse
import datetime as dt
import html
import json
import os
import re
import smtplib
import sys
import urllib.parse
import urllib.request
from email.header import Header
from email.mime.text import MIMEText
from pathlib import Path
from typing import Any, Dict, List, Tuple

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "tenders.json"
ENV_PATH = ROOT / ".env"
SITE_URL = "https://mjlandyff.github.io/jzh-software-tenders/"


def load_dotenv(env_file: Path) -> None:
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def strip_emojis(text: str) -> str:
    return re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u2604\u2607-\u26FF\u2700-\u27BF]+", "", str(text or "")).strip()


NON_SOFTWARE_RE = re.compile(
    r"消防设施|消防维保|消控室|灭火系统|大屏维保|电子大屏|LED屏|无线系统|通信专用|前期物业|"
    r"智能化工程|智能化系统工程|智能化项目|智能化采购与安装|办公区域智能化|改造工程智能化|"
    r"建筑智能化|楼宇智能化|弱电工程|弱电智能化|智能制造产业园|厂房部分|高低压配电|配电设备|码头工程|岸电|新型城镇化|"
    r"视频监控|平安乡村|配套监控|监控系统|监控扩容|访客安防|安消一体化|硬件运维|硬件平台|发布终端|"
    r"终端及网络|终端运维|会议系统硬件|办公设备|成套设备|服务器及超融合|超融合|硬件采购|及设备采购|硬件部分|设备维护|核心设备更新|网络及信息化维护|基础支撑配套|机房建设|机房运维|电子政务机房|外网线路|线路租赁|内容编辑|"
    r"X射线|射线系统|摄影系统DR|DR机|双能X线|骨密度仪|血管造影|DSA|生物质气化|炭化系统|烟气在线监测|CEMS|校准装置|"
    r"档案整理|档案资料整理|数字化加工|资料数字化|古籍数字化|档案扫描|纸质档案|"
    r"第三方测评|软件测评|等保测评|密评|护网行动|财务审计|审计服务|诊断服务|第三方质检|网络安全服务|安全保障服务|"
    r"环评|生态环境影响|影响报告表|拟批准公示",
    re.I,
)


def is_active_biddable(t: Dict[str, Any]) -> bool:
    title = str(t.get("title") or "")
    nt = str(t.get("notice_type") or "")
    method = str(t.get("procurement_method") or "")
    if any(k in nt for k in ("成交", "结果", "终止", "流标", "废标")):
        return False
    if method == "单一来源":
        return False
    if "软件部分" not in title and NON_SOFTWARE_RE.search(title):
        return False
    days_left = t.get("days_left")
    if isinstance(days_left, (int, float)) and days_left < 0:
        return False
    return True


def format_contact_brief(t: Dict[str, Any]) -> str:
    p = t.get("purchaser") or {}
    a = t.get("agency") or {}
    phone = p.get("contact_phone") or a.get("contact_phone") or ""
    person = p.get("contact_person") or a.get("contact_person") or ""
    if phone:
        return f"{person + ' ' if person and '详见' not in person else ''}{phone}"
    return "详见官网原文"


def build_digest(data: Dict[str, Any]) -> Tuple[str, str, str]:
    meta = data.get("meta") or {}
    tenders = data.get("tenders") or []
    changelog = data.get("changelog") or []
    updated_at = meta.get("updated_at") or dt.datetime.now().strftime("%Y-%m-%d %H:%M")
    today_str = dt.datetime.now().strftime("%Y-%m-%d")

    active = [t for t in tenders if is_active_biddable(t)]
    active.sort(key=lambda x: (1 if x.get("is_qidong") else 0, int(x.get("base_match_score") or 0)), reverse=True)

    qd_active = [t for t in active if t.get("is_qidong")]
    top_high = [t for t in active if int(t.get("base_match_score") or 0) >= 85 and not t.get("is_qidong")][:5]
    if not top_high:
        top_high = [t for t in active if not t.get("is_qidong")][:5]
    urgent_3d = [t for t in active if isinstance(t.get("days_left"), (int, float)) and 0 <= t["days_left"] <= 3][:6]
    recent_changes = changelog[:5]

    title = f"启东·江浙沪软件招标晨报（{today_str}）| 启东在招{len(qd_active)}条"

    lines: List[str] = [
        f"# {title}",
        f"- 巡检时间：{updated_at}",
        f"- 在招软件标：{len(active)} 条 | 启东本地：{len(qd_active)} 条 | 变更预警：{len(changelog)} 条",
        f"- 在线查看与一键拨号：{SITE_URL}",
        "",
        "## 一、启东本地重点在招标讯",
    ]
    if qd_active:
        for i, t in enumerate(qd_active[:8], 1):
            badge = "[新增] " if t.get("is_today_new") else ""
            dl = f"剩余{int(t['days_left'])}天" if isinstance(t.get("days_left"), (int, float)) else (t.get("deadline_date") or "待正式公告")
            lines.append(
                f"{i}. {badge}{strip_emojis(t.get('title'))} "
                f"| 预算：{t.get('budget_text') or '待查'} | 截止：{dl} | 电话：{format_contact_brief(t)}"
            )
    else:
        lines.append("今日暂无新的启东本地在招软件标讯。")

    lines.append("")
    lines.append("## 二、江浙沪高匹配精选（>=85分 Top 5）")
    if top_high:
        for i, t in enumerate(top_high, 1):
            lines.append(
                f"{i}. [{int(t.get('base_match_score') or 0)}分 · {t.get('city') or t.get('province')}] "
                f"{strip_emojis(t.get('title'))} | 预算：{t.get('budget_text') or '待查'}"
            )
    else:
        lines.append("暂无新增高匹配外地标讯。")

    lines.append("")
    lines.append("## 三、官网更正 / 延期 / 变更提醒")
    if recent_changes:
        for i, c in enumerate(recent_changes, 1):
            lines.append(f"{i}. [{c.get('change_label') or '变更'}] {strip_emojis(c.get('title'))} — {strip_emojis(c.get('summary'))}")
    else:
        lines.append("近期暂无重大变更公告。")

    lines.append("")
    lines.append("## 四、3天内即将截止提醒")
    if urgent_3d:
        for i, t in enumerate(urgent_3d, 1):
            d_left = int(t["days_left"])
            day_label = "今日截止" if d_left == 0 else f"剩{d_left}天"
            lines.append(f"{i}. [{day_label}] {strip_emojis(t.get('title'))} | {format_contact_brief(t)}")
    else:
        lines.append("暂无 3 天内临近截止的在招标讯。")

    md_body = "\n".join(lines)

    html_lines = [
        '<div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.65;color:#0F172A;max-width:680px;">',
        f'<h2 style="margin:0 0 8px;color:#0C1E35;">{html.escape(title)}</h2>',
        f'<p style="margin:0 0 12px;color:#475569;font-size:13px;">巡检时间：{html.escape(updated_at)} · 在招 {len(active)} 条 · 启东 {len(qd_active)} 条 · 变更 {len(changelog)} 条<br/>直达链接：<a href="{html.escape(SITE_URL)}">{html.escape(SITE_URL)}</a></p>',
    ]
    for line in lines[5:]:
        if line.startswith("## "):
            html_lines.append(f'<h3 style="margin:14px 0 6px;color:#0C1E35;font-size:15px;border-bottom:1px solid #E2E8F0;padding-bottom:4px;">{html.escape(line[3:])}</h3>')
        elif line:
            html_lines.append(f'<p style="margin:4px 0;font-size:13px;">{html.escape(line)}</p>')
    html_lines.append("</div>")
    html_body = "\n".join(html_lines)

    return title, md_body, html_body


def post_json(url: str, payload: Dict[str, Any]) -> Tuple[bool, str]:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return 200 <= resp.status < 300, resp.read().decode("utf-8", errors="ignore")[:180]
    except Exception as exc:
        return False, str(exc)


def send_pushplus(token: str, title: str, html_body: str) -> Tuple[bool, str]:
    return post_json(
        "https://www.pushplus.plus/send",
        {"token": token, "title": title, "content": html_body, "template": "html"},
    )


def send_serverchan(sendkey: str, title: str, md_body: str) -> Tuple[bool, str]:
    data = urllib.parse.urlencode({"title": title, "desp": md_body}).encode("utf-8")
    req = urllib.request.Request(f"https://sctapi.ftqq.com/{sendkey}.send", data=data, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return 200 <= resp.status < 300, resp.read().decode("utf-8", errors="ignore")[:180]
    except Exception as exc:
        return False, str(exc)


def send_wecom(webhook: str, md_body: str) -> Tuple[bool, str]:
    return post_json(webhook, {"msgtype": "markdown", "markdown": {"content": md_body[:3800]}})


def send_dingtalk(webhook: str, title: str, md_body: str) -> Tuple[bool, str]:
    return post_json(webhook, {"msgtype": "markdown", "markdown": {"title": title, "text": md_body[:3800]}})


def send_smtp(title: str, html_body: str) -> Tuple[bool, str]:
    host = os.environ.get("SMTP_HOST", "").strip()
    port = int(os.environ.get("SMTP_PORT", "465").strip() or "465")
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASS", "").strip()
    to_raw = os.environ.get("SMTP_TO", "").strip() or user
    if not (host and user and password and to_raw):
        return False, "SMTP 参数不完整"
    recipients = [x.strip() for x in to_raw.split(",") if x.strip()]
    msg = MIMEText(html_body, "html", "utf-8")
    msg["Subject"] = Header(title, "utf-8")
    msg["From"] = user
    msg["To"] = ", ".join(recipients)
    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=15) as server:
                server.login(user, password)
                server.sendmail(user, recipients, msg.as_string())
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                server.starttls()
                server.login(user, password)
                server.sendmail(user, recipients, msg.as_string())
        return True, f"已发送至 {len(recipients)} 个邮箱"
    except Exception as exc:
        return False, str(exc)


def main() -> int:
    parser = argparse.ArgumentParser(description="启东·江浙沪软件招标雷达 每日晨报推送")
    parser.add_argument("--dry-run", action="store_true", help="仅打印预览不实际发送")
    args = parser.parse_args()

    load_dotenv(ENV_PATH)

    if not DATA_PATH.exists():
        print(f"[WARN] 未找到数据文件：{DATA_PATH}")
        return 0

    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    title, md_body, html_body = build_digest(data)

    if args.dry_run:
        print(md_body)
        return 0

    channels_run = 0
    pushplus_token = os.environ.get("PUSHPLUS_TOKEN", "").strip()
    if pushplus_token:
        ok, info = send_pushplus(pushplus_token, title, html_body)
        print(f"[PushPlus] {'OK' if ok else 'FAIL'}: {info}")
        channels_run += 1

    sc_key = os.environ.get("SERVERCHAN_KEY", "").strip()
    if sc_key:
        ok, info = send_serverchan(sc_key, title, md_body)
        print(f"[ServerChan] {'OK' if ok else 'FAIL'}: {info}")
        channels_run += 1

    wecom_url = os.environ.get("WECOM_WEBHOOK", "").strip()
    if wecom_url:
        ok, info = send_wecom(wecom_url, md_body)
        print(f"[WeCom] {'OK' if ok else 'FAIL'}: {info}")
        channels_run += 1

    ding_url = os.environ.get("DINGTALK_WEBHOOK", "").strip()
    if ding_url:
        ok, info = send_dingtalk(ding_url, title, md_body)
        print(f"[DingTalk] {'OK' if ok else 'FAIL'}: {info}")
        channels_run += 1

    if os.environ.get("SMTP_HOST", "").strip() and os.environ.get("SMTP_USER", "").strip():
        ok, info = send_smtp(title, html_body)
        print(f"[SMTP] {'OK' if ok else 'FAIL'}: {info}")
        channels_run += 1

    if channels_run == 0:
        print("[INFO] 未检测到任何推送通道配置（可复制 .env.example 为 .env 后填写 Token/SMTP），本次跳过外发。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
