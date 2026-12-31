#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
启东·江浙沪软件招标雷达 — 多源官方招标自动采集、变更比对与初创适配度评分引擎
覆盖范围：
1. 南通市公共资源交易平台（含启东分中心、海门、崇川、通州、如东、如皋、海安）
2. 江苏省各市公共资源交易平台（南京、常州、泰州、淮安及苏南跨江联动区县）
3. 上海政府采购网（政采云官方接口 · 覆盖市级及崇明、浦东、宝山等16区）
4. 浙江政府采购网（政采云官方接口 · 覆盖杭州、宁波、嘉兴、湖州、绍兴、温州、金华等11市及县市）

每日由 GitHub Actions 自动执行一次：
- 拉取最新软件/信息化/小程序/网站/数据/运维类招标采购及更正公告
- 解析预算金额、截止时间、采购人及联系电话、代理机构及联系电话、特定资格门槛
- 与上一版快照 data/tenders.json 自动比对，生成新增与变更对比记录（changelog）
- 针对【启东初创团队 / 暂无专项资质 / 50万及5万以下优先】计算实时匹配度评分并排序
- 输出 data/tenders.json 与 data/tenders_bundle.js 供前端网页与手机端直接读取
"""

from __future__ import annotations

import datetime as dt
import hashlib
import html as html_lib
import io
import json
import os
import re
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
import urllib3

try:
    import pymupdf as _pymupdf  # PyMuPDF (fitz replacement)
except Exception:
    try:
        import fitz as _pymupdf
    except Exception:
        _pymupdf = None

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
TENDERS_JSON_PATH = DATA_DIR / "tenders.json"
TENDERS_BUNDLE_PATH = DATA_DIR / "tenders_bundle.js"

BEIJING_TZ = dt.timezone(dt.timedelta(hours=8))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/html, application/xhtml+xml, */*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}

# 强软件类正向关键词（去掉“智能/维保/系统/平台/数字化/网络安全”等过宽泛化词）
SOFTWARE_POS_KEYWORDS = [
    "软件", "小程序", "公众号", "APP", "H5", "网站", "门户", "网页版",
    "应用开发", "定制开发", "软件开发", "系统开发", "接口开发",
    "信息系统", "管理系统", "管理平台", "业务系统", "业务平台", "服务平台",
    "云平台", "云服务", "SaaS", "一网通办", "一网统管", "协同办公",
    "HIS", "电子病历", "OA系统", "政务大模型", "大模型", "AI软件",
    "算法", "智能分类", "智能调度", "系统改造", "系统升级", "系统适配",
    "系统维护", "软件运维", "系统运维", "信息化运维", "正版化",
    "数据治理", "数据分析", "数据接口", "驾驶舱", "知识库",
    "虚拟仿真", "数字身份", "数字证书", "苏服办", "智慧政协", "智慧云平台",
    "电子政务", "信息化建设", "信息化平台", "信息化项目",
    "数字化平台", "数字化项目", "数字化管理", "数字化监管", "数字化子系统",
]

# 8 大类非软件公司业务负向排除词
EXCLUDE_NEG_KEYWORDS = [
    # 工程 / 装修 / 物业 / 基建
    "室内装修", "装修工程", "土建", "绿化养护", "树木", "苗木", "庭院灯", "路灯",
    "物业管理", "物业服务", "前期物业", "保安服务", "保洁", "食堂", "食材", "配送服务",
    "空调采购", "电梯采购", "家具采购", "办公桌椅", "车辆采购", "公务用车",
    "路面", "桥梁", "河道", "水土保持", "房屋修缮", "防水工程", "消防改造施工",
    "外墙", "沥青", "混凝土", "管网施工", "连廊改造", "厨房", "护手霜", "课桌椅",
    "光伏板", "沉降观测", "基坑监测", "污水尾水", "泵站", "病死畜禽", "垃圾分类",
    "标识标牌", "商业保险", "质量检测", "建筑材料", "电梯检测", "勘察设计",
    "储备库", "稳评", "可研", "服装采购", "印刷服务", "广告制作", "试剂耗材",
    # 建筑弱电 / 智能化施工安装工程
    "智能化工程", "智能化系统工程", "智能化项目", "智能化采购与安装",
    "办公区域智能化", "改造工程智能化", "建筑智能化", "楼宇智能化",
    "弱电工程", "弱电智能化", "智能化设备采购", "智能制造产业园", "厂房部分",
    "高低压配电", "配电设备", "码头工程", "岸电", "新型城镇化",
    # 消防 / 大屏 / 通信无线等硬件设施维保
    "消防设施", "消防维保", "消控室", "灭火系统", "大屏维保", "电子大屏",
    "LED屏", "无线系统", "通信专用",
    # 安防监控 / 纯硬件运维 / 终端网络设备
    "视频监控", "平安乡村", "配套监控", "监控系统", "监控扩容",
    "访客安防", "安消一体化", "硬件运维", "硬件平台", "发布终端",
    "终端及网络", "终端运维", "会议系统硬件", "办公设备", "成套设备",
    "服务器及超融合", "超融合", "计算机采购", "硬件采购", "及设备采购", "硬件部分",
    "设备维护", "核心设备更新", "网络及信息化维护", "基础支撑配套", "机房建设", "机房运维",
    "电子政务机房", "外网线路", "线路租赁", "内容编辑",
    # 医疗器械与工业成套设备
    "医疗设备采购", "X射线", "射线系统", "摄影系统DR", "DR机", "双能X线",
    "骨密度仪", "血管造影", "DSA", "药械", "超声", "核磁", "CT设备",
    "内窥镜", "呼吸机", "克隆挑选仪", "挑选仪", "生物质气化", "炭化系统",
    "烟气在线监测", "CEMS", "校准装置",
    # 纸质档案 / 古籍人工数字化扫描加工
    "档案整理", "档案资料整理", "数字化加工", "资料数字化", "古籍数字化",
    "档案扫描", "纸质档案",
    # 第三方测评 / 审计 / 管理诊断咨询 / 纯安全服务
    "第三方测评", "软件测评", "等保测评", "密评", "护网行动",
    "财务审计", "审计服务", "诊断服务", "第三方质检",
    "网络安全服务", "安全保障服务",
    # 环评及非招投标公示
    "环评", "生态环境影响", "影响报告表", "拟批准公示", "未入围公示",
]

# 排除已完结且非更正类的纯历史归档公告（保留采购公告、磋商、询价、竞价、更正、意向、计划）
EXCLUDE_NOTICE_KEYWORDS = [
    "合同公告", "履约验收", "验收公告", "政府网站工作年度报表", "运维指引", "操作手册",
    "成交公告", "中标结果", "中标公告", "中标公示", "结果公告", "结果公示", "评标结果公示", "最高限价公示", "工程监理", "施工监理", "工程总承包",
]

# 江浙沪城市与距离启东（江苏南通启东市）的地理圈层映射
CITY_GEO_MAP: Dict[str, Tuple[str, str, str, int]] = {
    # keyword -> (province, city, district, approx_km_from_qidong)
    "启东": ("江苏", "南通市", "启东市", 0),
    "吕四": ("江苏", "南通市", "启东市", 28),
    "海门": ("江苏", "南通市", "海门区", 38),
    "崇明": ("上海", "上海市", "崇明区", 35),
    "崇川": ("江苏", "南通市", "崇川区", 78),
    "通州": ("江苏", "南通市", "通州区", 68),
    "南通开发": ("江苏", "南通市", "南通开发区", 72),
    "苏锡通": ("江苏", "南通市", "苏锡通园区", 65),
    "如东": ("江苏", "南通市", "如东县", 88),
    "如皋": ("江苏", "南通市", "如皋市", 115),
    "海安": ("江苏", "南通市", "海安市", 138),
    "南通": ("江苏", "南通市", "南通市本级", 78),
    "太仓": ("江苏", "苏州市", "太仓市", 75),
    "常熟": ("江苏", "苏州市", "常熟市", 92),
    "张家港": ("江苏", "苏州市", "张家港市", 108),
    "昆山": ("江苏", "苏州市", "昆山市", 105),
    "吴江": ("江苏", "苏州市", "吴江区", 138),
    "苏州": ("江苏", "苏州市", "苏州市本级", 120),
    "浦东": ("上海", "上海市", "浦东新区", 85),
    "宝山": ("上海", "上海市", "宝山区", 82),
    "嘉定": ("上海", "上海市", "嘉定区", 95),
    "杨浦": ("上海", "上海市", "杨浦区", 88),
    "虹口": ("上海", "上海市", "虹口区", 90),
    "黄浦": ("上海", "上海市", "黄浦区", 92),
    "静安": ("上海", "上海市", "静安区", 92),
    "徐汇": ("上海", "上海市", "徐汇区", 98),
    "长宁": ("上海", "上海市", "长宁区", 96),
    "普陀": ("上海", "上海市", "普陀区", 95),
    "闵行": ("上海", "上海市", "闵行区", 106),
    "松江": ("上海", "上海市", "松江区", 118),
    "青浦": ("上海", "上海市", "青浦区", 115),
    "奉贤": ("上海", "上海市", "奉贤区", 116),
    "金山": ("上海", "上海市", "金山区", 132),
    "上海": ("上海", "上海市", "上海市本级", 92),
    "江阴": ("江苏", "无锡市", "江阴市", 130),
    "宜兴": ("江苏", "无锡市", "宜兴市", 185),
    "无锡": ("江苏", "无锡市", "无锡市本级", 142),
    "靖江": ("江苏", "泰州市", "靖江市", 132),
    "泰兴": ("江苏", "泰州市", "泰兴市", 150),
    "兴化": ("江苏", "泰州市", "兴化市", 195),
    "泰州": ("江苏", "泰州市", "泰州市本级", 175),
    "常州": ("江苏", "常州市", "常州市本级", 165),
    "溧阳": ("江苏", "常州市", "溧阳市", 205),
    "扬州": ("江苏", "扬州市", "扬州市本级", 205),
    "镇江": ("江苏", "镇江市", "镇江市本级", 200),
    "丹阳": ("江苏", "镇江市", "丹阳市", 185),
    "南京": ("江苏", "南京市", "南京市本级", 255),
    "东台": ("江苏", "盐城市", "东台市", 168),
    "盐城": ("江苏", "盐城市", "盐城市本级", 220),
    "淮安": ("江苏", "淮安市", "淮安市本级", 295),
    "宿迁": ("江苏", "宿迁市", "宿迁市本级", 355),
    "徐州": ("江苏", "徐州市", "徐州市本级", 450),
    "连云港": ("江苏", "连云港市", "连云港市本级", 390),
    "平湖": ("浙江", "嘉兴市", "平湖市", 148),
    "嘉善": ("浙江", "嘉兴市", "嘉善县", 145),
    "海宁": ("浙江", "嘉兴市", "海宁市", 175),
    "桐乡": ("浙江", "嘉兴市", "桐乡市", 172),
    "海盐": ("浙江", "嘉兴市", "海盐县", 162),
    "嘉兴": ("浙江", "嘉兴市", "嘉兴市本级", 155),
    "湖州": ("浙江", "湖州市", "湖州市本级", 190),
    "德清": ("浙江", "湖州市", "德清县", 205),
    "长兴": ("浙江", "湖州市", "长兴县", 200),
    "安吉": ("浙江", "湖州市", "安吉县", 225),
    "杭州": ("浙江", "杭州市", "杭州市本级", 225),
    "西湖区": ("浙江", "杭州市", "西湖区", 225),
    "滨江": ("浙江", "杭州市", "滨江区", 228),
    "余杭": ("浙江", "杭州市", "余杭区", 222),
    "萧山": ("浙江", "杭州市", "萧山区", 230),
    "慈溪": ("浙江", "宁波市", "慈溪市", 215),
    "余姚": ("浙江", "宁波市", "余姚市", 228),
    "宁波": ("浙江", "宁波市", "宁波市本级", 245),
    "上虞": ("浙江", "绍兴市", "上虞区", 232),
    "诸暨": ("浙江", "绍兴市", "诸暨市", 260),
    "柯桥": ("浙江", "绍兴市", "柯桥区", 228),
    "绍兴": ("浙江", "绍兴市", "绍兴市本级", 230),
    "舟山": ("浙江", "舟山市", "舟山市本级", 275),
    "义乌": ("浙江", "金华市", "义乌市", 315),
    "东阳": ("浙江", "金华市", "东阳市", 320),
    "金华": ("浙江", "金华市", "金华市本级", 335),
    "台州": ("浙江", "台州市", "台州市本级", 365),
    "玉环": ("浙江", "台州市", "玉环市", 390),
    "临海": ("浙江", "台州市", "临海市", 355),
    "温岭": ("浙江", "台州市", "温岭市", 385),
    "温州": ("浙江", "温州市", "温州市本级", 450),
    "乐清": ("浙江", "温州市", "乐清市", 435),
    "瑞安": ("浙江", "温州市", "瑞安市", 462),
    "衢州": ("浙江", "衢州市", "衢州市本级", 395),
    "丽水": ("浙江", "丽水市", "丽水市本级", 415),
}

OFFICIAL_PORTALS = [
    {
        "group": "核心主场（启东市 & 南通各区县）",
        "items": [
            {
                "name": "南通市公共资源交易平台（含启东分中心）",
                "city": "启东市 / 南通全域",
                "url": "http://ggzyjy.nantong.gov.cn/",
                "note": "启东本地政采、国企采购、镇村零星项目核心官方平台（不见面开标）",
                "priority": "home",
            },
            {
                "name": "江苏政府采购网（苏采云 · 南通/启东专区）",
                "city": "启东市 / 江苏省",
                "url": "http://www.ccgp-jiangsu.gov.cn/",
                "note": "江苏省级及13地市、县区政府采购法定发布与苏采云投标入口",
                "priority": "home",
            },
            {
                "name": "启东市人民政府 — 自主采购公告（限额以下/部门分散采购）",
                "city": "启东市",
                "url": "http://www.qidong.gov.cn/qdsrmzf/zzcg/zzcg.html",
                "note": "启东各委办局、乡镇街道、医院学校自行采购及限额以下软件微标主站",
                "priority": "home",
            },
            {
                "name": "启东市人民政府 — 采购前市场询价公告",
                "city": "启东市",
                "url": "http://www.qidong.gov.cn/qdsrmzf/cgqxj/cgqxj.html",
                "note": "启东即将发标的软件开发/网络安全/云平台市场询价与前期需求对接入口",
                "priority": "home",
            },
        ],
    },
    {
        "group": "1小时跨江经济圈（上海全境 & 苏州沿江四市）",
        "items": [
            {
                "name": "上海政府采购网（上海政采云平台）",
                "city": "上海市及崇明/浦东/宝山等16区",
                "url": "http://www.zfcg.sh.gov.cn/",
                "note": "崇启大桥1小时直达！免费注册政采云供应商即可参与电子集市及磋商",
                "priority": "near",
            },
            {
                "name": "上海市公共资源交易中心",
                "city": "上海市全域",
                "url": "https://www.shggzy.com/",
                "note": "上海国企、事业单位、信息化建设综合招标汇总平台",
                "priority": "near",
            },
            {
                "name": "苏州市公共资源交易平台（含太仓/常熟/昆山/张家港）",
                "city": "苏州市全域",
                "url": "http://ggzy.suzhou.gov.cn/",
                "note": "沪苏通大桥直连太仓/常熟，中小微软件定制需求极旺盛",
                "priority": "near",
            },
        ],
    },
    {
        "group": "江苏省各地市官方交易平台（13地市全覆盖）",
        "items": [
            {"name": "江苏省公共资源交易平台", "city": "江苏省本级及各市汇总", "url": "http://jsggzy.jszwfw.gov.cn/", "note": "全省统一汇聚平台", "priority": "prov"},
            {"name": "南京市公共资源交易平台", "city": "南京市", "url": "http://njggzy.nanjing.gov.cn/", "note": "省会高校、科研院所及委办局软件标密集", "priority": "prov"},
            {"name": "无锡市公共资源交易中心（含江阴/宜兴）", "city": "无锡市", "url": "http://ggzy.wuxi.gov.cn/", "note": "苏南制造业与政务数字化项目集中", "priority": "prov"},
            {"name": "常州市公共资源交易平台", "city": "常州市", "url": "http://ggzy.changzhou.gov.cn/", "note": "支持远程不见面开标", "priority": "prov"},
            {"name": "泰州市公共资源交易平台（含靖江/泰兴）", "city": "泰州市", "url": "http://ggzy.taizhou.gov.cn/", "note": "毗邻南通，县区轻量化软件采购多", "priority": "prov"},
            {"name": "扬州市公共资源交易平台", "city": "扬州市", "url": "http://ggzyjyzx.yangzhou.gov.cn/", "note": "扬州市及高邮/仪征/宝应官方标讯", "priority": "prov"},
            {"name": "镇江市公共资源交易平台", "city": "镇江市", "url": "http://ggzy.zhenjiang.gov.cn/", "note": "镇江及丹阳/句容/扬中官方标讯", "priority": "prov"},
            {"name": "盐城市公共资源交易平台（含东台）", "city": "盐城市", "url": "https://ggzy.yancheng.gov.cn/", "note": "沿海邻市，东台紧邻南通海安", "priority": "prov"},
            {"name": "淮安市公共资源交易平台", "city": "淮安市", "url": "http://ggzy.huaian.gov.cn/", "note": "苏北电子化不见面磋商项目", "priority": "prov"},
            {"name": "徐州 / 宿迁 / 连云港政府采购专区", "city": "苏北各市", "url": "http://www.ccgp-jiangsu.gov.cn/jiangsu/cggg_search.html", "note": "通过江苏政采网统一检索与苏采云远程投标", "priority": "prov"},
        ],
    },
    {
        "group": "浙江省各地市官方采购平台（政采云11市90县区一网通投）",
        "items": [
            {
                "name": "浙江政府采购网（政采云 · 全省11地市及县市总入口）",
                "city": "杭州/宁波/嘉兴/湖州/绍兴/温州/金华/台州/舟山/衢州/丽水",
                "url": "https://zfcg.czt.zj.gov.cn/",
                "note": "浙江最大优势：全省共用一套政采云账号！包含大量5万以下竞价与5~50万应用软件开发项目",
                "priority": "prov",
            },
            {
                "name": "浙江省公共资源交易服务平台",
                "city": "浙江省全域",
                "url": "https://ggzy.zj.gov.cn/",
                "note": "浙江省级及11地市国企、工程数字化招标平台",
                "priority": "prov",
            },
            {
                "name": "嘉兴市公共资源交易中心（含平湖/嘉善/海宁/桐乡）",
                "city": "嘉兴市",
                "url": "https://jxszwsjb.jiaxing.gov.cn/",
                "note": "浙北紧邻上海，距启东车程约1.5~2小时",
                "priority": "near",
            },
        ],
    },
]


def now_beijing() -> dt.datetime:
    return dt.datetime.now(BEIJING_TZ)


def clean_html_to_text(raw_html: str) -> str:
    if not raw_html:
        return ""
    text = html_lib.unescape(html_lib.unescape(raw_html))
    text = text.replace("&nbsp;", " ").replace("\xa0", " ")
    text = re.sub(r"<script[^>]*>.*?</script>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\{\{[^}]+\}\}", " ", text)
    text = re.sub(r"\.template-center-hide-state\{[^}]+\}", " ", text)
    text = re.sub(r"th,td\s*\{[^}]+\}", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def is_software_title_core(title: str) -> bool:
    """核心纯软件标题判定：剔除 8 大类非软件噪音，且必须命中强软件词。"""
    t = (title or "").strip()
    if not t:
        return False
    # 明确标注“（软件部分）”且非环评/非废标时直接视为软件标的
    explicit_sw_part = ("（软件部分）" in t or "(软件部分)" in t or "软件部分" in t)
    if any(k in t for k in ("环评", "生态环境影响", "影响报告表", "拟批准公示", "未入围公示")):
        return False
    if not explicit_sw_part:
        for neg in EXCLUDE_NEG_KEYWORDS:
            if neg.lower() in t.lower():
                return False
    # 防止“软件园装修/软件园物业”误命中
    t_cleaned = t.replace("软件园", "").replace("软件谷", "").replace("软件大厦", "")
    t_low = t_cleaned.lower()
    return any(k.lower() in t_low for k in SOFTWARE_POS_KEYWORDS)


def is_software_tender(title: str, content_snippet: str = "") -> bool:
    t = (title or "").strip()
    if not t:
        return False
    for neg in EXCLUDE_NOTICE_KEYWORDS:
        if neg in t:
            return False
    return is_software_title_core(t)


def is_software_award(title: str) -> bool:
    """中标成交情报库专用判定：允许成交/中标/结果字样，但严格只保留纯软件类。"""
    return is_software_title_core(title)


def classify_category(title: str) -> str:
    t = title.lower()
    if any(k in t for k in ["小程序", "公众号", "app", "h5", "移动端", "微信"]):
        return "小程序·APP·H5"
    if any(k in t for k in ["网站", "门户", "网页", "融媒体", "轻应用"]):
        return "网站与政务轻应用"
    if any(k in t for k in ["运维", "维保", "维护", "正版化", "驻场", "运营服务"]):
        return "信息化运维服务"
    if any(k in t for k in ["数据", "ai", "智能", "算法", "大模型", "驾驶舱", "治理", "知识库"]):
        return "数据与AI应用"
    return "软件定制开发"


def infer_region(
    title: str,
    text: str,
    default_province: str,
    default_city: str,
    district_hint: str = "",
) -> Tuple[str, str, str, int, str]:
    probe = f"{title} {district_hint} {text[:300]}"
    # 优先匹配启东及更细粒度县市区
    for key, (prov, city, dist, km) in CITY_GEO_MAP.items():
        if key in title or (district_hint and key in district_hint):
            ring = compute_geo_ring(prov, city, dist, km)
            return prov, city, dist, km, ring
    for key, (prov, city, dist, km) in CITY_GEO_MAP.items():
        if key in probe:
            ring = compute_geo_ring(prov, city, dist, km)
            return prov, city, dist, km, ring
    km_default = 78 if "南通" in default_city else (92 if default_province == "上海" else 225)
    dist_final = district_hint or f"{default_city}本级"
    ring = compute_geo_ring(default_province, default_city, dist_final, km_default)
    return default_province, default_city, dist_final, km_default, ring


def compute_geo_ring(province: str, city: str, district: str, km: int) -> str:
    if "启东" in district or "启东" in city:
        return "qidong"
    if "南通" in city:
        return "nantong"
    if km <= 110 or any(k in district for k in ["崇明", "太仓", "常熟", "昆山", "张家港", "浦东", "宝山"]):
        return "cross_river_1h"
    if province == "上海" or any(k in city for k in ["苏州", "无锡", "常州", "嘉兴"]):
        return "shanghai_sunan"
    return "jzh_other"


def classify_notice_and_method(title: str, path_name: str, text: str) -> Tuple[str, str, bool, Optional[str]]:
    combined = f"{title} {path_name}"
    has_change = False
    change_type: Optional[str] = None

    if any(k in combined for k in ["更正", "变更", "补充", "澄清", "延期"]):
        notice_type = "更正/延期公告"
        has_change = True
        change_type = "extension" if "延期" in combined else "correction"
    elif any(k in combined for k in ["终止", "废标", "流标", "失败"]):
        notice_type = "流标/终止公告"
        has_change = True
        change_type = "terminated"
    elif "意向" in combined or "计划" in combined:
        notice_type = "采购意向公开"
    elif any(k in combined for k in ["竞价", "电子卖场", "网上超市", "反向竞价"]):
        notice_type = "竞价/电子卖场公告"
    elif "询价" in combined:
        notice_type = "询价采购公告"
    elif "磋商" in combined:
        notice_type = "竞争性磋商公告"
    elif "谈判" in combined:
        notice_type = "竞争性谈判公告"
    elif "单一来源" in combined:
        notice_type = "单一来源公示"
    elif any(k in combined for k in ["中标", "成交", "结果"]):
        notice_type = "成交/结果参考"
    else:
        notice_type = "招标/采购公告"

    # 识别采购方式（优先匹配正文明确注明的“采购方式：XXX”）
    m_explicit = re.search(r"采购方式[：:\s]*(公开招标|竞争性磋商|竞争性谈判|询价采购|询价|单一来源|框架协议|比选)", text[:800])
    probe = f"{combined} {text[:450]}"
    if m_explicit:
        raw_m = m_explicit.group(1)
        method = "询价采购" if raw_m == "询价" else raw_m
    elif "竞争性磋商" in probe or "磋商" in combined:
        method = "竞争性磋商"
    elif "询价" in probe or "比选" in combined:
        method = "询价采购"
    elif any(k in probe for k in ["竞价", "电子卖场", "网上超市", "框架协议"]):
        method = "电子竞价/微标"
    elif "竞争性谈判" in probe:
        method = "竞争性谈判"
    elif "单一来源" in combined:
        method = "单一来源"
    elif "采购意向" in notice_type:
        method = "采购意向预热"
    else:
        method = "公开招标"

    return notice_type, method, has_change, change_type


def extract_budget(text: str, fallback_price: Any = None) -> Tuple[Optional[float], str]:
    if fallback_price:
        try:
            val = float(fallback_price)
            if val > 1000:
                wan = round(val / 10000.0, 2)
            else:
                wan = round(val, 2)
            if 0.05 <= wan <= 50000:
                return wan, f"{wan:.2f} 万元"
        except Exception:
            pass

    patterns = [
        r"(?:预算金额|采购预算|最高限价|控制价|项目控制价|估算价|预算价|项目预算|拟采购的货物或服务的预算金额)\s*[（(]\s*(万元|万|元)\s*[)）]\s*[：:\s]*(?:包\d+[-—]?)?([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)",
        r"(?:预算金额|采购预算|最高限价|控制价|项目控制价|估算价|预算价|项目预算|拟采购的货物或服务的预算金额)[：:\s（(人民币）)约]*(?:包\d+[-—]?)?([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(万元|万|元)(?:/年)?",
        r"([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(万元)\s*[（(]?(?:预算|限价)",
    ]
    for idx_p, pat in enumerate(patterns):
        for m in re.finditer(pat, text):
            if idx_p == 0:
                unit = m.group(1)
                raw_num = m.group(2).replace(",", "")
            else:
                raw_num = m.group(1).replace(",", "")
                unit = m.group(2)
            try:
                num = float(raw_num)
                if num <= 0:
                    continue
                wan = round(num / 10000.0, 2) if unit == "元" else round(num, 2)
                # 如果误把 180000 写成 180000万元 则修正，合理区间 0.05万 ~ 20000万
                if wan > 20000 and unit != "元":
                    wan = round(num / 10000.0, 2)
                if 0.05 <= wan <= 10000:
                    return wan, f"{wan:.2f} 万元"
            except Exception:
                continue
    return None, "详见官网正文"


def extract_deadline(text: str, publish_dt: dt.datetime, notice_type: str = "", title: str = "") -> Tuple[str, int]:
    patterns = [
        r"(?:投标截止时间|响应文件(?:提交|递交)截止时间|报价截止时间|材料递交截止时间|截止时间|开启时间|开标时间|竞价截止)(?:[（(][^）)]{0,28}[）)])?[：:\s至为]*([2][0][2][5-9][-年/.][01]?\d[-月/.][0-3]?\d(?:日)?(?:\s*(?:上午|下午)?\s*[0-2]?\d[:：点时][0-5]\d分?)?)",
        r"于\s*([2][0][2][5-9][-年/.][01]?\d[-月/.][0-3]?\d(?:日)?(?:\s*(?:上午|下午)?\s*[0-2]?\d[:：点时][0-5]\d分?)?)\s*[（(]?北京时间[)）]?前",
    ]
    now = now_beijing()
    is_market_survey = ("市场询价" in title) or ("采购前询价" in notice_type) or ("市场调研" in title)

    for pat in patterns:
        m = re.search(pat, text)
        if m:
            raw = m.group(1).strip()
            norm = (
                raw.replace("年", "-")
                .replace("月", "-")
                .replace("/", "-")
                .replace(".", "-")
                .replace("日", "")
                .replace("点", ":")
                .replace("时", ":")
                .replace("：", ":")
                .replace("分", "")
                .replace("上午", " ")
                .replace("下午", " ")
            )
            norm = re.sub(r"\s+", " ", norm).strip()
            # Ensure date and time are separated by space (e.g., "2026-12-2809:00" -> "2026-12-28 09:00")
            norm = re.sub(r"^(\d{4}-\d{1,2}-\d{1,2})(\d{1,2}:\d{2})", r"\1 \2", norm)
            date_part = norm.split(" ")[0]
            try:
                parts = [int(x) for x in date_part.split("-")[:3]]
                d_obj = dt.date(parts[0], parts[1], parts[2])
                days_left = (d_obj - now.date()).days
                # 采购前市场询价仅是前期调研（调研窗口过后2~4周才会正式挂网招标），不视为已流标/已过期
                if is_market_survey and days_left < 0 and (now.date() - publish_dt.date()).days <= 25:
                    est_date = publish_dt.date() + dt.timedelta(days=25)
                    return f"{est_date.isoformat()} (市场调研·预计发标期)", (est_date - now.date()).days
                time_part = norm.split(" ")[1] if " " in norm else "09:30"
                if re.match(r"^\d:\d{2}$", time_part):
                    time_part = "0" + time_part
                return f"{d_obj.isoformat()} {time_part}", days_left
            except Exception:
                continue

    if is_market_survey:
        est_date = publish_dt.date() + dt.timedelta(days=25)
        days_left = (est_date - now.date()).days
        return f"{est_date.isoformat()} (市场调研·预计发标期)", days_left

    # 若是采购意向公开或招标计划预热公告，通常提前30~40天公示，属于黄金提前对接窗口
    if "意向" in notice_type or "计划" in notice_type:
        est_date = publish_dt.date() + dt.timedelta(days=35)
        days_left = (est_date - now.date()).days
        return f"{est_date.isoformat()} (预计发标期)", days_left

    # 若正文未显式提取到截止日，按公告类型推算参考窗口（磋商/公告通常10天）
    est_date = publish_dt.date() + dt.timedelta(days=10)
    days_left = (est_date - now.date()).days
    return f"{est_date.isoformat()} (以正文为准)", days_left


def extract_contacts(text: str, default_purchaser: str = "") -> Tuple[Dict[str, str], Dict[str, str]]:
    purchaser = {
        "name": default_purchaser or "详见官网公告正文",
        "contact_person": "项目经办人",
        "contact_phone": "",
        "address": "",
    }
    agency = {
        "name": "政府采购中心 / 代理机构",
        "contact_person": "代理项目负责人",
        "contact_phone": "",
    }

    if not text:
        return purchaser, agency

    # 定位联系方式段落
    contact_sec_idx = -1
    for marker in ["凡对本次采购提出询问", "采购人信息", "联系方式", "联系事项", "项目联系方式"]:
        idx = text.find(marker)
        if idx != -1:
            contact_sec_idx = idx
            break
    sec = text[contact_sec_idx:] if contact_sec_idx != -1 else text[-1200:]

    # 采购人名称（兼容启东政务网 "来源: 启东市XXX"）
    m_p_name = re.search(
        r"(?:采购人信息|采购人名称|采购人|招标人)[：:\s]*(?:名\s*称[：:\s]*|单位名称[：:\s]*)?([\u4e00-\u9fa5A-Za-z0-9（）()·\-]{4,36}?)(?=\s+(?:地址|单位地址|地\s*址|联系人|联系方式|联系电话|电\s*话|2\.|二、|采购代理|项目名称))",
        sec,
    )
    if m_p_name:
        cand = m_p_name.group(1).strip()
        if not any(bad in cand for bad in ["详见", "信息", "联系方式"]):
            purchaser["name"] = cand
    elif not default_purchaser:
        m_src = re.search(r"来源[：:\s]+([\u4e00-\u9fa5A-Za-z0-9（）()]{3,32})", text[:300])
        if m_src:
            purchaser["name"] = m_src.group(1).strip()

    # 代理机构名称
    m_a_name = re.search(
        r"(?:采购代理机构信息|采购代理机构|代理机构)[（(如有)）:：\s]*(?:名\s*称[：:\s]*|单位名称[：:\s]*)?([\u4e00-\u9fa5A-Za-z0-9（）()·\-]{4,38}?)(?=\s+(?:地址|单位地址|地\s*址|联系人|联系方式|联系电话|电\s*话|3\.|三、|项目联系))",
        sec,
    )
    if m_a_name:
        agency["name"] = m_a_name.group(1).strip()

    # 地址
    m_addr = re.search(r"(?:邮寄地址|单位地址|地\s*址)[：:\s]*([\u4e00-\u9fa5A-Za-z0-9\-号弄路街区市县镇大厦室]{5,42})", sec)
    if m_addr:
        purchaser["address"] = m_addr.group(1).strip()

    # 提取所有电话与联系人（兼容无横杠座机如 051383312884）
    def normalize_phone(raw_ph: str) -> str:
        clean = re.sub(r"\s+", "", raw_ph)
        if re.match(r"^0\d{3}\d{7,8}$", clean):
            return clean[:4] + "-" + clean[4:]
        if re.match(r"^0(10|2\d)\d{8}$", clean):
            return clean[:3] + "-" + clean[3:]
        return clean

    phones = []
    for pm in re.finditer(r"(?:0\d{2,3}[-\s]?\d{7,8}|1[3-9]\d{9})", sec):
        ph = normalize_phone(pm.group(0))
        if ph not in phones and not ph.startswith("2026"):
            phones.append(ph)

    persons = re.findall(
        r"(?:项目联系人|收件人|联\s*系\s*人)[：:\s]*([\u4e00-\u9fa5]{2,4}(?:先生|女士|老师|经理|主任|工)?)",
        sec,
    )
    persons = [p for p in persons if p not in ("方式", "电话", "信息", "地址", "名称")]

    if phones:
        purchaser["contact_phone"] = phones[0]
        agency["contact_phone"] = phones[1] if len(phones) > 1 else phones[0]
    else:
        # 全文兜底搜电话
        all_phones = [normalize_phone(p) for p in re.findall(r"(?:0\d{2,3}[-\s]?\d{7,8}|1[3-9]\d{9})", text)]
        all_phones = [p for p in all_phones if not p.startswith("2026")]
        if all_phones:
            purchaser["contact_phone"] = all_phones[0]
            agency["contact_phone"] = all_phones[1] if len(all_phones) > 1 else all_phones[0]

    if persons:
        purchaser["contact_person"] = persons[0]
        if len(persons) > 1:
            agency["contact_person"] = persons[1]

    return purchaser, agency


def diagnose_qualifications(
    title: str,
    text: str,
    budget_wan: Optional[float],
    method: str,
    is_qidong: bool,
    is_nantong: bool,
    province: str,
) -> Dict[str, Any]:
    """深度解析公告正文与附件资格条款，识别行业特许/运营商一票否决壁垒与常规重型门槛。"""
    # 收集全文所有资格要求/禁止情形段落（不再只截第一次出现后的 900 字）
    sec_parts: List[str] = []
    for m in re.finditer(r"(?:特定资格要求|资格要求|合格投标人|投标人资格|禁止情形)", text):
        sec_parts.append(text[max(0, m.start() - 30): m.end() + 1200])
        if len(sec_parts) >= 6:
            break
    qual_sec = " ".join(sec_parts) if sec_parts else text[:2200]
    full_probe = f"{title} {qual_sec} {text[:6000]}"

    sme_exclusive = bool(
        re.search(r"专门面向\s*(?:中小|小微)企业", qual_sec)
        and not re.search(r"非专门面向\s*(?:中小|小微)企业", qual_sec)
    )
    allow_natural = "自然人" in qual_sec

    required_keys = ["license", "ca_account"]
    bonus_keys = ["soft_copyright"]
    mandatory_list = [
        "具备独立承担民事责任能力的法人或其他组织营业执照（经营范围含软件开发/信息技术服务；初创企业或个体工作室均可）"
        + ("，本标亦支持自然人参与" if allow_natural else ""),
        "满足《政府采购法》第二十二条基本条件（良好商业信誉、依法缴税社保声明函，现行江浙沪政采普遍实行“信用承诺制”，免交繁琐原件）",
    ]

    platform_name = "江苏“苏采云”系统" if province == "江苏" else ("上海政采云平台" if province == "上海" else "浙江政采云平台")
    mandatory_list.append(f"开通{platform_name}供应商账号（线上免费注册入库，全程电子化不见面投标）")

    if sme_exclusive:
        mandatory_list.append("专项扶持：本项目【专门面向中小微企业】采购，只需填写标准《中小企业声明函》，大型软件企业不可参与竞争")

    # 一级：行业特许/运营商垄断硬壁垒（一票否决，小微软件公司无法通过常规渠道取得）
    blocking_reasons: List[str] = []
    if re.search(r"基础电信业务经营许可证|运营商分支机构", full_probe):
        required_keys.append("special_license")
        blocking_reasons.append("要求工信部《基础电信业务经营许可证》/ 运营商分支机构授权（三大运营商定向标，小微软件公司无法参与）")
    if re.search(r"增值电信业务经营许可证|ICP许可证|ISP许可证|IDC许可证", qual_sec, re.I):
        required_keys.append("special_license")
        blocking_reasons.append("特定资格要求《增值电信业务经营许可证》（ISP/IDC/ICP 专项牌照，普通初创软件公司不具备）")
    if re.search(r"涉密信息系统集成|军工涉密|国家秘密载体|保密资格", full_probe):
        required_keys.append("special_license")
        blocking_reasons.append("要求涉密信息系统集成 / 保密资质（高门槛特许资质，小微软件公司无法参与）")
    if re.search(r"商用密码应用安全性评估|密评机构|等保测评机构|商用密码产品认证|商密建设", f"{title} {qual_sec}"):
        required_keys.append("special_license")
        blocking_reasons.append("涉及商用密码 / 密评专项合规资质要求（需具备国家密码管理局相关认证或商密产品资质）")
    if re.search(r"电子与智能化工程专业承包|建筑智能化系统设计|安全技术防范系统设计施工维修|安防(?:工程)?[一二]级|测绘资质|医疗器械经营许可|医疗器械生产许可|广播电视节目制作经营", qual_sec):
        required_keys.append("special_license")
        blocking_reasons.append("要求工程承包 / 安防 / 测绘 / 医疗器械等行业特许资质（超出纯软件小微企业资质范围）")

    # 二级：常规重型企业认证 / 商务硬门槛
    heavy_reasons: List[str] = []
    if re.search(r"CMMI\s*[345三四五]|ITSS|CS[345]|信息系统建设和服务能力评估", qual_sec, re.I):
        required_keys.append("cmmi")
        heavy_reasons.append("特定资格提及 CMMI / ITSS / CS 能力等级认证")
    if re.search(r"ISO\s*9001|ISO\s*27001|ISO\s*20000|质量管理体系", qual_sec, re.I):
        required_keys.append("iso")
        heavy_reasons.append("资格项提及 ISO 体系认证")
    if re.search(r"高新技术企业|专精特新", qual_sec):
        required_keys.append("high_tech")
        heavy_reasons.append("资格项提及高新技术企业 / 专精特新资质")
    if re.search(r"原厂授权|原厂商授权|原厂售后服务承诺", qual_sec):
        required_keys.append("cmmi")
        heavy_reasons.append("要求软件原厂授权函或原厂商售后服务承诺")
    if re.search(r"注册资本(?:不低于|不少于|达到)|实缴资本(?:不低于|不少于)", qual_sec):
        required_keys.append("iso")
        heavy_reasons.append("特定资格设有注册资本/实缴资本硬门槛")

    # 将硬性阻断原因插在 mandatory_list 最顶部，确保用户一眼看到
    for br in reversed(blocking_reasons):
        mandatory_list.insert(0, f"【硬性阻断】{br}")
    for hr in heavy_reasons:
        mandatory_list.append(f"特定要求提示：{hr}")

    # 评分加分项提示（非强制）
    bonus_list = []
    if method in ("电子竞价/微标", "询价采购"):
        bonus_list.append("采用询价/竞价机制：满足基础功能需求前提下按报价成交，无需软著/ISO等商务加分资质，对初创团队最友好！")
    else:
        bonus_list.append("软件著作权（1~3项相关软著在商务技术分通常可加 2~4 分，非强制门槛，无软著照样可投）")
        if is_qidong or is_nantong:
            bonus_list.append("本地化驻场与快速响应承诺（承诺启东/南通本地 1~2 小时上门需求调研与维保，通常占服务方案 6~10 分高权重！）")
        else:
            bonus_list.append("清晰的需求原型DEMO或实施方案（中小预算磋商标技术方案分占 50~60 分，用心做3页系统原型截图极易逆袭拿高分）")
        if budget_wan and budget_wan > 30:
            bonus_keys.append("iso")
            bonus_list.append("同类软件开发合同案例 1~2 份（初创期可先从 5万以下微标或企事业外包合同攒起业绩）")

    # 门槛分级（blocked > high > medium > low）
    if blocking_reasons:
        barrier_level = "blocked"
        barrier_label = "特许壁垒 · 小微不可投"
    elif heavy_reasons or (budget_wan is not None and budget_wan > 150):
        barrier_level = "high"
        barrier_label = "高门槛 · 需专项资质/大团队"
    elif (budget_wan is not None and budget_wan > 50) or (method == "公开招标" and (budget_wan or 0) > 45):
        barrier_level = "medium"
        barrier_label = "中门槛 · 适合进阶期参与"
    else:
        barrier_level = "low"
        barrier_label = "低门槛 · 初创直接可投"

    # 针对启东初创用户的定制行动建议
    if barrier_level == "blocked":
        advice = (
            "检测到行业特许/运营商硬壁垒（" + "；".join(blocking_reasons) +
            "），普通小微软件公司不具备法定投标资格，建议直接跳过，避免浪费备标精力。"
        )
    elif is_qidong and barrier_level == "low":
        advice = (
            "启东家门口黄金标！无任何专项资质壁垒，免收保证金。建议直接电话联系采购人沟通具体业务痛点，"
            "在响应文件中重点突出“启东本地团队随时上门调研+驻场交付”，中标率极高。"
        )
    elif is_qidong:
        advice = (
            "启东本地项目！但预算规模偏大或含特定企业资质门槛，建议致电了解后续是否有子模块分包/运维延续机会，或暂作需求参考。"
        )
    elif barrier_level == "low" and (budget_wan is None or budget_wan <= 50):
        advice = (
            f"极适合初创练手与拿首单！无需 CMMI/ISO/高企，只需基础科技公司/工作室营业执照 + {platform_name}免费账号即可远程投标。"
        )
    elif barrier_level == "medium":
        advice = "预算处于成长期区间，无硬性行政许可壁垒，但公开招标商务分通常看重过往合同业绩，建议先积累2~3个小项目合同后重点攻坚。"
    else:
        advice = "预算较大（>150万）或含专项资质要求，现阶段建议作为行业风向参考，优先把精力放在 5~50万 低门槛项目上。"

    return {
        "barrier_level": barrier_level,
        "barrier_label": barrier_label,
        "blocking_reasons": blocking_reasons,
        "sme_exclusive": sme_exclusive,
        "allow_natural_person": allow_natural,
        "required_cert_keys": sorted(list(set(required_keys))),
        "bonus_cert_keys": sorted(list(set(bonus_keys))),
        "mandatory_list": mandatory_list,
        "bonus_list": bonus_list,
        "startup_advice": advice,
    }


def score_tender_for_qidong_startup(
    geo_ring: str,
    km: int,
    budget_wan: Optional[float],
    qual: Dict[str, Any],
    category: str,
    method: str,
    days_left: int,
    notice_type: str,
) -> Tuple[int, Dict[str, int], List[str]]:
    reasons: List[str] = []
    barrier_level = qual.get("barrier_level", "low")
    blocking_reasons = qual.get("blocking_reasons") or []
    req_certs = set(qual.get("required_cert_keys") or [])
    has_hard_cert = bool(req_certs & {"special_license", "cmmi", "iso", "high_tech"})

    # 1. 地理优势分 (0 - 35)
    if geo_ring == "qidong":
        geo_score = 35
        reasons.append("启东本地主场项目（同城沟通与1小时驻场响应满分优势）")
    elif geo_ring == "nantong":
        geo_score = 30
        reasons.append(f"南通同城圈（距启东约 {km}km，苏采云不见面开标+当日往返）")
    elif geo_ring == "cross_river_1h":
        geo_score = 28
        reasons.append(f"崇启/沪苏通1小时跨江圈（距启东约 {km}km，交付极其便利）")
    elif geo_ring == "shanghai_sunan":
        geo_score = 23
        reasons.append("上海/苏南/浙北核心软件市场（线上不见面投标，预算充足）")
    else:
        geo_score = 17

    # 2. 资质门槛友好度 (0 - 35)
    if barrier_level == "blocked":
        barrier_score = 0
        if blocking_reasons:
            reasons.insert(0, f"硬性阻断：{blocking_reasons[0]}")
    elif barrier_level == "low":
        barrier_score = 33 if qual.get("sme_exclusive") else 30
        if qual.get("sme_exclusive"):
            reasons.append("专门面向中小微企业 + 零专项资质门槛（大厂不可投）")
        else:
            reasons.append("零专项资质壁垒（无需CMMI/ISO/高企，初创执照即可投）")
    elif barrier_level == "medium":
        barrier_score = 19
        reasons.append("无强制行政许可，但建议具备基础业绩与软著加分")
    else:
        barrier_score = 6

    # 3. 预算匹配分 (0 - 20)：明确 ≤50万 最优，预算未知仅 11 分，>150万 严重超纲仅 2 分
    if budget_wan is None:
        budget_score = 11
    elif budget_wan <= 5.0:
        budget_score = 20
        reasons.append(f"预算 {budget_wan:.2f} 万（5万以下轻量快单，决策快、周期短）")
    elif budget_wan <= 50.0:
        budget_score = 20
        reasons.append(f"预算 {budget_wan:.2f} 万精准命中您设定的 5~50万 主力区间")
    elif budget_wan <= 80.0:
        budget_score = 11
    elif budget_wan <= 150.0:
        budget_score = 6
    else:
        budget_score = 2

    # 4. 品类与时效分 (0 - 10)
    cat_score = 9 if category in ("小程序·APP·H5", "软件定制开发", "网站与政务轻应用", "信息化运维服务") else 8
    if method in ("竞争性磋商", "询价采购", "电子竞价/微标"):
        cat_score = min(10, cat_score + 1)

    total = geo_score + barrier_score + budget_score + cat_score

    # 资格一票否决与梯级封顶（防止启东地理分 35 把不可投项目抬成高分）
    if barrier_level == "blocked":
        total = min(total, 22)
    elif barrier_level == "high":
        if has_hard_cert:
            total = min(total, 45)
        elif budget_wan is not None and budget_wan > 150:
            total = min(total, 52)

    if any(k in notice_type for k in ["成交/结果", "终止", "流标"]) or method == "单一来源":
        total = min(total, 28)
    elif days_left < 0:
        total = max(18, total - 22)

    total = max(8, min(99, total))
    return total, {"geo": geo_score, "barrier": barrier_score, "budget": budget_score, "category": cat_score}, reasons[:3]


# ==============================================================================
# 数据源 1：南通市公共资源交易平台（含启东分中心）及江苏省内 Epoint 交易平台
# ==============================================================================
def fetch_epoint_ggzy_site(
    site_id: str,
    site_name: str,
    base_url: str,
    default_city: str,
    queries: List[Tuple[str, str]],
    max_detail_fetch: int = 16,
) -> List[Dict[str, Any]]:
    api_url = f"{base_url}/inteligentsearch/rest/esinteligentsearch/getFullTextDataNew"
    raw_records: Dict[str, Dict[str, Any]] = {}

    start_dt = (now_beijing() - dt.timedelta(days=180)).strftime("%Y-%m-%d 00:00:00")
    qd_start_dt = "2026-04-01 00:00:00"
    for wd, inc_wd in queries:
        payload = {
            "token": "",
            "pn": 0,
            "rn": 18,
            "sdt": qd_start_dt if wd == "启东" else start_dt,
            "edt": (now_beijing() + dt.timedelta(days=2)).strftime("%Y-%m-%d 23:59:59"),
            "wd": wd,
            "inc_wd": inc_wd,
            "exc_wd": "",
            "fields": "title;content" if wd == "启东" else "title",
            "cnum": "001",
            "sort": '{"infodate":"0"}',
            "ssort": "",
            "cl": 1200,
            "terminal": "",
            "condition": None,
            "time": None,
            "highlights": "",
            "statistics": None,
            "unionCondition": None,
            "accuracy": "10" if inc_wd else "",
            "noParticiple": "0",
            "searchRange": None,
        }
        try:
            resp = requests.post(api_url, json=payload, headers=HEADERS, timeout=(4, 7), verify=False)
            if resp.status_code != 200:
                continue
            recs = (resp.json().get("result") or {}).get("records") or []
            for rec in recs:
                link = rec.get("linkurl") or ""
                title = clean_html_to_text(rec.get("title") or "")
                cat_num = str(rec.get("categorynum") or "")
                # 仅保留交易信息栏目 (003 / 002 / jyxx)
                if not (cat_num.startswith("003") or cat_num.startswith("002") or "/jyxx/" in link):
                    continue
                if not is_software_tender(title, rec.get("content") or ""):
                    continue
                full_url = urllib.parse.urljoin(base_url + "/", link.lstrip("/"))
                raw_records[full_url] = {
                    "title": title,
                    "url": full_url,
                    "infodate": (rec.get("infodate") or rec.get("webdate") or "")[:10],
                    "snippet": clean_html_to_text(rec.get("content") or ""),
                    "jyfs": rec.get("jyfs") or "",
                    "zhuanzai": rec.get("zhuanzai") or "",
                }
        except Exception as e:
            print(f"[WARN] {site_name} query ({wd}) failed: {e}", file=sys.stderr)

    # 优先抓取含“启东”或最新发布的详情页以提取真实联系人电话和预算
    sorted_items = sorted(
        raw_records.values(),
        key=lambda x: (1 if "启东" in x["title"] else 0, x["infodate"]),
        reverse=True,
    )[:max_detail_fetch]

    results: List[Dict[str, Any]] = []

    def enrich_item(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raw_html = ""
        detail_text = item["snippet"]
        try:
            rd = requests.get(item["url"], headers=HEADERS, timeout=(3, 5), verify=False)
            if rd.status_code == 200:
                rd.encoding = rd.apparent_encoding or "utf-8"
                raw_html = rd.text
                parsed_txt = clean_html_to_text(raw_html)
                if len(parsed_txt) > len(detail_text):
                    detail_text = parsed_txt
        except Exception:
            pass

        title = item["title"]
        pub_str = item["infodate"] or now_beijing().strftime("%Y-%m-%d")
        try:
            pub_dt = dt.datetime.strptime(pub_str[:10], "%Y-%m-%d")
        except Exception:
            pub_dt = now_beijing()
            pub_str = pub_dt.strftime("%Y-%m-%d")

        prov, city, dist, km, ring = infer_region(title, detail_text, "江苏", default_city, item["zhuanzai"])
        is_qd = ring == "qidong"
        is_nt = is_qd or ("南通" in city)

        notice_type, method, has_change, chg_type = classify_notice_and_method(title, item["jyfs"], detail_text)
        budget_wan, budget_text = extract_budget(detail_text)
        detail_text, attachments = enrich_text_with_attachments(raw_html, item["url"], detail_text, budget_wan, site_name)
        if budget_wan is None:
            budget_wan, budget_text = extract_budget(detail_text)
        deadline_str, days_left = extract_deadline(detail_text, pub_dt, notice_type, title)
        purchaser, agency = extract_contacts(detail_text)
        category = classify_category(title)

        qual = diagnose_qualifications(title, detail_text, budget_wan, method, is_qd, is_nt, prov)
        score, breakdown, reasons = score_tender_for_qidong_startup(
            ring, km, budget_wan, qual, category, method, days_left, notice_type
        )

        tid = "JS-" + hashlib.md5(item["url"].encode("utf-8")).hexdigest()[:10].upper()
        req_detail = extract_requirement_detail(detail_text, title)
        summary = extract_summary(detail_text, title, purchaser["name"], budget_text, method)

        tags = [category, method]
        if is_qd:
            tags.insert(0, "启东本地")
        elif is_nt:
            tags.insert(0, "南通辖区")
        if qual["sme_exclusive"]:
            tags.append("专门面向中小微")
        elif qual["barrier_level"] == "low":
            tags.append("零专项资质门槛")

        return {
            "id": tid,
            "title": title,
            "province": prov,
            "city": city,
            "district": dist,
            "region_label": f"{prov} · {city.replace('市', '')} · {dist}",
            "is_qidong": is_qd,
            "is_nantong": is_nt,
            "geo_ring": ring,
            "distance_km": km,
            "notice_type": notice_type,
            "procurement_method": method,
            "category": category,
            "tags": list(dict.fromkeys(tags))[:4],
            "budget_wan": budget_wan,
            "budget_text": budget_text,
            "publish_date": pub_str,
            "deadline_date": deadline_str,
            "days_left": days_left,
            "is_today_new": (now_beijing().date() - pub_dt.date()).days <= 2,
            "has_change": has_change,
            "change_type": chg_type,
            "change_summary": f"{pub_str} 官网发布{notice_type}，请留意最新时间与条款调整" if has_change else "",
            "purchaser": purchaser,
            "agency": agency,
            "qualifications": qual,
            "attachments": attachments,
            "requirement_detail": req_detail,
            "base_match_score": score,
            "score_breakdown": breakdown,
            "match_reasons": reasons,
            "summary": summary,
            "source_id": site_id,
            "source_name": site_name,
            "source_url": item["url"],
            "is_live_fetched": True,
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(enrich_item, it) for it in sorted_items]
        for f in as_completed(futs):
            res = f.result()
            if res:
                results.append(res)

    return results


# ==============================================================================
# 附件提取、PDF/DOCX 正文解析 & 投标实战情报（废标红线 / 评分要点 / 致电话术）
# ==============================================================================
def extract_attachments(raw_html: str, page_url: str) -> List[Dict[str, str]]:
    if not raw_html:
        return []
    seen = set()
    items: List[Dict[str, str]] = []
    for m in re.finditer(
        r'<a[^>]+href=["\']([^"\']*(?:download\.do|\.pdf|\.docx?|\.zip)(?:\?[^"\']*)?)["\'][^>]*>(.*?)</a>',
        raw_html,
        re.I | re.S,
    ):
        href = html_lib.unescape(m.group(1)).strip()
        if not href or href.startswith("javascript"):
            continue
        full_url = re.sub(r"(?<!:)//+", "/", urllib.parse.urljoin(page_url, href))
        if full_url in seen:
            continue
        seen.add(full_url)
        label = clean_html_to_text(m.group(2)) or "采购文件附件"
        lower_chk = (label + " " + full_url).lower()
        ext = "pdf" if ".pdf" in lower_chk else ("docx" if ".docx" in lower_chk else ("doc" if ".doc" in lower_chk else "file"))
        items.append({"name": label[:80], "url": full_url, "ext": ext})
        if len(items) >= 4:
            break
    return items


def extract_text_from_attachment(att: Dict[str, str]) -> str:
    ext = att.get("ext", "")
    if ext not in ("pdf", "docx", "doc"):
        return ""
    url = att.get("url", "")
    if not url:
        return ""
    try:
        r = requests.get(url, headers=HEADERS, timeout=(4, 8), stream=True, verify=False)
        if r.status_code != 200:
            return ""
        chunks = []
        total = 0
        max_bytes = 5 * 1024 * 1024
        for chunk in r.iter_content(chunk_size=32768):
            if not chunk:
                continue
            total += len(chunk)
            if total > max_bytes:
                return ""
            chunks.append(chunk)
        data = b"".join(chunks)
        if not data:
            return ""
        if ext == "docx" or data[:2] == b"PK":
            try:
                with zipfile.ZipFile(io.BytesIO(data)) as zf:
                    if "word/document.xml" in zf.namelist():
                        xml_bytes = zf.read("word/document.xml")
                        root = ET.fromstring(xml_bytes)
                        texts = [el.text for el in root.iter() if el.tag.endswith("}t") and el.text]
                        return re.sub(r"\s+", " ", " ".join(texts)).strip()[:16000]
            except Exception:
                return ""
        if (ext == "pdf" or data[:4] == b"%PDF") and _pymupdf is not None:
            try:
                doc = _pymupdf.open(stream=data, filetype="pdf")
                parts = []
                for idx in range(min(10, len(doc))):
                    parts.append(doc[idx].get_text("text"))
                doc.close()
                return re.sub(r"\s+", " ", " ".join(parts)).strip()[:16000]
            except Exception:
                return ""
        if ext == "doc" or data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
            try:
                decoded = data.decode("utf-16le", errors="ignore")
                cleaned = re.sub(r"[^\u4e00-\u9fa5A-Za-z0-9，。；：、（）()《》“”\-\.\s]+", " ", decoded)
                return re.sub(r"\s+", " ", cleaned).strip()[:16000]
            except Exception:
                return ""
    except Exception:
        return ""
    return ""


def enrich_text_with_attachments(
    raw_html: str,
    page_url: str,
    base_text: str,
    budget_wan: Optional[float],
    source_name: str = "",
) -> Tuple[str, List[Dict[str, str]]]:
    atts = extract_attachments(raw_html, page_url)
    if not atts:
        return base_text, []
    if source_name:
        for att in atts:
            att["source_name"] = source_name
    # 启东政府网询价/自采公告的真实需求与特定资格常在 .doc/.docx/.pdf 附件里，强制解析前 2 个附件
    force_parse = "qidong.gov.cn" in (page_url or "")
    if not force_parse and len(base_text) >= 650 and budget_wan is not None:
        return base_text, atts
    extra_texts: List[str] = []
    parsed_cnt = 0
    for att in atts:
        if att.get("ext") in ("pdf", "docx", "doc"):
            att_txt = extract_text_from_attachment(att)
            if len(att_txt) > 60:
                extra_texts.append(att_txt)
                parsed_cnt += 1
                if parsed_cnt >= (2 if force_parse else 1):
                    break
    if extra_texts:
        return base_text + " " + " ".join(extra_texts), atts
    return base_text, atts


def build_tender_intel(
    title: str,
    text: str,
    notice_type: str,
    method: str,
    purchaser_name: str,
    is_qidong: bool,
    is_nantong: bool,
) -> Dict[str, Any]:
    disqualify_flags: List[str] = []
    if "仅限邮寄" in text or "不接收现场递交" in text:
        disqualify_flags.append("仅限邮寄递交纸质标书，务必提前 2~3 天寄出，逾期/密封破损直接作废")
    if "不接受联合体" in text:
        disqualify_flags.append("不接受联合体投标，须以单一营业执照主体独立响应")
    if "不得转包" in text or "不得分包" in text:
        disqualify_flags.append("成交后严禁转包或分包，需以签约团队自身交付")
    if "实质性" in text or "★" in text or "▲" in text:
        disqualify_flags.append("正文/附件含带星号（★）或实质性条款，须逐条满足响应，缺项可能废标")
    if "专门面向中小" in text and "非专门面向" not in text:
        disqualify_flags.append("专门面向中小微企业，须附标准格式《中小企业声明函》（初创企业可正常填写）")
    if "不见面" in text or "苏采云" in text or "政采云" in text:
        disqualify_flags.append("电子化不见面开标，需提前在平台获取招标文件并完成 CA 电子签章加密上传")
    if not disqualify_flags:
        disqualify_flags.append("常规政府采购规则：营业执照经营范围匹配、无失信记录、按时完成文件递交")

    scoring_hints: List[str] = []
    if "市场询价" in title or "采购前询价" in notice_type:
        scoring_hints.append("当前为采购前市场询价阶段：暂无死板打分表，合理报价 + 清晰的功能清单说明最易建立甲方首轮信任")
    elif method in ("询价采购", "电子竞价/微标"):
        scoring_hints.append("询价/竞价重在满足功能底线下的高性价比报价，初创小团队人力成本优势明显")
    else:
        scoring_hints.append("中小预算磋商标技术方案通常占 50~60 分，准备 3~5 页真实系统原型界面截图可拉开差距")
    if is_qidong or is_nantong:
        scoring_hints.append("突出启东/南通本地团队 1~2 小时上门调研与故障驻场响应，本地化服务分权重高")
    scoring_hints.append("清晰区分资格硬条件与商务加分项（无软著/ISO通常仅少 2~5 分，完全可用方案与报价弥补）")

    unit_short = purchaser_name if purchaser_name and "详见" not in purchaser_name else "贵单位"
    if "市场询价" in title or "采购前询价" in notice_type:
        call_script = [
            f"您好！我们是启东本地的软件开发团队，看到{unit_short}发布的《{title[:22]}》市场询价，想跟您核实下具体功能范围与计划上线时间，方便我们给一份精准报价方案。",
            "请问目前这套需求是偏向全新定制开发，还是需要对接现有的老系统或第三方接口？我们这边可先免费出一版交互原型供参考。",
            "方便加个工作微信把需求附件发我们评估下吗？如果有大概的预算控制范围，我们也按这个档位做好分期选型建议。",
        ]
    else:
        call_script = [
            f"您好！我们是启东本地软件团队，关注到{unit_short}的《{title[:22]}》公告，想确认本项目是否欢迎本地中小微科技企业参与响应？",
            "请问评审时更看重过往同类案例业绩，还是现场功能原型演示与后续本地运维响应速度？",
            "如果方便，我们想提前确认下项目核心业务痛点和交付工期要求，以便把响应方案做得更贴合实际使用。",
        ]

    return {
        "disqualify_flags": disqualify_flags[:5],
        "scoring_hints": scoring_hints[:4],
        "call_script": call_script,
    }


def fetch_nantong_bureaus_self_procurement() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """通过南通政府站群 TrueCMS 搜索采集海门/崇川/通州/如东/如皋/海安及南通市级委办局自采软件标讯与成交结果。"""
    search_api = "http://www.qidong.gov.cn/truecms/searchController/getResult.do"
    start_35d = (now_beijing() - dt.timedelta(days=35)).strftime("%Y-%m-%d")
    active_cands: Dict[str, Dict[str, Any]] = {}
    award_cands: Dict[str, Dict[str, Any]] = {}

    kws = ["软件", "信息系统", "管理系统", "云平台", "信息化", "管理平台", "小程序", "系统改造"]
    proc_path_re = re.compile(r"/(?:gggs|gggs1|zbcg|zbgg|fscg|ybgs|ggxx|zfcg|zzcg)/content/.*\.html")

    def _run_nt_kw(kw: str) -> Tuple[List[Dict[str, str]], List[Dict[str, str]]]:
        act_list: List[Dict[str, str]] = []
        aw_list: List[Dict[str, str]] = []
        try:
            r = requests.post(
                search_api,
                data={
                    "flag": "1",
                    "site": "",
                    "siteId": "",
                    "pageSize": "25",
                    "searchScope": "title",
                    "order": "time",
                    "searchStarttime": start_35d,
                    "query": kw,
                },
                headers=HEADERS,
                timeout=(4, 10),
            )
            if r.status_code != 200:
                return act_list, aw_list
            r.encoding = "utf-8"
            m_ul = re.search(r'<ul class="search-list[^>]*>(.*?)</ul>', r.text, re.S)
            if not m_ul:
                return act_list, aw_list
            for href, raw_t, d_str in re.findall(
                r'<li[^>]*>.*?<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>.*?(\d{4}-\d{2}-\d{2})',
                m_ul.group(1),
                re.S,
            ):
                if "/qdsrmzf/" in href or not proc_path_re.search(href):
                    continue
                if not any(dom in href for dom in [".nantong.gov.cn", "chongchuan.gov.cn", "haimen.gov.cn", "tongzhou.gov.cn", "rugao.gov.cn", "rudong.gov.cn", "haian.gov.cn"]):
                    continue
                full_url = re.sub(r"(?<!:)//+", "/", href)
                title = re.sub(r"(?<=[\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])", "", clean_html_to_text(raw_t))
                if not title:
                    continue
                if any(k in title for k in ["成交", "中标", "结果"]):
                    if is_software_award(title):
                        aw_list.append({"title": title, "url": full_url, "date": d_str, "province": "江苏", "default_city": "南通市"})
                    continue
                if not is_software_tender(title):
                    continue
                act_list.append({"title": title, "url": full_url, "infodate": d_str})
        except Exception as e:
            print(f"[WARN] 南通站群检索({kw})失败: {e}", file=sys.stderr)
        return act_list, aw_list

    with ThreadPoolExecutor(max_workers=4) as pool:
        for act_batch, aw_batch in pool.map(_run_nt_kw, kws):
            for rec in act_batch:
                active_cands[rec["url"]] = rec
            for rec in aw_batch:
                award_cands[rec["url"]] = rec

    active_results: List[Dict[str, Any]] = []

    def enrich_bureau(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raw_html = ""
        detail_text = ""
        try:
            rd = requests.get(item["url"], headers=HEADERS, timeout=(3, 6), verify=False)
            if rd.status_code == 200:
                rd.encoding = "utf-8"
                raw_html = rd.text
                detail_text = clean_html_to_text(raw_html)
        except Exception:
            pass

        title = item["title"]
        pub_str = item["infodate"] or now_beijing().strftime("%Y-%m-%d")
        try:
            pub_dt = dt.datetime.strptime(pub_str[:10], "%Y-%m-%d")
        except Exception:
            pub_dt = now_beijing()
            pub_str = pub_dt.strftime("%Y-%m-%d")

        prov, city, dist, km, ring = infer_region(title, detail_text, "江苏", "南通市", "")
        if "chongchuan" in item["url"]:
            dist, km, ring = "崇川区", 78, "nantong"
        elif "haimen" in item["url"]:
            dist, km, ring = "海门区", 38, "nantong"
        elif "tongzhou" in item["url"]:
            dist, km, ring = "通州区", 68, "nantong"
        elif "rudong" in item["url"]:
            dist, km, ring = "如东县", 88, "nantong"
        elif "rugao" in item["url"]:
            dist, km, ring = "如皋市", 115, "nantong"
        elif "haian" in item["url"]:
            dist, km, ring = "海安市", 138, "nantong"

        is_qd = ring == "qidong"
        is_nt = True

        budget_wan, budget_text = extract_budget(detail_text)
        detail_text, attachments = enrich_text_with_attachments(raw_html, item["url"], detail_text, budget_wan, "南通各委办局及区县自采网")
        if budget_wan is None:
            budget_wan, budget_text = extract_budget(detail_text)

        notice_type, method, has_change, chg_type = classify_notice_and_method(title, "部门自采", detail_text)
        deadline_str, days_left = extract_deadline(detail_text, pub_dt, notice_type, title)
        purchaser, agency = extract_contacts(detail_text)
        category = classify_category(title)

        qual = diagnose_qualifications(title, detail_text, budget_wan, method, is_qd, is_nt, prov)
        intel = build_tender_intel(title, detail_text, notice_type, method, purchaser["name"], is_qd, is_nt)
        score, breakdown, reasons = score_tender_for_qidong_startup(
            ring, km, budget_wan, qual, category, method, days_left, notice_type
        )

        tid = "JS-NTB-" + hashlib.md5(item["url"].encode("utf-8")).hexdigest()[:8].upper()
        req_detail = extract_requirement_detail(detail_text, title)
        summary = extract_summary(detail_text, title, purchaser["name"], budget_text, method)

        tags = ["南通辖区", "部门自采", category]
        if qual["barrier_level"] == "low":
            tags.append("零专项资质门槛")

        return {
            "id": tid,
            "title": title,
            "province": prov,
            "city": city,
            "district": dist,
            "region_label": f"{prov} · {city.replace('市', '')} · {dist}",
            "is_qidong": is_qd,
            "is_nantong": is_nt,
            "geo_ring": ring,
            "distance_km": km,
            "notice_type": notice_type,
            "procurement_method": method,
            "category": category,
            "tags": list(dict.fromkeys(tags))[:4],
            "budget_wan": budget_wan,
            "budget_text": budget_text,
            "publish_date": pub_str,
            "deadline_date": deadline_str,
            "days_left": days_left,
            "is_today_new": (now_beijing().date() - pub_dt.date()).days <= 2,
            "has_change": has_change,
            "change_type": chg_type,
            "change_summary": f"{pub_str} 官网发布{notice_type}" if has_change else "",
            "purchaser": purchaser,
            "agency": agency,
            "qualifications": qual,
            "attachments": attachments,
            "requirement_detail": req_detail,
            "tender_intel": intel,
            "base_match_score": score,
            "score_breakdown": breakdown,
            "match_reasons": reasons,
            "summary": summary,
            "source_id": "nantong_bureaus",
            "source_name": "南通各委办局及区县自采网",
            "source_url": item["url"],
            "is_live_fetched": True,
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(enrich_bureau, it) for it in list(active_cands.values())[:24]]
        for f in as_completed(futs):
            res = f.result()
            if res:
                active_results.append(res)

    return active_results, list(award_cands.values())


def parse_award_detail(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    raw_html = ""
    detail_text = ""
    try:
        if item.get("zcy_api_url"):
            rd = requests.get(item["zcy_api_url"], headers={**HEADERS, "Referer": item.get("zcy_base", "") + "/"}, timeout=(3, 6), verify=False)
            if rd.status_code == 200:
                d_obj = (rd.json().get("result") or {}).get("data") or {}
                raw_html = d_obj.get("content") or ""
                detail_text = clean_html_to_text(raw_html)
        else:
            rd = requests.get(item["url"], headers=HEADERS, timeout=(3, 6), verify=False)
            if rd.status_code == 200:
                rd.encoding = "utf-8"
                raw_html = rd.text
                detail_text = clean_html_to_text(raw_html)
    except Exception:
        pass

    title = item["title"]
    # 若正文过短但存在 PDF/DOCX 附件，解析附件提取中标供应商和成交金额
    if len(detail_text) < 260 and raw_html:
        detail_text, _ = enrich_text_with_attachments(raw_html, item["url"], detail_text, None)

    winner = ""
    for pat in [
        r"(?:中标|成交)?供应商名称[：:\s]*([\u4e00-\u9fa5A-Za-z0-9（）()·\-]{4,38}?)(?=[；;。,\s]|供应商地址|中标金额|成交金额)",
        r"(?:中标|成交)(?:单位|人|候选人)[：:\s]*([\u4e00-\u9fa5A-Za-z0-9（）()·\-]{4,38}?)(?=[；;。,\s]|地址|金额)",
    ]:
        mw = re.search(pat, detail_text)
        if mw:
            cand = mw.group(1).strip()
            if not any(b in cand for b in ["详见", "公示", "无", "采购人"]):
                winner = cand
                break

    win_amount_wan: Optional[float] = None
    win_amount_text = "详见原文"
    for pat in [
        r"(?:成交|中标)金额[^0-9¥￥]{0,28}[¥￥]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(万元|万|元)?",
        r"金额（(?:人民币)?）[^0-9¥￥]{0,16}[¥￥]?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(万元|万|元)?",
    ]:
        ma = re.search(pat, detail_text)
        if ma:
            try:
                num = float(ma.group(1).replace(",", ""))
                unit = ma.group(2) or ("元" if num >= 1000 else "万元")
                if num > 0:
                    wan = round(num / 10000.0, 2) if unit == "元" else round(num, 2)
                    if 0.05 <= wan <= 10000:
                        win_amount_wan = wan
                        win_amount_text = f"{wan:.2f} 万元"
                        break
            except Exception:
                continue

    purchaser, _ = extract_contacts(detail_text, item.get("purchaser_hint", ""))
    prov, city, dist, _, ring = infer_region(title, detail_text, item.get("province", "江苏"), item.get("default_city", "南通市"), item.get("district_hint", ""))
    if "qdsrmzf" in item.get("url", "") or "启东" in title:
        prov, city, dist, ring = "江苏", "南通市", "启东市", "qidong"

    if not winner and win_amount_wan is None:
        return None

    return {
        "id": "AW-" + hashlib.md5(item["url"].encode("utf-8")).hexdigest()[:8].upper(),
        "title": title,
        "province": prov,
        "city": city,
        "district": dist,
        "region_label": f"{prov} · {city.replace('市', '')} · {dist}",
        "is_qidong": ring == "qidong",
        "is_nantong": ring in ("qidong", "nantong"),
        "category": classify_category(title),
        "award_date": item.get("date") or now_beijing().strftime("%Y-%m-%d"),
        "purchaser": purchaser.get("name") or "详见官网公告",
        "winner": winner or "详见官网公告",
        "win_amount_wan": win_amount_wan,
        "win_amount_text": win_amount_text,
        "source_url": item["url"],
    }


def fetch_award_intelligence(extra_nantong_awards: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """采集启东、南通及沪浙近期软件中标/成交结果，建立同行报价与历史成交情报库。"""
    cands: Dict[str, Dict[str, Any]] = {}
    for it in extra_nantong_awards:
        cands[it["url"]] = it

    # 1. 启东政府网历史成交结果（最近60天）
    search_api = "http://www.qidong.gov.cn/truecms/searchController/getResult.do"
    start_60d = (now_beijing() - dt.timedelta(days=60)).strftime("%Y-%m-%d")
    for kw in ["软件", "系统", "平台", "网站", "运维", "信息化"]:
        try:
            r = requests.post(
                search_api,
                data={
                    "flag": "1",
                    "site": "qdsrmzf",
                    "siteId": "71b523c5-6c16-4055-b93c-d3e8ed683b96",
                    "pageSize": "20",
                    "searchScope": "title",
                    "order": "time",
                    "searchStarttime": start_60d,
                    "query": kw,
                },
                headers=HEADERS,
                timeout=(4, 7),
            )
            if r.status_code != 200:
                continue
            r.encoding = "utf-8"
            m_ul = re.search(r'<ul class="search-list[^>]*>(.*?)</ul>', r.text, re.S)
            if not m_ul:
                continue
            for href, raw_t, d_str in re.findall(
                r'<li[^>]*>.*?<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>.*?(\d{4}-\d{2}-\d{2})',
                m_ul.group(1),
                re.S,
            ):
                if "/zzcg/" not in href or ".html" not in href:
                    continue
                title = re.sub(r"(?<=[\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])", "", clean_html_to_text(raw_t))
                if any(k in title for k in ["成交", "中标", "结果"]) and is_software_award(title):
                    full_url = re.sub(r"(?<!:)//+", "/", href)
                    cands[full_url] = {"title": title, "url": full_url, "date": d_str, "province": "江苏", "default_city": "南通市", "district_hint": "启东市"}
        except Exception:
            pass

    # 2. 上海 & 浙江政采云软件开发中标结果（补充江浙沪定价基准）
    recent_ms = int((time.time() - 20 * 86400) * 1000)
    for base, prov, dcity in [("http://www.zfcg.sh.gov.cn", "上海", "上海市"), ("https://zfcg.czt.zj.gov.cn", "浙江", "杭州市")]:
        try:
            resp = requests.post(
                f"{base}/portal/category",
                json={"pageNo": 1, "pageSize": 15, "categoryCode": "ZcyAnnouncement", "keyword": "软件开发", "publishDateBegin": recent_ms},
                headers={**HEADERS, "Referer": f"{base}/", "Content-Type": "application/json;charset=UTF-8"},
                timeout=(4, 7),
                verify=False,
            )
            if resp.status_code != 200:
                continue
            arr = ((resp.json().get("result") or {}).get("data") or {}).get("data") or []
            cnt = 0
            for row in arr:
                pname = row.get("pathName") or ""
                if not ("中标" in pname or "成交" in pname):
                    continue
                aid = row.get("articleId")
                title = re.sub(r"\[[^\]]+\]$", "", (row.get("title") or "").strip()).strip()
                if not aid or not title or not is_software_award(title):
                    continue
                ts_ms = int(row.get("publishDate") or int(time.time() * 1000))
                d_str = dt.datetime.fromtimestamp(min(ts_ms / 1000.0, now_beijing().timestamp()), tz=BEIJING_TZ).strftime("%Y-%m-%d")
                web_url = f"{base}/site/detail?parentId=600007&articleId={urllib.parse.quote(aid)}"
                api_url = f"{base}/portal/detail?articleId={urllib.parse.quote(aid)}&timestamp={int(time.time())}"
                cands[web_url] = {
                    "title": title,
                    "url": web_url,
                    "zcy_api_url": api_url,
                    "zcy_base": base,
                    "date": d_str,
                    "province": prov,
                    "default_city": dcity,
                    "district_hint": row.get("districtName") or "",
                    "purchaser_hint": row.get("purchaseName") or "",
                }
                cnt += 1
                if cnt >= 6:
                    break
        except Exception:
            pass

    awards: List[Dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(parse_award_detail, it) for it in list(cands.values())[:38]]
        for f in as_completed(futs):
            res = f.result()
            if res:
                awards.append(res)

    # 去重并按 启东 > 南通 > 日期倒序 排列
    dedup: Dict[str, Dict[str, Any]] = {}
    for aw in awards:
        key = f"{aw['city']}::{aw['title']}"
        if key not in dedup or (aw["win_amount_wan"] is not None and dedup[key]["win_amount_wan"] is None):
            dedup[key] = aw

    out = list(dedup.values())
    out.sort(key=lambda x: (1 if x["is_qidong"] else 0, 1 if x["is_nantong"] else 0, x["award_date"]), reverse=True)
    return out[:35]


# ==============================================================================
# 数据源 1A：启东市人民政府网（自主采购 / 采购前询价）+ 南通实时库接口
# ==============================================================================
def fetch_qidong_gov_portals() -> List[Dict[str, Any]]:
    """采集启东市人民政府网（自主采购、采购前询价）及南通各部门自采软件标讯。"""
    candidates: Dict[str, Dict[str, Any]] = {}

    # 1. 直接抓取启东市政府网「自主采购」与「采购前询价」最新静态列表页
    for col_url, col_label in [
        ("http://www.qidong.gov.cn/qdsrmzf/zzcg/zzcg.html", "自主采购"),
        ("http://www.qidong.gov.cn/qdsrmzf/cgqxj/cgqxj.html", "采购前询价"),
    ]:
        try:
            r = requests.get(col_url, headers=HEADERS, timeout=(4, 8))
            if r.status_code == 200:
                r.encoding = "utf-8"
                for m in re.finditer(
                    r'<a[^>]+href=["\']([^"\']*content/[^"\']+\.html)["\'][^>]*(?:title=["\']([^"\']+)["\'])?[^>]*>([^<]*)</a>\s*(?:<span[^>]*>(\d{4}-\d{2}-\d{2})</span>)?',
                    r.text,
                ):
                    href = m.group(1)
                    title = (m.group(2) or m.group(3) or "").strip()
                    pub_date = m.group(4) or now_beijing().strftime("%Y-%m-%d")
                    if not is_software_tender(title):
                        continue
                    full_url = re.sub(r"(?<!:)//+", "/", urllib.parse.urljoin("http://www.qidong.gov.cn/", href.lstrip("/")))
                    candidates[full_url] = {
                        "title": title,
                        "url": full_url,
                        "infodate": pub_date,
                        "col_label": col_label,
                    }
        except Exception as e:
            print(f"[WARN] 启东政府网栏目 {col_label} 抓取失败: {e}", file=sys.stderr)

    # 2. 通过 TrueCMS 全文检索接口并发挖掘最近 90 天内启东自主采购/采购前询价中的全部软件项目
    search_api = "http://www.qidong.gov.cn/truecms/searchController/getResult.do"
    start_45d = (now_beijing() - dt.timedelta(days=90)).strftime("%Y-%m-%d")
    qd_queries = ["软件", "信息系统", "管理平台", "云平台", "财务云", "系统改造", "开发", "网站", "小程序", "信息化", "数据接口"]

    def _run_qd_query(kw: str) -> List[Dict[str, str]]:
        out: List[Dict[str, str]] = []
        try:
            r = requests.post(
                search_api,
                data={
                    "flag": "1",
                    "site": "qdsrmzf",
                    "siteId": "71b523c5-6c16-4055-b93c-d3e8ed683b96",
                    "pageSize": "25",
                    "searchScope": "title",
                    "order": "time",
                    "searchStarttime": start_45d,
                    "query": kw,
                },
                headers=HEADERS,
                timeout=(4, 10),
            )
            if r.status_code != 200:
                return out
            r.encoding = "utf-8"
            m_ul = re.search(r'<ul class="search-list[^>]*>(.*?)</ul>', r.text, re.S)
            if not m_ul:
                return out
            for href, raw_t, d_str in re.findall(
                r'<li[^>]*>.*?<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>.*?(\d{4}-\d{2}-\d{2})',
                m_ul.group(1),
                re.S,
            ):
                if not (("/zzcg/" in href or "/cgqxj/" in href) and ".html" in href):
                    continue
                title = clean_html_to_text(raw_t)
                title = re.sub(r"(?<=[\u4e00-\u9fa5])\s+(?=[\u4e00-\u9fa5])", "", title)
                if not is_software_tender(title):
                    continue
                full_url = re.sub(r"(?<!:)//+", "/", href)
                out.append({
                    "title": title,
                    "url": full_url,
                    "infodate": d_str,
                    "col_label": "采购前询价" if "/cgqxj/" in full_url else "自主采购",
                })
        except Exception as e:
            print(f"[WARN] 启东政府网检索({kw})失败: {e}", file=sys.stderr)
        return out

    with ThreadPoolExecutor(max_workers=4) as pool:
        for batch in pool.map(_run_qd_query, qd_queries):
            for rec in batch:
                if rec["url"] not in candidates:
                    candidates[rec["url"]] = rec

    results: List[Dict[str, Any]] = []

    def enrich_qd_item(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raw_html = ""
        detail_text = ""
        try:
            rd = requests.get(item["url"], headers=HEADERS, timeout=(3, 6))
            if rd.status_code == 200:
                rd.encoding = "utf-8"
                raw_html = rd.text
                detail_text = clean_html_to_text(raw_html)
        except Exception:
            pass

        title = item["title"]
        pub_str = item["infodate"] or now_beijing().strftime("%Y-%m-%d")
        try:
            pub_dt = dt.datetime.strptime(pub_str[:10], "%Y-%m-%d")
        except Exception:
            pub_dt = now_beijing()
            pub_str = pub_dt.strftime("%Y-%m-%d")

        prov, city, dist, km, ring = "江苏", "南通市", "启东市", 0, "qidong"
        is_qd, is_nt = True, True

        notice_type, method, has_change, chg_type = classify_notice_and_method(title, item["col_label"], detail_text)
        if item["col_label"] == "采购前询价" and "更正" not in notice_type:
            notice_type = "采购前询价公告"
            method = "询价采购"

        src_label_qd = f"启东市人民政府网（{item['col_label']}）"
        budget_wan, budget_text = extract_budget(detail_text)
        detail_text, attachments = enrich_text_with_attachments(raw_html, item["url"], detail_text, budget_wan, src_label_qd)
        if budget_wan is None:
            budget_wan, budget_text = extract_budget(detail_text)

        deadline_str, days_left = extract_deadline(detail_text, pub_dt, notice_type, title)
        purchaser, agency = extract_contacts(detail_text)
        category = classify_category(title)

        qual = diagnose_qualifications(title, detail_text, budget_wan, method, is_qd, is_nt, prov)
        intel = build_tender_intel(title, detail_text, notice_type, method, purchaser["name"], is_qd, is_nt)
        score, breakdown, reasons = score_tender_for_qidong_startup(
            ring, km, budget_wan, qual, category, method, days_left, notice_type
        )

        tid = "JS-QD-" + hashlib.md5(item["url"].encode("utf-8")).hexdigest()[:8].upper()
        req_detail = extract_requirement_detail(detail_text, title)
        summary = extract_summary(detail_text, title, purchaser["name"], budget_text, method)

        tags = ["启东本地", item["col_label"], category]
        if qual["barrier_level"] == "low":
            tags.append("零专项资质门槛")

        return {
            "id": tid,
            "title": title,
            "province": prov,
            "city": city,
            "district": dist,
            "region_label": "江苏 · 南通 · 启东市",
            "is_qidong": True,
            "is_nantong": True,
            "geo_ring": "qidong",
            "distance_km": 0,
            "notice_type": notice_type,
            "procurement_method": method,
            "category": category,
            "tags": list(dict.fromkeys(tags))[:4],
            "budget_wan": budget_wan,
            "budget_text": budget_text,
            "publish_date": pub_str,
            "deadline_date": deadline_str,
            "days_left": days_left,
            "is_today_new": (now_beijing().date() - pub_dt.date()).days <= 2,
            "has_change": has_change,
            "change_type": chg_type,
            "change_summary": f"{pub_str} 启东市政府网发布{notice_type}" if has_change else "",
            "purchaser": purchaser,
            "agency": agency,
            "qualifications": qual,
            "attachments": attachments,
            "requirement_detail": req_detail,
            "tender_intel": intel,
            "base_match_score": score,
            "score_breakdown": breakdown,
            "match_reasons": reasons,
            "summary": summary,
            "source_id": "qidong_gov",
            "source_name": f"启东市人民政府网（{item['col_label']}）",
            "source_url": item["url"],
            "is_live_fetched": True,
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(enrich_qd_item, it) for it in candidates.values()]
        for f in as_completed(futs):
            res = f.result()
            if res:
                results.append(res)

    return results


def fetch_nantong_realtime_api() -> List[Dict[str, Any]]:
    """直连南通市公共资源交易平台 EWB-FRONT 实时业务列表接口，弥补全文检索索引延迟。"""
    api = "http://ggzyjy.nantong.gov.cn/EWB-FRONT/rest/infolist/getJyInfoList"
    guid = "7eb5f7f1-9041-43ad-8e13-8fcb82ea831a"
    raw_records: Dict[str, Dict[str, Any]] = {}

    queries = [
        ("003002001004", "启东"),
        ("003009001", "启东"),
        ("003001009", "启东"),
        ("003002001004", ""),
        ("003009001", ""),
    ]
    for cat, search in queries:
        try:
            param = {
                "siteGuid": guid,
                "searchTitle": search,
                "diqu": "",
                "categorymum": cat,
                "pageIndex": 0,
                "pageSize": 25,
            }
            r = requests.post(
                api,
                data={"params": json.dumps(param)},
                headers={**HEADERS, "X-Requested-With": "XMLHttpRequest"},
                timeout=(4, 7),
            )
            if r.status_code != 200:
                continue
            custom = r.json().get("custom") or r.json()
            rows = custom.get("Table") or []
            for row in rows:
                title = clean_html_to_text(row.get("title") or "")
                link = row.get("infourl") or ""
                if not link or not is_software_tender(title):
                    continue
                full_url = urllib.parse.urljoin("http://ggzyjy.nantong.gov.cn/", link.lstrip("/"))
                raw_records[full_url] = {
                    "title": title,
                    "url": full_url,
                    "infodate": (row.get("infodate") or "")[:10],
                }
        except Exception as e:
            print(f"[WARN] 南通实时接口({cat}/{search})失败: {e}", file=sys.stderr)

    results: List[Dict[str, Any]] = []

    def enrich_nt(item: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        raw_html = ""
        detail_text = ""
        try:
            rd = requests.get(item["url"], headers=HEADERS, timeout=(3, 5))
            if rd.status_code == 200:
                rd.encoding = rd.apparent_encoding or "utf-8"
                raw_html = rd.text
                detail_text = clean_html_to_text(raw_html)
        except Exception:
            pass

        title = item["title"]
        pub_str = item["infodate"] or now_beijing().strftime("%Y-%m-%d")
        try:
            pub_dt = dt.datetime.strptime(pub_str[:10], "%Y-%m-%d")
        except Exception:
            pub_dt = now_beijing()
            pub_str = pub_dt.strftime("%Y-%m-%d")

        prov, city, dist, km, ring = infer_region(title, detail_text, "江苏", "南通市", "")
        is_qd = ring == "qidong"
        is_nt = is_qd or ("南通" in city)

        notice_type, method, has_change, chg_type = classify_notice_and_method(title, "", detail_text)
        budget_wan, budget_text = extract_budget(detail_text)
        detail_text, attachments = enrich_text_with_attachments(raw_html, item["url"], detail_text, budget_wan, "南通市公共资源交易平台（含启东分中心）")
        if budget_wan is None:
            budget_wan, budget_text = extract_budget(detail_text)
        deadline_str, days_left = extract_deadline(detail_text, pub_dt, notice_type, title)
        purchaser, agency = extract_contacts(detail_text)
        category = classify_category(title)

        qual = diagnose_qualifications(title, detail_text, budget_wan, method, is_qd, is_nt, prov)
        intel = build_tender_intel(title, detail_text, notice_type, method, purchaser["name"], is_qd, is_nt)
        score, breakdown, reasons = score_tender_for_qidong_startup(
            ring, km, budget_wan, qual, category, method, days_left, notice_type
        )

        tid = "JS-" + hashlib.md5(item["url"].encode("utf-8")).hexdigest()[:10].upper()
        req_detail = extract_requirement_detail(detail_text, title)
        summary = extract_summary(detail_text, title, purchaser["name"], budget_text, method)

        tags = [category, method]
        if is_qd:
            tags.insert(0, "启东本地")
        elif is_nt:
            tags.insert(0, "南通辖区")
        if qual["sme_exclusive"]:
            tags.append("专门面向中小微")
        elif qual["barrier_level"] == "low":
            tags.append("零专项资质门槛")

        return {
            "id": tid,
            "title": title,
            "province": prov,
            "city": city,
            "district": dist,
            "region_label": f"{prov} · {city.replace('市', '')} · {dist}",
            "is_qidong": is_qd,
            "is_nantong": is_nt,
            "geo_ring": ring,
            "distance_km": km,
            "notice_type": notice_type,
            "procurement_method": method,
            "category": category,
            "tags": list(dict.fromkeys(tags))[:4],
            "budget_wan": budget_wan,
            "budget_text": budget_text,
            "publish_date": pub_str,
            "deadline_date": deadline_str,
            "days_left": days_left,
            "is_today_new": (now_beijing().date() - pub_dt.date()).days <= 2,
            "has_change": has_change,
            "change_type": chg_type,
            "change_summary": f"{pub_str} 官网发布{notice_type}，请留意最新时间与条款调整" if has_change else "",
            "purchaser": purchaser,
            "agency": agency,
            "qualifications": qual,
            "attachments": attachments,
            "requirement_detail": req_detail,
            "tender_intel": intel,
            "base_match_score": score,
            "score_breakdown": breakdown,
            "match_reasons": reasons,
            "summary": summary,
            "source_id": "nantong_ggzy",
            "source_name": "南通市公共资源交易平台（含启东分中心）",
            "source_url": item["url"],
            "is_live_fetched": True,
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(enrich_nt, it) for it in raw_records.values()]
        for f in as_completed(futs):
            res = f.result()
            if res:
                results.append(res)

    return results


# ==============================================================================
# 数据源 2 & 3：上海政府采购网 & 浙江政府采购网（政采云官方接口）
# ==============================================================================
def fetch_zcy_portal(
    source_id: str,
    source_name: str,
    base_url: str,
    province: str,
    default_city: str,
    keywords: List[str],
    max_items: int = 24,
) -> List[Dict[str, Any]]:
    cat_api = f"{base_url}/portal/category"
    h = {
        **HEADERS,
        "Referer": f"{base_url}/",
        "Origin": base_url,
        "Content-Type": "application/json;charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
    }

    candidates: Dict[str, Dict[str, Any]] = {}
    recent_begin_ms = int((time.time() - 25 * 86400) * 1000)
    for kw in keywords:
        for page_no in (1, 2):
            body = {
                "pageNo": page_no,
                "pageSize": 20,
                "categoryCode": "ZcyAnnouncement",
                "keyword": kw,
                "isExact": 0,
                "publishDateBegin": recent_begin_ms,
            }
            try:
                resp = requests.post(cat_api, json=body, headers=h, timeout=(4, 7), verify=False)
                if resp.status_code != 200:
                    break
                arr = ((resp.json().get("result") or {}).get("data") or {}).get("data") or []
                if not arr:
                    break
                for row in arr:
                    aid = row.get("articleId")
                    title = (row.get("title") or "").strip()
                    path_name = (row.get("pathName") or "").strip()
                    if not aid or not title:
                        continue
                    if any(skip in path_name for skip in ["结果", "合同", "验收", "成交", "中标", "单一来源"]):
                        continue
                    if any(skip in title for skip in ["网上超市采购项目成交", "杀毒软件的网上超市", "配套国产化软件"]):
                        continue
                    if not is_software_tender(title):
                        continue
                    candidates[aid] = row
            except Exception as e:
                print(f"[WARN] {source_name} keyword={kw} p={page_no} err: {e}", file=sys.stderr)
                break

    ordered = sorted(
        candidates.values(),
        key=lambda r: int(r.get("publishDate") or 0),
        reverse=True,
    )[:max_items]

    results: List[Dict[str, Any]] = []

    def enrich_zcy(row: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        aid = row["articleId"]
        title = re.sub(r"\[[^\]]+\]$", "", (row.get("title") or "").strip()).strip()
        path_name = row.get("pathName") or "采购公告"
        dist_name = row.get("districtName") or ""
        purchaser_hint = row.get("purchaseName") or row.get("author") or ""
        ts_ms = int(row.get("publishDate") or int(time.time() * 1000))
        # ZCY timestamp occasionally uses future stickLevel or ms epoch
        pub_dt = dt.datetime.fromtimestamp(min(ts_ms / 1000.0, now_beijing().timestamp()), tz=BEIJING_TZ)
        pub_str = pub_dt.strftime("%Y-%m-%d")

        detail_url_api = f"{base_url}/portal/detail?articleId={urllib.parse.quote(aid)}&timestamp={int(time.time())}"
        web_url = f"{base_url}/site/detail?parentId=600007&articleId={urllib.parse.quote(aid)}"

        raw_html = ""
        detail_text = ""
        budget_hint = row.get("budgetPrice")
        try:
            rd = requests.get(detail_url_api, headers=h, timeout=(3, 6), verify=False)
            if rd.status_code == 200:
                d_obj = (rd.json().get("result") or {}).get("data") or {}
                raw_html = d_obj.get("content") or ""
                detail_text = clean_html_to_text(raw_html)
        except Exception:
            pass

        prov, city, dist, km, ring = infer_region(title, detail_text, province, default_city, dist_name)
        is_qd = ring == "qidong"
        is_nt = ring in ("qidong", "nantong")

        notice_type, method, has_change, chg_type = classify_notice_and_method(title, path_name, detail_text)
        budget_wan, budget_text = extract_budget(detail_text, budget_hint)
        detail_text, attachments = enrich_text_with_attachments(raw_html, web_url, detail_text, budget_wan, source_name)
        if budget_wan is None:
            budget_wan, budget_text = extract_budget(detail_text, budget_hint)
        deadline_str, days_left = extract_deadline(detail_text, pub_dt, notice_type, title)
        purchaser, agency = extract_contacts(detail_text, purchaser_hint)
        category = classify_category(title)

        qual = diagnose_qualifications(title, detail_text, budget_wan, method, is_qd, is_nt, prov)
        score, breakdown, reasons = score_tender_for_qidong_startup(
            ring, km, budget_wan, qual, category, method, days_left, notice_type
        )

        prefix = "SH" if province == "上海" else "ZJ"
        tid = f"{prefix}-" + hashlib.md5(aid.encode("utf-8")).hexdigest()[:10].upper()
        req_detail = extract_requirement_detail(detail_text, title)
        summary = extract_summary(detail_text, title, purchaser["name"], budget_text, method)

        tags = [category, method]
        if ring == "cross_river_1h":
            tags.insert(0, "1h跨江圈")
        if qual["sme_exclusive"]:
            tags.append("专门面向中小微")
        elif qual["barrier_level"] == "low":
            tags.append("零专项资质门槛")

        return {
            "id": tid,
            "title": title,
            "province": prov,
            "city": city,
            "district": dist,
            "region_label": f"{prov} · {city.replace('市', '')} · {dist}",
            "is_qidong": is_qd,
            "is_nantong": is_nt,
            "geo_ring": ring,
            "distance_km": km,
            "notice_type": notice_type,
            "procurement_method": method,
            "category": category,
            "tags": list(dict.fromkeys(tags))[:4],
            "budget_wan": budget_wan,
            "budget_text": budget_text,
            "publish_date": pub_str,
            "deadline_date": deadline_str,
            "days_left": days_left,
            "is_today_new": (now_beijing().date() - pub_dt.date()).days <= 2,
            "has_change": has_change,
            "change_type": chg_type,
            "change_summary": f"{pub_str} 官网发布{notice_type}" if has_change else "",
            "purchaser": purchaser,
            "agency": agency,
            "qualifications": qual,
            "attachments": attachments,
            "requirement_detail": req_detail,
            "base_match_score": score,
            "score_breakdown": breakdown,
            "match_reasons": reasons,
            "summary": summary,
            "source_id": source_id,
            "source_name": source_name,
            "source_url": web_url,
            "is_live_fetched": True,
        }

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(enrich_zcy, row) for row in ordered]
        for f in as_completed(futs):
            res = f.result()
            if res:
                results.append(res)

    return results


def is_boilerplate_summary(text: str) -> bool:
    s = (text or "").strip()
    if len(s) < 28:
        return True
    has_real_biz = any(k in s for k in ("功能模块", "主要建设内容", "本项目为", "云平台综合服务", "提供通话", "一体化服务", "开发部署", "采购内容包括"))
    if has_real_biz:
        return False
    if any(k in s for k in (
        "详见磋商文件", "详见招标文件", "详见采购文件", "二、申请人的资格要求",
        "潜在供应商应在", "潜在投标人应在", "累计次数", "字体：[", "我要打印",
        "获取采购文件", "递交投标文件", "提交响应文件",
    )):
        return True
    return False


def extract_requirement_detail(text: str, title: str = "") -> str:
    """从公告正文及已解析的 .docx/.pdf 附件中提取真实项目建设内容与业务需求描述。"""
    if not text:
        return ""
    cleaned = re.sub(
        r"【信息来源[^】]*】|阅读次数[：:\s]*\d*|累计次数[：:\s]*\d*\s*次?|字体[：:\s]*\[[^]]*\]|\[\s*字号[^]]*\]|【\s*我要打印\s*】|【\s*关闭\s*】|打印本页|关闭窗口",
        " ",
        text,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    # 优先从 .docx/询价公告典型的“项目概况及采购需求”/“主要建设内容”提取完整段落
    markers = [
        "一、项目概况及采购需求",
        "项目概况及采购需求",
        "（一）项目概况",
        "（二）建设内容",
        "主要建设内容",
        "功能模块",
        "二、采购需求",
        "采购需求：",
        "服务内容：",
        "建设内容：",
    ]
    for mk in markers:
        pos = cleaned.find(mk)
        while pos != -1:
            head_probe = cleaned[pos: pos + 40]
            # 跳过“采购需求：详见磋商文件”这种空洞占位
            if any(p in head_probe for p in ("详见磋商文件", "详见招标文件", "详见采购文件")):
                pos = cleaned.find(mk, pos + len(mk))
                continue
            chunk = cleaned[pos: pos + 560].strip()
            if not is_boilerplate_summary(chunk) and len(chunk) >= 45:
                if len(chunk) > 420:
                    cut = max(chunk.rfind("。", 180, 460), chunk.rfind("；", 180, 460))
                    if cut > 160:
                        chunk = chunk[: cut + 1]
                    else:
                        chunk = chunk[:460] + "…"
                return chunk
            pos = cleaned.find(mk, pos + len(mk))

    # 兜底：若存在“本项目为...”且有实质业务描述
    m_proj = re.search(r"(本项目(?:为|采用|包含|拟|旨在|主要)[^。]{15,380}。)", cleaned)
    if m_proj and not is_boilerplate_summary(m_proj.group(1)):
        return m_proj.group(1).strip()

    return ""


def normalize_project_core_key(city: str, title: str) -> str:
    """将不同官网/阶段的同项目标题归一化为可匹配的核心项目名。"""
    t = (title or "").strip()
    t = re.sub(r"^\[[^\]]{1,6}\]\s*", "", t)
    # 移除常见阶段、方式与重复后缀
    suffix_patterns = [
        r"(?:采购前市场询价公告|项目市场询价公告|市场询价公告|询价采购公告|询价文件|采购磋商文件|"
        r"竞争性磋商公告|竞争性谈判公告|公开招标公告|招标计划公告|资格后审公告|更正公告|变更公告|"
        r"延期公告|补充公告|终止公告|废标公告|流标公告|比选公告|比价公告|竞价公告|意见征询公示|"
        r"单一来源采购公示|采购公告|招标公告|公告|公示|项目)$",
        r"[（(](?:二次|第二次|重新采购|重新招标|二|三|第三次)[）)]\s*$",
    ]
    for _ in range(4):
        prev = t
        for pat in suffix_patterns:
            t = re.sub(pat, "", t).strip()
        if t == prev:
            break
    # 移除空白与标点
    t_core = re.sub(r"[\s\(\)（）\[\]【】《》“”\"'、，。：:·\-—_]+", "", t).lower()
    return f"{city.replace('市', '')}::{t_core}" if len(t_core) >= 8 else ""


def merge_cross_source_projects(all_tenders: List[Dict[str, Any]]) -> int:
    """将启东市政府网（询价/自采）与南通公共资源（正式招标/更正）中的同项目聚合互补。"""
    groups: List[List[Dict[str, Any]]] = []
    key_to_group: Dict[str, List[Dict[str, Any]]] = {}

    for t in all_tenders:
        city = t.get("city") or ""
        norm_key = normalize_project_core_key(city, t.get("title", ""))
        if not norm_key:
            continue
        if norm_key in key_to_group:
            key_to_group[norm_key].append(t)
        else:
            # 模糊前缀合并：同城且核心名互相包含（>=12字）
            matched_grp = None
            city_p, core_str = norm_key.split("::", 1)
            for ek, egrp in key_to_group.items():
                ecity_p, ecore_str = ek.split("::", 1)
                if ecity_p != city_p:
                    continue
                shorter, longer = (core_str, ecore_str) if len(core_str) <= len(ecore_str) else (ecore_str, core_str)
                if len(shorter) >= 12 and shorter in longer:
                    matched_grp = egrp
                    break
            if matched_grp is not None:
                matched_grp.append(t)
            else:
                new_grp = [t]
                key_to_group[norm_key] = new_grp
                groups.append(new_grp)

    merged_group_count = 0
    for grp in groups:
        if len(grp) < 2:
            continue
        # 去重 URL 确认确实存在多条不同官网/阶段公告
        uniq_urls = {x.get("source_url") for x in grp if x.get("source_url")}
        if len(uniq_urls) < 2:
            continue
        merged_group_count += 1

        # 1. 收集全组去重附件（标注来源平台）
        merged_atts: List[Dict[str, str]] = []
        seen_att_urls = set()
        for item in sorted(grp, key=lambda x: x.get("publish_date") or "", reverse=True):
            src_name = item.get("source_name") or "官方公告"
            for att in item.get("attachments") or []:
                au = att.get("url") or ""
                if au and au not in seen_att_urls:
                    seen_att_urls.add(au)
                    att_copy = dict(att)
                    if not att_copy.get("source_name"):
                        att_copy["source_name"] = src_name
                    merged_atts.append(att_copy)

        # 2. 选择全组信息质量最高、非套话的真实项目需求详情（优先来自 .docx/询价需求正文）
        best_req = ""
        best_req_src = ""
        best_req_score = -1
        for item in grp:
            cand = (item.get("requirement_detail") or "").strip()
            if not cand or is_boilerplate_summary(cand):
                continue
            q_score = len(cand)
            if any(k in cand for k in ("功能模块", "主要建设内容", "项目概况及采购需求", "本项目为")):
                q_score += 500
            if "qidong.gov.cn" in (item.get("source_url") or ""):
                q_score += 200
            if q_score > best_req_score:
                best_req_score = q_score
                best_req = cand
                best_req_src = item.get("source_name") or ""

        # 3. 采购人单位互补 + 最严资格与真实预算跨源同步
        best_purchaser_name = ""
        best_purchaser_addr = ""
        best_budget_wan: Optional[float] = None
        best_budget_text = ""
        barrier_rank = {"low": 0, "medium": 1, "high": 2, "blocked": 3}
        strictest_qual: Optional[Dict[str, Any]] = None
        strictest_key = (-1, -1)

        for item in grp:
            p = item.get("purchaser") or {}
            pn = p.get("name") or ""
            if pn and "详见" not in pn and not best_purchaser_name:
                best_purchaser_name = pn
            pa = p.get("address") or ""
            if pa and not best_purchaser_addr:
                best_purchaser_addr = pa

            bw = item.get("budget_wan")
            if isinstance(bw, (int, float)) and bw > 0:
                if best_budget_wan is None or item.get("publish_date", "") >= "":
                    best_budget_wan = float(bw)
                    best_budget_text = item.get("budget_text") or f"{bw:.2f} 万元"

            q = item.get("qualifications") or {}
            rk = (barrier_rank.get(q.get("barrier_level", "low"), 0), len(q.get("blocking_reasons") or []))
            if rk > strictest_key:
                strictest_key = rk
                strictest_qual = q

        # 4. 把聚合成果写回组内每条标讯（保证无论从哪个入口点开都能看到全貌与最严资格）
        for item in grp:
            cur_url = item.get("source_url") or ""
            related = []
            for other in sorted(grp, key=lambda x: x.get("publish_date") or "", reverse=True):
                if other.get("source_url") == cur_url:
                    continue
                related.append({
                    "id": other.get("id") or "",
                    "title": other.get("title") or "",
                    "source_name": other.get("source_name") or "官方平台",
                    "notice_type": other.get("notice_type") or "相关公告",
                    "publish_date": other.get("publish_date") or "",
                    "budget_text": other.get("budget_text") or "详见官网正文",
                    "source_url": other.get("source_url") or "",
                    "attachments_count": len(other.get("attachments") or []),
                })
            item["related_notices"] = related
            item["multi_source_count"] = len(uniq_urls)

            if merged_atts:
                item["attachments"] = list(merged_atts)

            if best_req:
                cur_req = (item.get("requirement_detail") or "").strip()
                if not cur_req or is_boilerplate_summary(cur_req) or (best_req_src and best_req_src != item.get("source_name")):
                    item["requirement_detail"] = best_req
                    if best_req_src and best_req_src != item.get("source_name"):
                        item["requirement_source"] = best_req_src
                if is_boilerplate_summary(item.get("summary") or ""):
                    item["summary"] = best_req[:150].rstrip("，、；") + ("…" if len(best_req) > 150 else "")

            p = item.setdefault("purchaser", {})
            if (not p.get("name") or "详见" in p.get("name", "")) and best_purchaser_name:
                p["name"] = best_purchaser_name
            if not p.get("address") and best_purchaser_addr:
                p["address"] = best_purchaser_addr

            # 同步明确预算
            budget_updated = False
            if (item.get("budget_wan") is None or item.get("budget_wan", 0) <= 0) and best_budget_wan is not None:
                item["budget_wan"] = best_budget_wan
                item["budget_text"] = best_budget_text
                budget_updated = True

            # 同步最严资格壁垒（防止询价页漏写特许资质而虚高为 90 分）
            cur_q = item.setdefault("qualifications", {})
            qual_updated = False
            if strictest_qual is not None:
                cur_rank = (barrier_rank.get(cur_q.get("barrier_level", "low"), 0), len(cur_q.get("blocking_reasons") or []))
                if strictest_key > cur_rank:
                    cur_q["barrier_level"] = strictest_qual.get("barrier_level", cur_q.get("barrier_level", "low"))
                    cur_q["barrier_label"] = strictest_qual.get("barrier_label", cur_q.get("barrier_label", ""))
                    s_blocks = list(strictest_qual.get("blocking_reasons") or [])
                    if s_blocks:
                        cur_q["blocking_reasons"] = s_blocks
                        cur_m = list(cur_q.get("mandatory_list") or [])
                        for br in reversed(s_blocks):
                            tag_line = f"【硬性阻断】{br}"
                            if tag_line not in cur_m:
                                cur_m.insert(0, tag_line)
                        cur_q["mandatory_list"] = cur_m
                    req_merged = sorted(list(set(list(cur_q.get("required_cert_keys") or []) + list(strictest_qual.get("required_cert_keys") or []))))
                    cur_q["required_cert_keys"] = req_merged
                    cur_q["startup_advice"] = strictest_qual.get("startup_advice", cur_q.get("startup_advice", ""))
                    qual_updated = True

            # 同步将阻断原因写入 tender_intel.disqualify_flags 首位
            blocks_now = cur_q.get("blocking_reasons") or []
            if blocks_now:
                intel = item.setdefault("tender_intel", {"disqualify_flags": [], "scoring_hints": [], "call_script": []})
                flags = list(intel.get("disqualify_flags") or [])
                for br in reversed(blocks_now):
                    msg = f"【硬性阻断】{br}"
                    if msg not in flags:
                        flags.insert(0, msg)
                intel["disqualify_flags"] = flags[:6]

            # 若预算或资格发生跨源升级，立即重算匹配分
            if budget_updated or qual_updated:
                sc, bd, rs = score_tender_for_qidong_startup(
                    item.get("geo_ring", "jzh_other"),
                    int(item.get("distance_km") or 200),
                    item.get("budget_wan"),
                    cur_q,
                    item.get("category", "软件定制开发"),
                    item.get("procurement_method", ""),
                    int(item.get("days_left") if item.get("days_left") is not None else 5),
                    item.get("notice_type", ""),
                )
                item["base_match_score"] = sc
                item["score_breakdown"] = bd
                item["match_reasons"] = rs

    return merged_group_count


def extract_summary(text: str, title: str, purchaser_name: str, budget_text: str, method: str) -> str:
    req = extract_requirement_detail(text, title)
    if req and len(req) >= 35:
        return req[:155].rstrip("，、；") + ("…" if len(req) > 155 else "")
    if text:
        cleaned = text
        # 剔除官网头部面包屑、字号按钮、阅读次数等导航噪音
        for marker in ["项目概况", "一、项目基本情况", "一、采购项目", "二、更正信息"]:
            idx = cleaned.find(marker)
            if 0 <= idx < 350:
                cleaned = cleaned[idx:]
                break
        cleaned = re.sub(r"^首页\s*[>＞»/]\s*(?:[\u4e00-\u9fa5A-Za-z0-9]+\s*[>＞»/]\s*)+", "", cleaned)
        cleaned = re.sub(r"【信息来源[^】]*】|阅读次数[：:\s]*\d*|信息发布(?:单位|人员)[：:\s]*|\[\s*字号[^]]*\]|【\s*我要打印\s*】|【\s*关闭\s*】", " ", cleaned)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        for pat in [
            r"(?:采购需求|项目概况|建设内容|服务内容|更正内容|标的名称)[：:\s]*([^。；]{18,140}[。；]?)",
        ]:
            m = re.search(pat, cleaned)
            if m:
                s = m.group(1).strip()
                if len(s) >= 18 and "首页 >" not in s:
                    return s
        snippet = cleaned[:135].strip()
        if len(snippet) > 30 and "首页 >" not in snippet:
            return snippet + "…"
    return f"采购单位：{purchaser_name}；采购方式：{method}；预算规模：{budget_text}。点击官网原文可查阅完整需求与招标文件。"


# ==============================================================================
# 每日快照对比与官网公告变更检测引擎 (Daily Diff & Alert Engine)
# ==============================================================================
def build_changelog_and_merge(
    fresh_tenders: List[Dict[str, Any]],
    prev_data: Optional[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    now_str = now_beijing().strftime("%Y-%m-%d %H:%M")
    prev_tenders_map: Dict[str, Dict[str, Any]] = {}
    prev_title_map: Dict[str, Dict[str, Any]] = {}
    prev_changelog: List[Dict[str, Any]] = []

    if prev_data and isinstance(prev_data, dict):
        for pt in prev_data.get("tenders") or []:
            if not is_software_tender(pt.get("title", "")):
                continue
            prev_tenders_map[pt["id"]] = pt
            norm_t = re.sub(r"(?:更正公告|变更公告|延期公告|（二次）|\(二次\))", "", pt.get("title", "")).strip()
            if norm_t:
                prev_title_map[norm_t] = pt
        prev_changelog = [
            ev for ev in (prev_data.get("changelog") or [])
            if is_software_title_core(ev.get("title", ""))
        ]

    new_events: List[Dict[str, Any]] = []
    seen_event_keys = {ev.get("id") for ev in prev_changelog}
    merged_map: Dict[str, Dict[str, Any]] = {}

    for t in fresh_tenders:
        tid = t["id"]
        merged_map[tid] = t
        norm_title = re.sub(r"(?:更正公告|变更公告|延期公告|补充公告|（二次）|\(二次\))", "", t["title"]).strip()

        old = prev_tenders_map.get(tid) or prev_title_map.get(norm_title)

        # 情况 1：官网直接发布了更正/延期/终止公告
        if t.get("has_change"):
            ev_id = f"chg-official-{tid}-{t['publish_date']}"
            if ev_id not in seen_event_keys:
                diffs = []
                if old:
                    if old.get("deadline_date") != t.get("deadline_date"):
                        diffs.append({"field": "响应截止时间", "old": old.get("deadline_date", "原公告日期"), "new": t["deadline_date"]})
                    if old.get("budget_text") != t.get("budget_text"):
                        diffs.append({"field": "预算/限价", "old": old.get("budget_text", "原预算"), "new": t["budget_text"]})
                if not diffs:
                    diffs.append({
                        "field": "公告状态变更",
                        "old": "原招标/采购公告条款",
                        "new": f"{t['notice_type']}（发布于 {t['publish_date']}，请核对最新文件）",
                    })
                new_events.append({
                    "id": ev_id,
                    "tender_id": tid,
                    "title": t["title"],
                    "province": t["province"],
                    "city": t["city"],
                    "district": t["district"],
                    "is_qidong": t["is_qidong"],
                    "change_type": t.get("change_type") or "correction",
                    "change_label": t["notice_type"],
                    "detected_at": now_str,
                    "summary": f"【官网变更提醒】{t['region_label']}发布《{t['title']}》，请及时核对最新截止时间、预算或资格条款调整。",
                    "diffs": diffs,
                    "source_url": t["source_url"],
                })
                seen_event_keys.add(ev_id)

        # 情况 2：与上一日快照比对发现字段发生实质改变（截止时间延期、预算调整、资格变化）
        elif old and prev_tenders_map:
            diffs = []
            if old.get("deadline_date") and t.get("deadline_date") and old["deadline_date"] != t["deadline_date"]:
                diffs.append({"field": "响应截止时间", "old": old["deadline_date"], "new": t["deadline_date"]})
            if old.get("budget_text") and t.get("budget_text") and old["budget_text"] != t["budget_text"]:
                diffs.append({"field": "预算金额", "old": old["budget_text"], "new": t["budget_text"]})
            if old.get("notice_type") != t.get("notice_type"):
                diffs.append({"field": "公告阶段", "old": old.get("notice_type", ""), "new": t["notice_type"]})

            if diffs:
                t["has_change"] = True
                t["change_type"] = "correction"
                t["change_summary"] = f"{now_str[:10]} 检测到官网信息更新：" + "；".join(d["field"] for d in diffs)
                ev_id = f"chg-diff-{tid}-{now_str[:10]}"
                if ev_id not in seen_event_keys:
                    new_events.append({
                        "id": ev_id,
                        "tender_id": tid,
                        "title": t["title"],
                        "province": t["province"],
                        "city": t["city"],
                        "district": t["district"],
                        "is_qidong": t["is_qidong"],
                        "change_type": "correction",
                        "change_label": "字段变更检测",
                        "detected_at": now_str,
                        "summary": f"系统自动巡检发现该项目官网信息发生变更（涉及 {', '.join(d['field'] for d in diffs)}）。",
                        "diffs": diffs,
                        "source_url": t["source_url"],
                    })
                    seen_event_keys.add(ev_id)
            else:
                t["is_today_new"] = False

        # 情况 3：全新采集到的高匹配度新标讯
        elif prev_tenders_map and tid not in prev_tenders_map:
            t["is_today_new"] = True
            if t["base_match_score"] >= 82 or t["is_qidong"]:
                ev_id = f"chg-new-{tid}"
                if ev_id not in seen_event_keys:
                    new_events.append({
                        "id": ev_id,
                        "tender_id": tid,
                        "title": t["title"],
                        "province": t["province"],
                        "city": t["city"],
                        "district": t["district"],
                        "is_qidong": t["is_qidong"],
                        "change_type": "new",
                        "change_label": "今日高匹配新标" if t["is_qidong"] else "今日新增标讯",
                        "detected_at": now_str,
                        "summary": f"新增 {t['region_label']} {t['category']}项目，预算 {t['budget_text']}，初创匹配度 {t['base_match_score']} 分。",
                        "diffs": [
                            {"field": "预算与方式", "old": "新增监控", "new": f"{t['budget_text']} · {t['procurement_method']}"},
                            {"field": "资质门槛", "old": "自动诊断", "new": t["qualifications"]["barrier_label"]},
                        ],
                        "source_url": t["source_url"],
                    })
                    seen_event_keys.add(ev_id)

    # 首次初始化时：将当前抓取到的更正公告与高优近期新标放入今日提醒舱，确保用户首次打开即能看到真实的变更与新标动态
    if not prev_tenders_map and not new_events:
        for t in sorted(fresh_tenders, key=lambda x: (1 if x["has_change"] else 0, 1 if x["is_qidong"] else 0, x["publish_date"]), reverse=True):
            if t["has_change"] or t["is_qidong"] or (t["is_today_new"] and t["base_match_score"] >= 85):
                ctype = t.get("change_type") or ("new" if not t["has_change"] else "correction")
                clabel = t["notice_type"] if t["has_change"] else ("启东主场重点标" if t["is_qidong"] else "近期高匹配新标")
                diffs = (
                    [{"field": "官网动态", "old": "原采购公告条款", "new": f"已发布《{t['notice_type']}》，截止：{t['deadline_date']}"}]
                    if t["has_change"]
                    else [
                        {"field": "预算与采购方式", "old": "最新采集", "new": f"{t['budget_text']}（{t['procurement_method']}）"},
                        {"field": "初创准入诊断", "old": "资质核验", "new": t["qualifications"]["barrier_label"]},
                    ]
                )
                new_events.append({
                    "id": f"init-ev-{t['id']}",
                    "tender_id": t["id"],
                    "title": t["title"],
                    "province": t["province"],
                    "city": t["city"],
                    "district": t["district"],
                    "is_qidong": t["is_qidong"],
                    "change_type": ctype,
                    "change_label": clabel,
                    "detected_at": now_str,
                    "summary": (
                        f"官网发布变更/更正通知：{t['region_label']}《{t['title']}》，请点击核查最新条款。"
                        if t["has_change"]
                        else f"高适配项目提醒：{t['region_label']}，预算 {t['budget_text']}，{t['qualifications']['barrier_label']}。"
                    ),
                    "diffs": diffs,
                    "source_url": t["source_url"],
                })
            if len(new_events) >= 10:
                break

    # 保留上一快照中尚未过期的有效标讯（防止个别地方官网夜间维护漏数据），并实时重算剩余天数
    today_date = now_beijing().date()
    for old_id, old_t in prev_tenders_map.items():
        if old_id not in merged_map:
            if not is_software_tender(old_t.get("title", "")):
                continue
            old_copy = dict(old_t)
            dl_str = str(old_copy.get("deadline_date") or "")[:10]
            try:
                d_parts = [int(x) for x in dl_str.split("-")[:3]]
                old_copy["days_left"] = (dt.date(d_parts[0], d_parts[1], d_parts[2]) - today_date).days
            except Exception:
                pass
            if int(old_copy.get("days_left", 0)) >= -3:
                old_copy["is_today_new"] = False
                merged_map[old_id] = old_copy

    # 按【启东优先 + 匹配度总分 + 是否有效期内 + 发布日期】进行最优排序
    all_tenders = list(merged_map.values())
    all_tenders.sort(
        key=lambda x: (
            1 if x.get("days_left", 0) >= 0 else 0,
            x.get("base_match_score", 0),
            1 if x.get("is_qidong") else 0,
            x.get("publish_date", ""),
        ),
        reverse=True,
    )

    combined_changelog = (new_events + prev_changelog)[:40]
    return all_tenders, combined_changelog


def main() -> int:
    print(f"[{now_beijing().strftime('%Y-%m-%d %H:%M:%S')}] 启动江浙沪官方软件招标巡检引擎...", flush=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    prev_data = None
    if TENDERS_JSON_PATH.exists():
        try:
            prev_data = json.loads(TENDERS_JSON_PATH.read_text(encoding="utf-8"))
        except Exception as e:
            print(f"[WARN] 读取历史快照失败: {e}", file=sys.stderr)

    sources_meta = []
    collected: List[Dict[str, Any]] = []

    # 0. 启东市人民政府网（自主采购 / 采购前询价 — 启东本地中小微软件标核心入口）
    print(" -> [1/5] 正在采集 启东市人民政府网（自主采购 / 采购前询价）...", flush=True)
    qd_gov_items = fetch_qidong_gov_portals()
    collected.extend(qd_gov_items)
    sources_meta.append({
        "id": "qidong_gov",
        "name": "启东市人民政府网（自主采购 / 采购前询价）",
        "region": "启东市本级及各镇街委办局",
        "url": "http://www.qidong.gov.cn/qdsrmzf/zzcg/zzcg.html",
        "status": "online" if qd_gov_items else "degraded",
        "count": len(qd_gov_items),
    })
    print(f"    获取启东市政府网软件标讯: {len(qd_gov_items)} 条", flush=True)

    # 0.5 南通各委办局及区县（崇川/海门/通州/如东/如皋/海安）自采软件标 + 成交情报
    print(" -> [1.5/5] 正在采集 南通各委办局及区县自采软件标与中标情报...", flush=True)
    nt_bureau_items, nt_bureau_awards = fetch_nantong_bureaus_self_procurement()
    collected.extend(nt_bureau_items)
    sources_meta.append({
        "id": "nantong_bureaus",
        "name": "南通各委办局及区县自采网（含崇川/海门/通州/如东等）",
        "region": "南通市级委办局及各区县",
        "url": "http://www.nantong.gov.cn/",
        "status": "online" if nt_bureau_items else "degraded",
        "count": len(nt_bureau_items),
    })
    print(f"    获取南通各局区县自采标讯: {len(nt_bureau_items)} 条 (附带成交线索 {len(nt_bureau_awards)} 条)", flush=True)

    # 1. 南通市公共资源交易平台（含启东分中心：实时库接口 + 全文检索库）
    print(" -> [2/5] 正在采集 南通市公共资源交易平台（启东分中心及南通全域）...", flush=True)
    nt_rt_items = fetch_nantong_realtime_api()
    nt_es_items = fetch_epoint_ggzy_site(
        site_id="nantong_ggzy",
        site_name="南通市公共资源交易平台（含启东分中心）",
        base_url="http://ggzyjy.nantong.gov.cn",
        default_city="南通市",
        queries=[
            ("启东", "软件 信息系统 管理平台 小程序 网站 信息化 系统改造 云平台 数据接口"),
            ("软件开发", ""),
            ("应用开发", ""),
            ("小程序", ""),
            ("软件系统", ""),
            ("系统改造", ""),
            ("管理平台", ""),
            ("信息化", ""),
        ],
        max_detail_fetch=30,
    )
    nt_items = nt_rt_items + nt_es_items
    collected.extend(nt_items)
    sources_meta.append({
        "id": "nantong_ggzy",
        "name": "南通市公共资源交易平台（含启东分中心）",
        "region": "启东市 / 南通各区县",
        "url": "http://ggzyjy.nantong.gov.cn/",
        "status": "online" if nt_items else "degraded",
        "count": len(nt_items),
    })
    print(f"    获取南通/启东软件标讯: 实时库 {len(nt_rt_items)} 条 + 全文库 {len(nt_es_items)} 条", flush=True)

    # 2. 江苏省其他地市公共资源交易平台（南京、常州、泰州、淮安）
    print(" -> [3/5] 正在采集 江苏省各市公共资源交易平台（南京/常州/泰州/淮安等）...", flush=True)
    js_cities_cfg = [
        ("nj_ggzy", "南京市公共资源交易平台", "http://njggzy.nanjing.gov.cn", "南京市"),
        ("cz_ggzy", "常州市公共资源交易平台", "http://ggzy.changzhou.gov.cn", "常州市"),
        ("tz_ggzy", "泰州市公共资源交易平台", "http://ggzy.taizhou.gov.cn", "泰州市"),
        ("ha_ggzy", "淮安市公共资源交易平台", "http://ggzy.huaian.gov.cn", "淮安市"),
    ]
    js_other_items: List[Dict[str, Any]] = []
    for sid, sname, burl, dcity in js_cities_cfg:
        items = fetch_epoint_ggzy_site(
            site_id=sid,
            site_name=sname,
            base_url=burl,
            default_city=dcity,
            queries=[("软件", ""), ("小程序", ""), ("信息系统", "")],
            max_detail_fetch=6,
        )
        js_other_items.extend(items)
    collected.extend(js_other_items)
    sources_meta.append({
        "id": "jiangsu_cities",
        "name": "江苏省各地市公共资源交易矩阵 & 苏采云",
        "region": "江苏省13地市及县市",
        "url": "http://www.ccgp-jiangsu.gov.cn/",
        "status": "online" if (js_other_items or nt_items) else "degraded",
        "count": len(js_other_items),
    })
    print(f"    获取江苏其他地市软件标讯: {len(js_other_items)} 条", flush=True)

    # 3. 上海政府采购网（政采云官方门户 · 覆盖市本级与崇明/浦东/宝山等16区）
    print(" -> [4/5] 正在采集 上海政府采购网（市级及崇明/浦东/宝山等16区）...", flush=True)
    sh_items = fetch_zcy_portal(
        source_id="shanghai_zfcg",
        source_name="上海政府采购网（上海政采云）",
        base_url="http://www.zfcg.sh.gov.cn",
        province="上海",
        default_city="上海市",
        keywords=["软件", "小程序", "信息系统", "网站", "数字化", "管理平台"],
        max_items=28,
    )
    collected.extend(sh_items)
    sources_meta.append({
        "id": "shanghai_zfcg",
        "name": "上海政府采购网（上海政采云）",
        "region": "上海市及16区（含崇明/浦东/宝山）",
        "url": "http://www.zfcg.sh.gov.cn/",
        "status": "online" if sh_items else "degraded",
        "count": len(sh_items),
    })
    print(f"    获取上海软件标讯: {len(sh_items)} 条", flush=True)

    # 4. 浙江政府采购网（政采云官方门户 · 覆盖杭州/宁波/嘉兴/湖州/绍兴/温州/金华等全省市县）
    print(" -> [5/5] 正在采集 浙江政府采购网（全省11地市及各县市）...", flush=True)
    zj_items = fetch_zcy_portal(
        source_id="zhejiang_zfcg",
        source_name="浙江政府采购网（浙江政采云）",
        base_url="https://zfcg.czt.zj.gov.cn",
        province="浙江",
        default_city="杭州市",
        keywords=["软件开发", "小程序", "软件运维", "信息系统", "数字化", "网站"],
        max_items=30,
    )
    collected.extend(zj_items)
    sources_meta.append({
        "id": "zhejiang_zfcg",
        "name": "浙江政府采购网（浙江政采云）",
        "region": "浙江11地市及90县市区",
        "url": "https://zfcg.czt.zj.gov.cn/",
        "status": "online" if zj_items else "degraded",
        "count": len(zj_items),
    })
    print(f"    获取浙江软件标讯: {len(zj_items)} 条", flush=True)

    # 去重（按归一化标题+城市去重，保留信息最全的一条）
    dedup: Dict[str, Dict[str, Any]] = {}
    for item in collected:
        key = f"{item['city']}::{item['title']}"
        existing = dedup.get(key)
        if not existing:
            dedup[key] = item
        else:
            # 优先保留有电话和预算的数据
            old_completeness = int(bool(existing["budget_wan"])) + int(bool(existing["purchaser"]["contact_phone"]))
            new_completeness = int(bool(item["budget_wan"])) + int(bool(item["purchaser"]["contact_phone"]))
            if new_completeness > old_completeness:
                dedup[key] = item

    unique_fresh = list(dedup.values())
    if not unique_fresh and prev_data:
        print("[WARN] 本次网络未拉取到新数据，保留上一版有效快照。", file=sys.stderr)
        return 0

    all_tenders, changelog = build_changelog_and_merge(unique_fresh, prev_data)

    # 统一补齐 tender_intel / attachments / requirement_detail（确保历史保留记录及沪浙标讯字段齐备）
    for t in all_tenders:
        if not t.get("tender_intel"):
            t["tender_intel"] = build_tender_intel(
                t.get("title", ""),
                t.get("summary", ""),
                t.get("notice_type", ""),
                t.get("procurement_method", ""),
                (t.get("purchaser") or {}).get("name", ""),
                bool(t.get("is_qidong")),
                bool(t.get("is_nantong")),
            )
        if "attachments" not in t:
            t["attachments"] = []
        if "requirement_detail" not in t:
            t["requirement_detail"] = ""

    # 跨平台同项目聚合融合：汇聚启东市政府网需求附件/正文 + 南通公共资源预算/截止期
    merged_groups = merge_cross_source_projects(all_tenders)
    print(f" -> [跨源聚合] 已融合同项目多平台公告组: {merged_groups} 组", flush=True)

    print(" -> [情报库] 正在汇总 启东/南通/沪浙近期软件中标成交记录...", flush=True)
    awards = fetch_award_intelligence(nt_bureau_awards)
    print(f"    获取中标成交情报: {len(awards)} 条", flush=True)

    qidong_count = sum(1 for t in all_tenders if t.get("is_qidong"))
    nantong_count = sum(1 for t in all_tenders if t.get("is_nantong"))
    low_barrier_count = sum(1 for t in all_tenders if t.get("qualifications", {}).get("barrier_level") == "low")
    today_new_count = sum(1 for t in all_tenders if t.get("is_today_new"))
    changed_count = sum(1 for t in all_tenders if t.get("has_change"))

    output_payload = {
        "meta": {
            "updated_at": now_beijing().strftime("%Y-%m-%d %H:%M:%S"),
            "sync_mode": "多源官采巡检 + 附件解析 + 中标情报联动",
            "total_count": len(all_tenders),
            "qidong_count": qidong_count,
            "nantong_count": nantong_count,
            "low_barrier_count": low_barrier_count,
            "today_new_count": today_new_count,
            "changed_count": changed_count,
            "awards_count": len(awards),
            "sources": sources_meta,
        },
        "changelog": changelog,
        "portals": OFFICIAL_PORTALS,
        "awards": awards,
        "tenders": all_tenders,
    }

    json_text = json.dumps(output_payload, ensure_ascii=False, indent=2)
    TENDERS_JSON_PATH.write_text(json_text, encoding="utf-8")
    bundle_js = (
        "// Auto-generated by scripts/fetch_tenders.py — DO NOT EDIT MANUALLY\n"
        f"window.__TENDER_DATA__ = {json_text};\n"
    )
    TENDERS_BUNDLE_PATH.write_text(bundle_js, encoding="utf-8")

    print(
        f"[OK] 数据生成完毕！共 {len(all_tenders)} 条标讯 "
        f"(启东本地: {qidong_count}, 南通全域: {nantong_count}, 初创低门槛: {low_barrier_count}, 变更/提醒事件: {len(changelog)})",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
