/**
 * 启东 · 江浙沪软件招标雷达 (JZH Software Tender Radar)
 * Frontend Application Controller & Live Qualification Re-Scoring Engine
 * Supports offline file:// bundle (window.__TENDER_DATA__) + live GitHub Pages JSON fetch.
 */
(function () {
  'use strict';

  /* ==========================================================================
     1. CONSTANTS, GEOMETRIC SVG ICONS, CERT CATALOG & PORTALS DIRECTORY
     ========================================================================== */

  const STORAGE_KEYS = {
    PROFILE: 'jzh_radar_profile_v1',
    LEADS: 'jzh_radar_leads_v1',
    READ_CHANGES: 'jzh_radar_read_changes_v1',
    CALIBRATOR_OPEN: 'jzh_radar_calibrator_open_v1',
    WATCHWORDS: 'jzh_radar_watchwords_v1'
  };

  // Crisp monochrome geometric inline SVGs (14x14, stroke="currentColor") — zero OS color emojis
  const ICONS = {
    phone: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M3.2 2.5h2.4l1.1 2.7-1.5 1.2a8.5 8.5 0 004.4 4.4l1.2-1.5 2.7 1.1v2.4a1.4 1.4 0 01-1.5 1.4A11.8 11.8 0 011.8 4a1.4 1.4 0 011.4-1.5z" stroke-linejoin="round"/></svg>',
    building: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.2 14h11.6M3.6 14V3.4a.8.8 0 01.8-.8h7.2a.8.8 0 01.8.8V14M6 5.8h1.3M8.7 5.8H10M6 8.6h1.3M8.7 8.6H10M6.8 14v-2.6h2.4V14" stroke-linecap="round"/></svg>',
    pin: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 14s4.5-4.2 4.5-7.8A4.5 4.5 0 003.5 6.2C3.5 9.8 8 14 8 14z"/><circle cx="8" cy="6.2" r="1.6"/></svg>',
    shield: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M8 1.8l5 1.9v3.9c0 3.5-2.1 6-5 7-2.9-1-5-3.5-5-7V3.7l5-1.9z" stroke-linejoin="round"/><path d="M5.8 8.1l1.5 1.5 3-3.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    currency: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M5.7 5.2L8 8l2.3-2.8M5.8 8.2h4.4M5.8 10.2h4.4M8 8v3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bolt: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M9.1 1.8L3.8 8.9h4l-.7 5.3L12.3 7h-4l.8-5.2z" stroke-linejoin="round"/></svg>',
    clock: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    starSolid: '<svg class="svg-ic" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.4l-3.8 2 .7-4.3-3.1-3 4.3-.6L8 1.6z"/></svg>',
    star: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 1.8l1.9 3.8 4.2.6-3 3 .7 4.2L8 11.4l-3.8 2 .7-4.2-3-3 4.2-.6L8 1.8z" stroke-linejoin="round"/></svg>',
    edit: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9.5 2.5l4 4L5 15H1v-4l8.5-8.5z" stroke-linejoin="round"/></svg>',
    check: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-6.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    alert: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M8 2.2l6 11H2l6-11z" stroke-linejoin="round"/><path d="M8 6.4v3.1M8 11.4h.01" stroke-linecap="round"/></svg>',
    compass: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6"/><polygon points="6.4,6.4 11.2,4.8 9.6,9.6 4.8,11.2" stroke-linejoin="round"/></svg>',
    user: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="5.2" r="2.5"/><path d="M3 13.5c0-2.4 2.2-4 5-4s5 1.6 5 4" stroke-linecap="round"/></svg>',
    bookmark: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 2.5h8a.8.8 0 01.8.8v10.4L8 10.6l-4.8 3.1V3.3a.8.8 0 01.8-.8z" stroke-linejoin="round"/></svg>',
    target: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2.5"/></svg>',
    external: '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 3.5h6.5V10M12.2 3.8L5.5 10.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function statusDotHtml(tone) {
    return '<span class="status-dot is-' + (tone || 'slate') + '" aria-hidden="true"></span>';
  }

  const CERT_CATALOG = {
    license: {
      key: 'license',
      label: '基础营业执照',
      short: '营业执照',
      easy: true,
      guide: '启东市行政审批局或“江苏政务服务网”线上全流程1~2个工作日办妥（零实缴门槛，含软件开发/信息技术服务即可）'
    },
    ca_account: {
      key: 'ca_account',
      label: '政府采购CA / 政采云账号',
      short: '政采CA/账号',
      easy: true,
      guide: '江苏政府采购网“苏采云”/南通公共资源平台或沪浙“政采云”免费注册入库并线上申领CA（约1~3天办结）'
    },
    soft_copyright: {
      key: 'soft_copyright',
      label: '软件著作权（1~3项）',
      short: '软件著作权',
      easy: false,
      guide: '多数磋商标仅作为2~5分商务加分项而非资格门槛；平时可整理自研模块申请1~3项软著备用'
    },
    iso: {
      key: 'iso',
      label: 'ISO9001 / ISO27001 体系认证',
      short: 'ISO体系认证',
      easy: false,
      guide: '认证周期约1~2个月；初创阶段建议优先投标“无ISO强制门槛”的≤50万磋商与询价项目'
    },
    high_tech: {
      key: 'high_tech',
      label: '高新技术企业 / 专精特新',
      short: '高企/专精特新',
      easy: false,
      guide: '需企业成立满1年以上申报；当前建议聚焦专门面向中小微企业的低门槛标讯'
    },
    cmmi: {
      key: 'cmmi',
      label: 'CMMI3 及以上 / ITSS 运维资质',
      short: 'CMMI3/ITSS',
      easy: false,
      guide: '大型政务项目常见门槛，评估费用高；初创期建议直接避开强制要求该项的公开招标'
    },
    special_license: {
      key: 'special_license',
      label: '行业特许 / 基础电信业务经营许可证',
      short: '特许/电信牌照',
      easy: false,
      unobtainable: true,
      guide: '三大运营商基础电信许可、涉密/商密、安防测绘、医疗器械等行业特许牌照，普通小微软件公司无法取得，建议直接跳过'
    }
  };

  const BUDGET_MODE_LABELS = {
    startup_50: '初创黄金档 (≤50万)',
    under_5: '零星微标 (≤5万)',
    growth_200: '成长期 (50~200万)',
    all: '全部预算'
  };

  // Pure text labels for <select><option> (no OS color emojis)
  const LEAD_STATUS_META = {
    '': { label: '收藏 / 标记跟进状态', short: '未标记' },
    starred: { label: '已收藏 · 待评估', short: '已收藏' },
    bidding: { label: '拟投标 · 准备响应', short: '拟投标' },
    contacted: { label: '已致电 · 跟进采购人', short: '已联系' },
    ignored: { label: '暂忽略 · 归档隐藏', short: '已忽略' }
  };

  const LEAD_OWNER_META = {
    '': { label: '负责人：未认领', short: '未认领' },
    yff: { label: '负责人：yff', short: 'yff' },
    nzy: { label: '负责人：nzy', short: 'nzy' },
    both: { label: '双方协同跟进', short: '协同' }
  };

  const NANTONG_DISTRICTS = ['启东', '海门', '崇川', '通州', '如东', '如皋', '海安', '南通经济技术开发区', '苏锡通', '通州湾'];
  const CROSS_RIVER_1H_KEYWORDS = ['崇明', '太仓', '常熟', '昆山', '张家港', '宝山', '浦东', '嘉定', '杨浦'];
  const SUNAN_KEYWORDS = ['苏州', '无锡', '常州', '江阴', '宜兴', '溧阳', '吴江', '吴中', '相城', '虎丘'];

  const BUILTIN_PORTAL_GROUPS = [
    {
      group: '核心主场（启东市 & 南通大市必收藏）',
      items: [
        { name: '南通市公共资源交易平台（含启东分中心）', city: '启东市 / 南通全域', url: 'http://ggzyjy.nantong.gov.cn/', note: '启东及南通各区县政采、国企与镇街软件项目核心电子交易入口', priority: 'home' },
        { name: '启东市人民政府 · 法定主动公开(政府采购/招投标)', city: '启东市', url: 'https://www.qidong.gov.cn/', note: '启东各委办局、镇街、医院学校自行采购及限额以下零星微标公告源', priority: 'home' },
        { name: '江苏政府采购网 · 南通分网（苏采云）', city: '南通市 / 启东市', url: 'http://www.ccgp-jiangsu.gov.cn/', note: '启东/南通预算单位采购意向公开、竞争性磋商、询价与更正公告主站', priority: 'home' },
        { name: '海门区人民政府 · 招投标与采购信息专栏', city: '南通·海门区', url: 'http://www.haimen.gov.cn/', note: '紧邻启东（30~45分钟车程），同城驻场响应极具竞争力', priority: 'home' }
      ]
    },
    {
      group: '1小时跨江圈 & 上海市级/区级采购平台',
      items: [
        { name: '上海政府采购网（政采云电子交易平台）', city: '上海全境16区', url: 'http://www.zfcg.sh.gov.cn/', note: '上海市级及崇明、浦东、宝山等16区政务软件标讯与电子集市总入口', priority: 'high' },
        { name: '上海市公共资源交易中心', city: '上海市', url: 'https://www.shggzy.com/', note: '上海国企、事业单位、医疗教育信息化招标汇总平台', priority: 'normal' },
        { name: '上海市崇明区人民政府 · 政务公开采购专栏', city: '上海·崇明区', url: 'https://www.shcm.gov.cn/', note: '启崇毗邻跨江第一站，生态农业、文旅与基层治理小程序需求活跃', priority: 'high' },
        { name: '苏州市公共资源交易平台（含太仓/常熟/张家港/昆山）', city: '苏州及沿江县市', url: 'http://ggzy.suzhou.gov.cn/', note: '沪苏通/苏通大桥1小时可达，县市级数字化轻应用预算充足、付款规范', priority: 'high' }
      ]
    },
    {
      group: '江苏省级及 13 地市官方政府采购/公共资源平台',
      items: [
        { name: '江苏省公共资源交易平台（全省总门户）', city: '江苏省全域', url: 'http://jsggzy.jszwfw.gov.cn/', note: '一站式检索江苏13个设区市及县市区公共资源交易动态', priority: 'normal' },
        { name: '南京市公共资源交易平台 / 南京政府采购', city: '南京市', url: 'http://njggzy.nanjing.gov.cn/', note: '省属厅局、高校科研院所软件定制与数据处理项目高发地', priority: 'normal' },
        { name: '无锡市公共资源交易中心', city: '无锡/江阴/宜兴', url: 'http://zyjy.wuxi.gov.cn/', note: '无锡及江阴、宜兴政务与园区物联网/软件采购官网', priority: 'normal' },
        { name: '常州市公共资源交易平台', city: '常州市', url: 'http://ggzy.changzhou.gov.cn/', note: '常州各辖市区政府采购与国企信息化电子招投标平台', priority: 'normal' },
        { name: '扬州市 / 泰州市 / 镇江市公共资源与政采入口', city: '扬州·泰州·镇江', url: 'http://www.ccgp-jiangsu.gov.cn/', note: '通过江苏政府采购网按地区筛选扬州、泰州、镇江市本级及区县公告', priority: 'normal' },
        { name: '盐城市 / 淮安市 / 宿迁市 / 徐州市 / 连云港政采入口', city: '苏中苏北五市', url: 'http://www.ccgp-jiangsu.gov.cn/', note: '苏采云全流程远程不见面开标，无需去当地即可在线递交磋商响应文件', priority: 'normal' }
      ]
    },
    {
      group: '浙江省级及 11 地市官方政采云/公共资源平台',
      items: [
        { name: '浙江政府采购网（政采云平台 ZCY）', city: '浙江全省及区县', url: 'https://zfcg.czt.zj.gov.cn/', note: '覆盖杭州、宁波、嘉兴、湖州、绍兴等11市90区县，政采云远程电子投标体验极佳', priority: 'high' },
        { name: '浙江省公共资源交易服务平台', city: '浙江省全域', url: 'https://ggzy.zj.gov.cn/', note: '浙江全省工程、国企及综合信息化招标统一汇集门户', priority: 'normal' },
        { name: '嘉兴市 / 湖州市公共资源交易中心', city: '嘉兴·湖州(浙北)', url: 'https://zfcg.czt.zj.gov.cn/', note: '长三角一体化示范区与浙北县市（嘉善/平湖/海宁/桐乡/德清/安吉）数字化采购密集', priority: 'normal' },
        { name: '杭州市公共资源交易网', city: '杭州市', url: 'https://ggzy.hzctc.hangzhou.gov.cn/', note: '杭州数字政务、街道智治、文博旅游轻应用标讯中心', priority: 'normal' },
        { name: '宁波市公共资源交易电子服务系统', city: '宁波市', url: 'https://bidding.ningbo.gov.cn/', note: '宁波市级及慈溪、余姚、鄞州等经济强区县信息化招标门户', priority: 'normal' },
        { name: '绍兴 / 舟山 / 温州 / 金华 / 台州 / 衢州 / 丽水政采导航', city: '浙江其余地市', url: 'https://zfcg.czt.zj.gov.cn/', note: '统一接入浙江政采云体系，支持跨省中小微软件供应商免费在线投标', priority: 'normal' }
      ]
    }
  ];

  /* ==========================================================================
     2. APPLICATION STATE
     ========================================================================== */

  const state = {
    currentUser: null,
    rawData: null,
    meta: {},
    tenders: [],
    awards: [],
    changelog: [],
    portals: [],
    activeView: 'tenders',
    toolsTab: 'awards',
    awardsKeyword: '',
    awardsRegion: 'all',
    watchwords: [],
    selectedTenderId: null,
    expandedCardQuals: new Set(),

    profile: {
      certs: {
        license: true,
        ca_account: false,
        soft_copyright: false,
        iso: false,
        high_tech: false,
        cmmi: false
      },
      budgetMode: 'startup_50'
    },

    filters: {
      geo: 'recommended',
      keyword: '',
      city: 'all',
      category: 'all',
      barrier: 'all',
      sort: 'score_desc',
      onlyBiddable: true, // Default ON: excludes closed/awarded/terminated/single-source/hardware false positives
      devOnly: false,
      onlyWatchword: false,
      hideIgnored: true
    },

    changeFilter: 'all',
    savedFilter: 'active',
    savedOwnerFilter: 'all',
    portalKeyword: '',

    cloudMode: false,
    cloudSyncing: false,
    prefsSyncTimer: null,

    leads: {},
    readChanges: new Set()
  };

  /* ==========================================================================
     3. SANITIZERS, TEXT CLEANERS & UTILITY HELPERS
     ========================================================================== */

  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Strips all multicolor OS emoji codepoints and variation selectors from incoming JSON strings
   * so no cartoon OS emojis ever appear in the rendered DOM.
   */
  function stripEmojis(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{2300}-\u{23FF}\u{FE0E}\u{FE0F}\u{200D}]+/gu, '')
      .replace(/^\s*[·•\-—:：]+\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /**
   * Cleans scraped breadcrumb navigation trails, metadata brackets, and OCR/HTML split words from tender summaries.
   */
  function cleanSummaryText(raw) {
    if (!raw) return '';
    let s = stripEmojis(raw);

    // Strip leading website breadcrumb chains (e.g., "南通市公共资源交易网 首页 > 交易信息 > 政府采购 > 中标公告 ...")
    s = s.replace(/^[\s\S]{0,140}?(?:首页|当前位置|您所在的位置)\s*(?:[:：]|>|＞|&gt;|--+|->|→|»|\/)\s*(?:[^\s>＞\n]{1,24}\s*(?:>|＞|&gt;|--+|->|→|»|\/)\s*)*[^\s>＞\n]{1,28}\s*/u, '');
    s = s.replace(/^[^>＞]{0,60}?--\s*>\s*/u, '');

    // Strip metadata brackets and view counters
    s = s.replace(/【\s*(?:信息来源|来源|信息时间|发布时间|发布日期|阅读次数|浏览次数|点击数|字号|字体)[^】]*】/gu, ' ');
    s = s.replace(/(?:信息来源|文章来源|发布时间|信息时间)[:：]?\s*\d{0,4}[-/年]?\d{0,2}[-/月]?\d{0,2}日?\s*/gu, ' ');
    s = s.replace(/(?:阅读|浏览|点击)次[数]?[:：]?\s*\d*[^\s。；]*/gu, ' ');

    // Fix awkward scraped placeholder phrases & split Chinese words
    s = s.replace(/应在\s*详见采购文件\s*获取/gu, '通过采购文件指定线上渠道获取');
    s = s.replace(/获取\s+获取（下载）/gu, '获取（下载）');
    s = s.replace(/202\s+(\d)\s*年/gu, '202$1年');
    s = s.replace(/(\d)\s+月\s*(\d+)\s*日/gu, '$1月$2日');
    s = s.replace(/投标文\s+件/gu, '投标文件');
    s = s.replace(/响应文\s+件/gu, '响应文件');
    s = s.replace(/采购文\s+件/gu, '采购文件');
    s = s.replace(/^的(?=规范合理)/u, '为确保采购需求');

    s = s.replace(/\s{2,}/g, ' ').trim();
    return s;
  }

  function formatCompactTimestamp(ts) {
    if (!ts) return '本地内置数据';
    // Trim trailing :SS seconds (e.g. "2026-12-10 21:35:58" -> "2026-12-10 21:35") so mobile 375px never truncates HH:MM
    return String(ts).trim().replace(/^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}):\d{2}$/, '$1');
  }

  function isPlaceholderOrgName(name) {
    if (!name) return true;
    return /详见官网|详见公告|详见正文|暂未公开|未知|^--$/.test(String(name).trim());
  }

  function sanitizeContactPerson(person) {
    if (!person) return '';
    const p = stripEmojis(person);
    if (/^(确认接收|点击查看|查看详情|详见公告|详见官网|详见正文|无|暂无|--)$/.test(p)) {
      return '';
    }
    return p;
  }

  function safeJsonParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function scopedStorageKey(baseKey) {
    if (window.JZHAuth && state.currentUser) {
      return window.JZHAuth.scopedKey(baseKey, state.currentUser);
    }
    return baseKey;
  }

  function migrateLegacyKeysForYff() {
    if (state.currentUser !== 'yff') return;
    [STORAGE_KEYS.PROFILE, STORAGE_KEYS.LEADS, STORAGE_KEYS.READ_CHANGES, STORAGE_KEYS.CALIBRATOR_OPEN].forEach(function (baseKey) {
      const scoped = scopedStorageKey(baseKey);
      try {
        if (localStorage.getItem(scoped) === null) {
          const legacyVal = localStorage.getItem(baseKey);
          if (legacyVal !== null) {
            localStorage.setItem(scoped, legacyVal);
          }
        }
      } catch (_) {}
    });
  }

  function syncCalibratorDrawerState() {
    const btnToggleCal = document.getElementById('btn-toggle-calibrator');
    const calDrawer = document.getElementById('calibrator-drawer');
    const calLabel = document.getElementById('calibrator-toggle-label');
    if (!btnToggleCal || !calDrawer) return;
    let isOpen = false;
    try {
      isOpen = localStorage.getItem(scopedStorageKey(STORAGE_KEYS.CALIBRATOR_OPEN)) === '1';
    } catch (_) {}
    calDrawer.hidden = !isOpen;
    btnToggleCal.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (calLabel) calLabel.textContent = isOpen ? '收起校准面板' : '校准资质与预算';
  }

  function loadPersistedState() {
    state.profile = {
      certs: {
        license: true,
        ca_account: false,
        soft_copyright: false,
        iso: false,
        high_tech: false,
        cmmi: false
      },
      budgetMode: 'startup_50'
    };
    state.leads = {};
    state.readChanges = new Set();
    state.expandedCardQuals = new Set();
    state.selectedTenderId = null;

    migrateLegacyKeysForYff();

    const savedProfile = safeJsonParse(localStorage.getItem(scopedStorageKey(STORAGE_KEYS.PROFILE)), null);
    if (savedProfile && savedProfile.certs) {
      state.profile.certs = Object.assign({}, state.profile.certs, savedProfile.certs);
      if (BUDGET_MODE_LABELS[savedProfile.budgetMode]) {
        state.profile.budgetMode = savedProfile.budgetMode;
      }
    }

    const savedLeads = safeJsonParse(localStorage.getItem(scopedStorageKey(STORAGE_KEYS.LEADS)), {});
    if (savedLeads && typeof savedLeads === 'object') {
      state.leads = savedLeads;
    }

    const savedReads = safeJsonParse(localStorage.getItem(scopedStorageKey(STORAGE_KEYS.READ_CHANGES)), []);
    if (Array.isArray(savedReads)) {
      state.readChanges = new Set(savedReads);
    }

    const savedWatch = safeJsonParse(localStorage.getItem(scopedStorageKey(STORAGE_KEYS.WATCHWORDS)), []);
    state.watchwords = Array.isArray(savedWatch) ? savedWatch.map(function (w) { return String(w || '').trim(); }).filter(Boolean) : [];

    syncCalibratorDrawerState();
  }

  function saveWatchwords() {
    try {
      localStorage.setItem(scopedStorageKey(STORAGE_KEYS.WATCHWORDS), JSON.stringify(state.watchwords));
    } catch (_) {}
    schedulePrefsSync();
  }

  function saveProfile() {
    try {
      localStorage.setItem(scopedStorageKey(STORAGE_KEYS.PROFILE), JSON.stringify(state.profile));
    } catch (_) {}
    schedulePrefsSync();
  }

  function saveLeads() {
    try {
      localStorage.setItem(scopedStorageKey(STORAGE_KEYS.LEADS), JSON.stringify(state.leads));
    } catch (_) {}
  }

  function saveReadChanges() {
    try {
      localStorage.setItem(scopedStorageKey(STORAGE_KEYS.READ_CHANGES), JSON.stringify(Array.from(state.readChanges)));
    } catch (_) {}
    schedulePrefsSync();
  }

  function formatShortIso(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return mm + '-' + dd + ' ' + hh + ':' + mi;
    } catch (_) {
      return '';
    }
  }

  function buildOwnerOptionsHtml(owner) {
    const val = owner || '';
    return ['', 'yff', 'nzy', 'both'].map(function (k) {
      const sel = val === k ? ' selected' : '';
      return '<option value="' + k + '"' + sel + '>' + escapeHtml(LEAD_OWNER_META[k].label) + '</option>';
    }).join('');
  }

  function buildOwnerChipHtml(lead) {
    if (!lead || !lead.owner) return '';
    const meta = LEAD_OWNER_META[lead.owner];
    if (!meta) return '';
    return '<span class="lead-owner-chip is-' + escapeHtml(lead.owner) + '">负责: ' + escapeHtml(meta.short) + '</span>';
  }

  function updateCloudPill(status, labelText) {
    const pill = document.getElementById('cloud-sync-pill');
    const lbl = document.getElementById('cloud-sync-label');
    if (!pill || !lbl) return;
    pill.classList.remove('is-offline', 'is-syncing');
    if (status === 'syncing') {
      pill.classList.add('is-syncing');
      lbl.textContent = labelText || '同步中';
    } else if (status === 'online') {
      lbl.textContent = labelText || '云端协作';
    } else {
      pill.classList.add('is-offline');
      lbl.textContent = labelText || '离线模式';
    }
  }

  function schedulePrefsSync() {
    if (!window.JZHAuth || !window.JZHAuth.isCloudMode() || !state.currentUser) return;
    if (state.prefsSyncTimer) clearTimeout(state.prefsSyncTimer);
    state.prefsSyncTimer = setTimeout(function () {
      window.JZHAuth.apiFetch('/api/collab/prefs', {
        method: 'PUT',
        body: {
          profile: state.profile,
          watchwords: state.watchwords,
          readChanges: Array.from(state.readChanges)
        }
      }).then(function (res) {
        if (res.ok) {
          state.cloudMode = true;
          updateCloudPill('online', '云端协作');
        } else if (res.networkError) {
          state.cloudMode = false;
          updateCloudPill('offline', '离线暂存');
        }
      });
    }, 600);
  }

  function pushLeadToCloud(tenderId, leadObj) {
    if (!window.JZHAuth || !window.JZHAuth.isCloudMode() || !state.currentUser) return;
    const payload = leadObj
      ? { status: leadObj.status || '', owner: leadObj.owner || '', note: leadObj.note || '' }
      : { status: '', owner: '', note: '' };
    updateCloudPill('syncing', '同步中');
    window.JZHAuth.apiFetch('/api/collab/leads/' + encodeURIComponent(tenderId), {
      method: 'PUT',
      body: payload
    }).then(function (res) {
      if (res.ok) {
        state.cloudMode = true;
        updateCloudPill('online', '云端协作');
        if (res.data && res.data.lead) {
          state.leads[tenderId] = res.data.lead;
          saveLeads();
          renderSavedView();
        }
      } else if (res.networkError) {
        state.cloudMode = false;
        updateCloudPill('offline', '离线暂存');
        showToast('网络波动，已暂存本地（恢复联网后自动同步）', 'amber');
      } else if (res.status === 401) {
        lockToAuthGate('登录凭证已过期，请重新登录');
      }
    });
  }

  async function syncCloudCollabState(showFeedback) {
    if (!window.JZHAuth || !window.JZHAuth.isCloudMode() || !state.currentUser) {
      state.cloudMode = false;
      updateCloudPill('offline', '离线模式');
      return;
    }
    if (state.cloudSyncing) return;
    state.cloudSyncing = true;
    updateCloudPill('syncing', '同步中');

    try {
      const res = await window.JZHAuth.apiFetch('/api/collab/state', { method: 'GET' });
      if (res.status === 401) {
        state.cloudSyncing = false;
        lockToAuthGate('登录凭证已过期，请重新登录');
        return;
      }
      if (!res.ok || !res.data) {
        state.cloudMode = false;
        updateCloudPill('offline', '离线模式');
        if (showFeedback) showToast('暂无法连接云端协作服务，当前使用本地缓存', 'amber');
        return;
      }

      state.cloudMode = true;
      updateCloudPill('online', '云端协作');

      const remoteLeads = (res.data.leads && typeof res.data.leads === 'object') ? res.data.leads : {};
      const localOnlyIds = [];
      Object.keys(state.leads).forEach(function (tid) {
        const l = state.leads[tid];
        if (!remoteLeads[tid] && l && (l.status || l.note || l.owner)) {
          localOnlyIds.push(tid);
        }
      });

      state.leads = Object.assign({}, state.leads, remoteLeads);
      // 保留本地独有的旧跟进记录并静默补推至云端，确保历史数据不丢
      localOnlyIds.forEach(function (tid) {
        const l = state.leads[tid];
        window.JZHAuth.apiFetch('/api/collab/leads/' + encodeURIComponent(tid), {
          method: 'PUT',
          body: { status: l.status || '', owner: l.owner || '', note: l.note || '' }
        }).catch(function () {});
      });
      try {
        localStorage.setItem(scopedStorageKey(STORAGE_KEYS.LEADS), JSON.stringify(state.leads));
      } catch (_) {}

      const remotePrefs = res.data.prefs;
      if (remotePrefs) {
        if (remotePrefs.profile && remotePrefs.profile.certs) {
          state.profile.certs = Object.assign({}, state.profile.certs, remotePrefs.profile.certs);
          if (BUDGET_MODE_LABELS[remotePrefs.profile.budgetMode]) {
            state.profile.budgetMode = remotePrefs.profile.budgetMode;
          }
          try {
            localStorage.setItem(scopedStorageKey(STORAGE_KEYS.PROFILE), JSON.stringify(state.profile));
          } catch (_) {}
        }
        if (Array.isArray(remotePrefs.watchwords)) {
          state.watchwords = remotePrefs.watchwords.map(function (w) { return String(w || '').trim(); }).filter(Boolean);
          try {
            localStorage.setItem(scopedStorageKey(STORAGE_KEYS.WATCHWORDS), JSON.stringify(state.watchwords));
          } catch (_) {}
        }
        if (Array.isArray(remotePrefs.readChanges)) {
          state.readChanges = new Set(remotePrefs.readChanges);
          try {
            localStorage.setItem(scopedStorageKey(STORAGE_KEYS.READ_CHANGES), JSON.stringify(remotePrefs.readChanges));
          } catch (_) {}
        }
      } else {
        schedulePrefsSync();
      }

      if (state.tenders.length) {
        recomputeAllScores();
        renderAll();
      } else {
        renderMastheadAndBadges();
      }
      if (showFeedback) {
        showToast('已同步云端最新团队跟进与批注（共 ' + Object.keys(remoteLeads).length + ' 条）');
      }
    } finally {
      state.cloudSyncing = false;
    }
  }

  function extractDialablePhone(phoneStr) {
    if (!phoneStr) return '';
    const text = String(phoneStr).trim();
    const match = text.match(/(?:\+?86[-\s]?)?(?:0\d{2,3}[-\s)]?\d{7,8}|1[3-9]\d{9}|\d{7,12})/);
    if (!match) return '';
    return match[0].replace(/[\s()]/g, '');
  }

  function showToast(message, variant) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const item = document.createElement('div');
    item.className = 'toast-item' + (variant === 'amber' ? ' is-amber' : '');
    item.textContent = stripEmojis(message);
    stack.appendChild(item);
    setTimeout(function () {
      item.style.opacity = '0';
      item.style.transition = 'opacity 0.25s ease';
      setTimeout(function () {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 260);
    }, 2800);
  }

  function copyToClipboard(text, label) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('已复制' + (label || '号码') + '：' + text);
      }).catch(function () {
        fallbackCopy(text, label);
      });
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('已复制' + (label || '号码') + '：' + text);
    } catch (_) {
      showToast('请手动长按复制：' + text, 'amber');
    }
    document.body.removeChild(ta);
  }

  /* ==========================================================================
     4. DATA NORMALIZATION, LIFECYCLE CLASSIFIER & DYNAMIC RE-SCORING ENGINE
     ========================================================================== */

  function inferGeoMetadata(raw) {
    const province = String(raw.province || '').replace(/省|市$/g, '').trim() || '江苏';
    const city = String(raw.city || '').trim();
    const district = String(raw.district || '').trim();
    const combined = [province, city, district, raw.region_label || '', raw.title || ''].join(' ');

    const isQidong = Boolean(raw.is_qidong) || /启东/.test(district) || /启东/.test(city) || /启东/.test(raw.region_label || '');
    const isNantong = isQidong || Boolean(raw.is_nantong) || /南通/.test(city) || NANTONG_DISTRICTS.some(function (d) {
      return district.indexOf(d) !== -1 || city.indexOf(d) !== -1;
    });

    let geoRing = raw.geo_ring || '';
    if (isQidong) {
      geoRing = 'qidong';
    } else if (isNantong) {
      geoRing = 'nantong';
    } else if (
      geoRing === 'cross_river_1h' ||
      CROSS_RIVER_1H_KEYWORDS.some(function (k) { return combined.indexOf(k) !== -1; })
    ) {
      geoRing = 'cross_river_1h';
    } else if (
      geoRing === 'shanghai_sunan' ||
      province === '上海' ||
      SUNAN_KEYWORDS.some(function (k) { return combined.indexOf(k) !== -1; })
    ) {
      geoRing = 'shanghai_sunan';
    } else if (province === '江苏') {
      geoRing = 'jiangsu_other';
    } else if (province === '浙江') {
      geoRing = 'zhejiang';
    }

    let distanceKm = typeof raw.distance_km === 'number' ? raw.distance_km : null;
    if (distanceKm === null) {
      if (isQidong) distanceKm = 0;
      else if (isNantong) distanceKm = 68;
      else if (geoRing === 'cross_river_1h') distanceKm = 75;
      else if (geoRing === 'shanghai_sunan') distanceKm = 135;
      else distanceKm = 260;
    }

    let regionLabel = stripEmojis(raw.region_label || [province, city, district].filter(Boolean).join(' · '));
    // Clean duplicate municipality/province tokens like "上海 · 上海 · 崇明区" or "浙江 · 杭州 · 浙江"
    regionLabel = regionLabel
      .replace(/^上海\s*·\s*上海市?\s*·\s*/, '上海 · ')
      .replace(/^(江苏|浙江)\s*·\s*([^·]+?)\s*·\s*\1$/, '$1 · $2');

    return {
      province: province,
      city: city || (province === '上海' ? '上海市' : ''),
      district: (district && district !== province) ? district : '',
      region_label: regionLabel,
      is_qidong: isQidong,
      is_nantong: isNantong,
      geo_ring: geoRing,
      distance_km: distanceKm
    };
  }

  /**
   * Classifies whether a scraped notice is genuinely open & biddable software procurement
   * vs already awarded (中标/成交), terminated (废标/流标/终止), single-source (单一来源),
   * expired deadline, or non-software medical hardware equipment (X射线/DR机).
   */
  function classifyNoticeLifecycle(title, noticeType, procurementMethod, summary, daysLeft) {
    const headerText = [title, noticeType, procurementMethod].join(' ');
    const fullText = headerText + ' ' + summary;

    if (/废标|流标|终止/.test(headerText)) {
      return {
        lifecycle: 'terminated',
        is_biddable: false,
        status_label: '已废标/终止 · 不可投',
        countdown_label: '已废标/终止'
      };
    }
    if (/中标|成交|结果公告|合同公告/.test(headerText)) {
      return {
        lifecycle: 'awarded',
        is_biddable: false,
        status_label: '已开标结果 · 不可投',
        countdown_label: '已开标结果'
      };
    }
    if (/单一来源/.test(headerText)) {
      return {
        lifecycle: 'single_source',
        is_biddable: false,
        status_label: '单一来源公示 · 非竞争标',
        countdown_label: '单一来源公示'
      };
    }
    if (/X射线|摄影x射线|摄影系统DR|\bDR机?\b|CT设备|彩超|核磁共振|药械采购|双能X线|骨密度仪|血管造影|\bDSA\b|生物质气化|炭化系统|烟气在线监测|\bCEMS\b/i.test(fullText)) {
      return {
        lifecycle: 'hardware',
        is_biddable: false,
        status_label: '医疗器械/硬件 · 非纯软件',
        countdown_label: '硬件设备类'
      };
    }
    if (!/软件部分/.test(headerText) && /消防设施|消防维保|消控室|灭火系统|大屏维保|电子大屏|LED屏|无线系统|通信专用|前期物业|智能化工程|智能化系统工程|智能化项目|智能化采购与安装|办公区域智能化|改造工程智能化|建筑智能化|楼宇智能化|弱电工程|弱电智能化|智能制造产业园|厂房部分|高低压配电|配电设备|码头工程|岸电|新型城镇化|视频监控|平安乡村|配套监控|监控系统|监控扩容|访客安防|安消一体化|硬件运维|硬件平台|发布终端|终端及网络|终端运维|会议系统硬件|办公设备|成套设备|服务器及超融合|超融合|硬件采购|及设备采购|硬件部分|设备维护|核心设备更新|网络及信息化维护|基础支撑配套|机房建设|机房运维|电子政务机房|外网线路|线路租赁|内容编辑|校准装置|档案整理|档案资料整理|数字化加工|资料数字化|古籍数字化|档案扫描|纸质档案|第三方测评|软件测评|等保测评|密评|护网行动|财务审计|审计服务|诊断服务|第三方质检|网络安全服务|安全保障服务|环评|生态环境影响|影响报告表|拟批准公示/i.test(headerText)) {
      return {
        lifecycle: 'non_software',
        is_biddable: false,
        status_label: '非纯软件业务 · 已自动过滤',
        countdown_label: '非软件类'
      };
    }
    if (daysLeft !== null && daysLeft < 0) {
      return {
        lifecycle: 'expired',
        is_biddable: false,
        status_label: '已过投标截止期',
        countdown_label: '已截止'
      };
    }

    return {
      lifecycle: 'active',
      is_biddable: true,
      status_label: '',
      countdown_label: ''
    };
  }

  function normalizeTender(raw, idx) {
    const geo = inferGeoMetadata(raw);
    const quals = raw.qualifications || {};
    const cleanTitle = stripEmojis(raw.title || '未命名软件采购公告');
    const cleanNoticeType = stripEmojis(raw.notice_type || '采购公告');
    const cleanMethod = stripEmojis(raw.procurement_method || raw.notice_type || '政府采购');
    const cleanSummary = cleanSummaryText(raw.summary || '');

    let budgetWan = null;
    if (typeof raw.budget_wan === 'number' && !isNaN(raw.budget_wan)) {
      budgetWan = raw.budget_wan;
    } else if (typeof raw.budget_wan === 'string' && raw.budget_wan.trim() !== '') {
      const parsed = parseFloat(raw.budget_wan);
      if (!isNaN(parsed)) budgetWan = parsed;
    }

    let budgetText = stripEmojis(raw.budget_text || '');
    if (!budgetText || /详见/.test(budgetText)) {
      budgetText = budgetWan && budgetWan > 0 ? ('¥' + budgetWan.toFixed(2) + ' 万') : '预算见正文';
    } else if (/^\d/.test(budgetText) && budgetText.indexOf('¥') === -1) {
      budgetText = '¥' + budgetText;
    }

    let daysLeft = typeof raw.days_left === 'number' && !isNaN(raw.days_left) ? raw.days_left : null;
    if (daysLeft === null && raw.deadline_date) {
      const dl = Date.parse(String(raw.deadline_date).replace(/-/g, '/'));
      if (!isNaN(dl)) {
        daysLeft = Math.ceil((dl - Date.now()) / 86400000);
      }
    }

    const life = classifyNoticeLifecycle(cleanTitle, cleanNoticeType, cleanMethod, cleanSummary, daysLeft);

    const reqKeys = Array.isArray(quals.required_cert_keys)
      ? quals.required_cert_keys.slice()
      : (quals.allow_natural_person ? [] : ['license', 'ca_account']);
    const bonusKeys = Array.isArray(quals.bonus_cert_keys) ? quals.bonus_cert_keys.slice() : [];

    const rawPurchaser = raw.purchaser || {};
    const rawPurchaserName = stripEmojis(rawPurchaser.name || '');
    const purchaserPlaceholder = isPlaceholderOrgName(rawPurchaserName);

    const rawAgency = raw.agency || {};

    return {
      id: String(raw.id || ('TENDER-' + (idx + 1))),
      title: cleanTitle,
      province: geo.province,
      city: geo.city,
      district: geo.district,
      region_label: geo.region_label,
      is_qidong: geo.is_qidong,
      is_nantong: geo.is_nantong,
      geo_ring: geo.geo_ring,
      distance_km: geo.distance_km,
      notice_type: cleanNoticeType,
      procurement_method: cleanMethod,
      category: stripEmojis(raw.category || '软件定制开发'),
      tags: Array.isArray(raw.tags) ? raw.tags.map(stripEmojis).filter(Boolean) : [],
      budget_wan: budgetWan,
      budget_text: budgetText,
      publish_date: stripEmojis(raw.publish_date || ''),
      deadline_date: stripEmojis(raw.deadline_date || ''),
      days_left: life.is_biddable ? daysLeft : (daysLeft !== null && daysLeft < 0 ? daysLeft : null),
      lifecycle: life.lifecycle,
      is_biddable: life.is_biddable,
      non_biddable_label: life.status_label,
      non_biddable_countdown: life.countdown_label,
      is_today_new: Boolean(raw.is_today_new),
      has_change: Boolean(raw.has_change),
      change_type: raw.change_type || '',
      change_summary: stripEmojis(raw.change_summary || ''),
      purchaser: {
        name: purchaserPlaceholder ? '' : rawPurchaserName,
        is_placeholder: purchaserPlaceholder,
        contact_person: sanitizeContactPerson(rawPurchaser.contact_person),
        contact_phone: stripEmojis(rawPurchaser.contact_phone || ''),
        address: stripEmojis(rawPurchaser.address || '')
      },
      agency: {
        name: isPlaceholderOrgName(rawAgency.name) ? '' : stripEmojis(rawAgency.name || ''),
        contact_person: sanitizeContactPerson(rawAgency.contact_person),
        contact_phone: stripEmojis(rawAgency.contact_phone || '')
      },
      qualifications: {
        barrier_level: quals.barrier_level || 'low',
        barrier_label: stripEmojis(quals.barrier_label || (quals.barrier_level === 'blocked' ? '特许壁垒 · 小微不可投' : (quals.barrier_level === 'high' ? '有专项资质要求' : '低门槛 · 初创可投'))),
        blocking_reasons: Array.isArray(quals.blocking_reasons) ? quals.blocking_reasons.map(stripEmojis).filter(Boolean) : [],
        sme_exclusive: Boolean(quals.sme_exclusive),
        allow_natural_person: Boolean(quals.allow_natural_person),
        required_cert_keys: reqKeys,
        bonus_cert_keys: bonusKeys,
        mandatory_list: Array.isArray(quals.mandatory_list) && quals.mandatory_list.length
          ? quals.mandatory_list.map(stripEmojis).filter(Boolean)
          : ['具备独立承担民事责任的能力（营业执照含相关软件或信息技术服务范围）', '符合《政府采购法》第二十二条规定（支持信用承诺制）'],
        bonus_list: Array.isArray(quals.bonus_list) && quals.bonus_list.length
          ? quals.bonus_list.map(stripEmojis).filter(Boolean)
          : ['提供针对采购需求的技术架构与原型方案、本地化售后响应承诺（常规综合评分项，无软著/ISO亦可参与）'],
        startup_advice: stripEmojis(quals.startup_advice || '建议下载官网招标文件核对具体评分细则，重点准备针对性技术演示方案。')
      },
      base_match_score: typeof raw.base_match_score === 'number' ? raw.base_match_score : 80,
      match_reasons: Array.isArray(raw.match_reasons) ? raw.match_reasons.map(stripEmojis).filter(Boolean) : [],
      attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
      requirement_detail: stripEmojis(raw.requirement_detail || ''),
      requirement_source: stripEmojis(raw.requirement_source || ''),
      related_notices: Array.isArray(raw.related_notices) ? raw.related_notices : [],
      multi_source_count: Number(raw.multi_source_count) || 1,
      tender_intel: raw.tender_intel && typeof raw.tender_intel === 'object' ? raw.tender_intel : null,
      summary: cleanSummary,
      source_name: stripEmojis(raw.source_name || '官方招投标平台'),
      source_url: raw.source_url || '#',
      is_live_fetched: Boolean(raw.is_live_fetched)
    };
  }

  function normalizeChangelogItem(c, idx) {
    return {
      id: String(c.id || ('chg-' + (idx + 1))),
      tender_id: String(c.tender_id || ''),
      title: stripEmojis(c.title || '官网更正公告'),
      province: stripEmojis(c.province || ''),
      city: stripEmojis(c.city || ''),
      district: stripEmojis(c.district || ''),
      is_qidong: Boolean(c.is_qidong) || /启东/.test((c.district || '') + (c.title || '')),
      change_type: c.change_type || 'correction',
      change_label: stripEmojis(c.change_label || '更正/延期公告'),
      detected_at: stripEmojis(c.detected_at || ''),
      summary: cleanSummaryText(c.summary || ''),
      diffs: Array.isArray(c.diffs) ? c.diffs.map(function (d) {
        return {
          field: stripEmojis(d.field || '变更条款'),
          old: stripEmojis(d.old || '--'),
          new: stripEmojis(d.new || '--')
        };
      }) : [],
      source_url: c.source_url || '#'
    };
  }

  function getCertInfo(key) {
    if (CERT_CATALOG[key]) return CERT_CATALOG[key];
    return {
      key: key,
      label: key,
      short: key,
      easy: false,
      guide: '请参照官网招标文件具体资格条款核实该项证明材料'
    };
  }

  /**
   * Core Dynamic Suitability Re-Scoring Engine (0 - 100)
   */
  function scoreTenderForProfile(t, profile) {
    const userCerts = profile.certs;
    const budgetMode = profile.budgetMode;
    const q = t.qualifications;

    // 1. Geo Score (0 - 35)
    let geoScore = 17;
    if (t.is_qidong) {
      geoScore = 35;
    } else if (t.is_nantong) {
      geoScore = t.distance_km <= 55 ? 31 : 30;
    } else if (t.geo_ring === 'cross_river_1h') {
      geoScore = 28;
    } else if (t.geo_ring === 'shanghai_sunan') {
      geoScore = 23;
    } else if (t.province === '江苏') {
      geoScore = 19;
    } else if (t.province === '浙江') {
      geoScore = /嘉兴|湖州|杭州|宁波|绍兴|舟山/.test(t.city) ? 18 : 16;
    }

    // 2. Qualification Readiness Score (0 - 35)
    const ownedReq = [];
    const missingEasy = [];
    const missingHard = [];

    q.required_cert_keys.forEach(function (key) {
      if (key === 'license' && q.allow_natural_person && !userCerts.license) {
        return;
      }
      if (userCerts[key]) {
        ownedReq.push(key);
      } else {
        const info = getCertInfo(key);
        if (info.easy) missingEasy.push(key);
        else missingHard.push(key);
      }
    });

    if (q.barrier_level === 'high' && missingHard.length === 0 && !userCerts.iso && !userCerts.cmmi && !userCerts.high_tech) {
      missingHard.push('iso');
    }

    const ownedBonus = [];
    const missingBonus = [];
    q.bonus_cert_keys.forEach(function (key) {
      if (userCerts[key]) ownedBonus.push(key);
      else missingBonus.push(key);
    });

    const isBlocked = q.barrier_level === 'blocked' ||
      (Array.isArray(q.blocking_reasons) && q.blocking_reasons.length > 0) ||
      q.required_cert_keys.indexOf('special_license') !== -1;

    let qualScore = 30;
    let readinessStatus = 'direct_ready';
    let readinessTone = 'emerald';
    let readinessText = '现有资质可直接投';

    if (!t.is_biddable) {
      readinessStatus = 'non_biddable';
      readinessTone = 'slate';
      readinessText = t.non_biddable_label || '不可投标公告';
      qualScore = 10;
    } else if (isBlocked) {
      readinessStatus = 'blocked';
      readinessTone = 'vermilion';
      readinessText = '特许壁垒 · 小微不可投';
      qualScore = 0;
    } else if (missingHard.length === 0 && missingEasy.length === 0) {
      const bonusPts = Math.min(5, ownedBonus.length * 3 + (q.sme_exclusive ? 2 : 1));
      qualScore = Math.min(35, 30 + bonusPts);
      readinessStatus = 'direct_ready';
      readinessTone = 'emerald';
      readinessText = (!userCerts.license && q.allow_natural_person)
        ? '允许自然人/个人直投'
        : '现有资质可直接投';
    } else if (missingHard.length === 0 && missingEasy.length > 0) {
      readinessStatus = 'quick_fix';
      readinessTone = 'amber';
      if (missingEasy.indexOf('license') !== -1) {
        qualScore = 22;
        readinessText = '需办执照+政采CA (2~3天可办)';
      } else {
        qualScore = 26 + Math.min(3, ownedBonus.length * 2);
        readinessText = '补办政采CA/入库即可投 (1~2天)';
      }
    } else {
      readinessStatus = 'hard_barrier';
      readinessTone = 'vermilion';
      const penalty = missingHard.length >= 2 ? 24 : 18;
      qualScore = Math.max(4, 30 - penalty);
      const hardNames = missingHard.map(function (k) { return getCertInfo(k).short; }).join('/');
      readinessText = '暂缺专项门槛：' + hardNames;
    }

    // 3. Budget Fit Score (0 - 20): 明确命中目标区间 20分，预算未知 11分，严重超纲(>150万) 2分
    const b = t.budget_wan;
    let budgetScore = 11;
    let isBudgetOversized = false;
    if (b !== null && b > 0) {
      if (budgetMode === 'startup_50') {
        if (b <= 50) budgetScore = 20;
        else if (b <= 80) budgetScore = 11;
        else if (b <= 150) budgetScore = 6;
        else { budgetScore = 2; isBudgetOversized = true; }
      } else if (budgetMode === 'under_5') {
        if (b <= 5.5) budgetScore = 20;
        else if (b <= 15) budgetScore = 12;
        else if (b <= 50) budgetScore = 7;
        else { budgetScore = 2; isBudgetOversized = b > 80; }
      } else if (budgetMode === 'growth_200') {
        if (b >= 45 && b <= 200) budgetScore = 20;
        else if (b >= 18 && b < 45) budgetScore = 14;
        else if (b > 200 && b <= 350) budgetScore = 10;
        else { budgetScore = 5; isBudgetOversized = b > 350; }
      } else {
        budgetScore = 18;
      }
    }

    // 4. Category & Lifecycle Score (0 - 10, or -55 penalty if non-biddable)
    let freshScore = 7;
    if (!t.is_biddable) {
      freshScore = -55;
    } else {
      if (/小程序|软件|网站|轻应用|运维|数据|AI/.test(t.category)) freshScore += 1;
      if (t.days_left === null || t.days_left >= 3) freshScore += 1;
      if (t.is_today_new) freshScore += 1;
      freshScore = Math.min(10, freshScore);
    }

    // Custom Watchword Sentinel Boost (+8 pts if matched, blocked 不可投不加分)
    const haystackForWatch = [t.title, t.summary, t.category, (t.tags || []).join(' ')].join(' ').toLowerCase();
    const matchedWatchwords = state.watchwords.filter(function (kw) {
      return kw && haystackForWatch.indexOf(kw.toLowerCase()) !== -1;
    });
    const watchBoost = (t.is_biddable && !isBlocked && matchedWatchwords.length > 0) ? 8 : 0;

    let rawTotal = geoScore + qualScore + budgetScore + freshScore + watchBoost;
    // 资格一票否决与梯级封顶：彻底消除地理分把不可投标抬成高分的现象
    if (t.is_biddable) {
      if (isBlocked) rawTotal = Math.min(rawTotal, 22);
      else if (readinessStatus === 'hard_barrier') rawTotal = Math.min(rawTotal, 45);
      else if (isBudgetOversized) rawTotal = Math.min(rawTotal, 52);
    }
    const liveScore = t.is_biddable
      ? Math.max(8, Math.min(99, Math.round(rawTotal)))
      : Math.max(8, Math.min(35, Math.round(rawTotal)));

    let scoreTier = 'tier-low';
    let scoreTierLabel = '存在壁垒';
    if (!t.is_biddable) {
      scoreTier = 'tier-low';
      if (t.lifecycle === 'single_source') scoreTierLabel = '单一来源';
      else if (t.lifecycle === 'hardware') scoreTierLabel = '硬件设备';
      else scoreTierLabel = '已结束';
    } else if (isBlocked) {
      scoreTier = 'tier-blocked';
      scoreTierLabel = '不可投';
    } else if (readinessStatus === 'hard_barrier') {
      scoreTier = 'tier-low';
      scoreTierLabel = '门槛过高';
    } else if (isBudgetOversized) {
      scoreTier = 'tier-low';
      scoreTierLabel = '预算超纲';
    } else if (liveScore >= 86) {
      scoreTier = 'tier-excellent';
      scoreTierLabel = '极度匹配';
    } else if (liveScore >= 73) {
      scoreTier = 'tier-good';
      scoreTierLabel = '非常适合';
    } else if (liveScore >= 58) {
      scoreTier = 'tier-medium';
      scoreTierLabel = '可评估';
    }

    // Dynamic Structured Live Match Reasons (iconType + clean text, zero emojis)
    const liveReasons = [];
    if (isBlocked && q.blocking_reasons && q.blocking_reasons.length) {
      liveReasons.push({ icon: 'alert', text: '硬性阻断：' + q.blocking_reasons[0] });
    }
    if (t.is_qidong) {
      liveReasons.push({ icon: 'pin', text: '启东本地主场项目（0km，本地驻场与沟通满分优势）' });
    } else if (t.is_nantong) {
      liveReasons.push({ icon: 'pin', text: '南通同城圈项目（距启东约 ' + t.distance_km + 'km，1小时内直达）' });
    } else if (t.geo_ring === 'cross_river_1h') {
      liveReasons.push({ icon: 'compass', text: '1小时跨江经济圈（' + t.region_label + '，电子标+短途踏勘便利）' });
    } else {
      liveReasons.push({ icon: 'compass', text: t.region_label + '（支持政采电子平台远程在线投递）' });
    }

    if (!t.is_biddable) {
      liveReasons.push({ icon: 'alert', text: t.non_biddable_label + '（仅作历史参考或甲方联系方式存档）' });
    } else if (isBlocked) {
      // 已在首条插入具体阻断原因
    } else if (readinessStatus === 'direct_ready') {
      liveReasons.push({ icon: 'shield', text: '您的当前资质已100%满足法定投标门槛' + (ownedBonus.length ? '（且具备加分证书）' : '') });
    } else if (readinessStatus === 'quick_fix') {
      const easyNames = missingEasy.map(function (k) { return getCertInfo(k).short; }).join(' + ');
      liveReasons.push({ icon: 'shield', text: '无硬性资质壁垒，仅需快速补齐：' + easyNames + '（1~3天可办妥）' });
    } else {
      const hardNames = missingHard.map(function (k) { return getCertInfo(k).short; }).join('、');
      liveReasons.push({ icon: 'alert', text: '需注意专项门槛：缺少 ' + hardNames + '（可勾选上方校准器模拟解锁）' });
    }

    if (b !== null && b > 0) {
      if ((budgetMode === 'startup_50' && b <= 50) || (budgetMode === 'under_5' && b <= 5.5) || (budgetMode === 'growth_200' && b >= 45 && b <= 200)) {
        liveReasons.push({ icon: 'currency', text: '预算 ' + t.budget_text + ' 精准命中您设定的目标区间' });
      } else {
        liveReasons.push({ icon: 'currency', text: '项目预算 ' + t.budget_text + (isBudgetOversized ? '（超出当前目标档位）' : '') });
      }
    }

    // Dynamic Actionable Gap Guide Text (clean prose, zero emojis)
    let dynamicGapAdvice = '';
    if (!t.is_biddable) {
      dynamicGapAdvice = '该项目当前处于「' + t.non_biddable_label + '」状态，无需准备投标文件；您可记录采购人联系方式用于后续二期或运维需求摸排。';
    } else if (isBlocked) {
      const blockStr = (q.blocking_reasons && q.blocking_reasons.length) ? q.blocking_reasons.join('；') : '要求特定行业特许经营许可牌照';
      dynamicGapAdvice = '【硬性阻断 · 建议跳过】检测到行业特许/运营商壁垒：' + blockStr + '。普通小微软件公司无法满足法定投标资格，无需投入备标精力。';
    } else if (readinessStatus === 'direct_ready') {
      dynamicGapAdvice = '您当前勾选的资质可直接报名获取采购文件！';
      if (missingBonus.length > 0) {
        const mb = missingBonus.map(function (k) { return getCertInfo(k).short; }).join('、');
        dynamicGapAdvice += ' 虽暂未勾选“' + mb + '”（仅占少量综合评分，非废标项），建议强化原型演示与本地驻场维保方案弥补分差。';
      }
    } else if (readinessStatus === 'quick_fix') {
      const guides = missingEasy.map(function (k) { return '【' + getCertInfo(k).short + '】' + getCertInfo(k).guide; });
      dynamicGapAdvice = '距离可投标仅差一步快速手续：' + guides.join('；') + '。';
    } else {
      const hardLabels = missingHard.map(function (k) { return getCertInfo(k).label; }).join('、');
      dynamicGapAdvice = '该项目强制要求“' + hardLabels + '”，初创初期单独办证周期较长，建议暂不投入标书精力（或评估是否允许联合体投标）。';
    }

    t._live = {
      score: liveScore,
      scoreTier: scoreTier,
      scoreTierLabel: scoreTierLabel,
      breakdown: {
        geo: geoScore,
        qual: qualScore,
        budget: budgetScore,
        fresh: Math.max(0, freshScore)
      },
      readinessStatus: readinessStatus,
      readinessTone: readinessTone,
      readinessText: readinessText,
      ownedReq: ownedReq,
      missingEasy: missingEasy,
      missingHard: missingHard,
      ownedBonus: ownedBonus,
      missingBonus: missingBonus,
      matchedWatchwords: matchedWatchwords,
      liveReasons: liveReasons,
      dynamicGapAdvice: dynamicGapAdvice
    };
  }

  function recomputeAllScores(showFeedback) {
    state.tenders.forEach(function (t) {
      scoreTenderForProfile(t, state.profile);
    });

    if (showFeedback) {
      const readyCount = state.tenders.filter(function (t) {
        return t.is_biddable && (t._live.readinessStatus === 'direct_ready' || t._live.readinessStatus === 'quick_fix');
      }).length;
      const directCount = state.tenders.filter(function (t) {
        return t.is_biddable && t._live.readinessStatus === 'direct_ready';
      }).length;
      const fb = document.getElementById('recalc-feedback');
      if (fb) {
        fb.textContent = '已重算：直接可投 ' + directCount + ' 条 / 补CA可投共 ' + readyCount + ' 条';
      }
    }
  }

  /* ==========================================================================
     5. INGEST DATA & FILTER / SORT PIPELINE
     ========================================================================== */

  function mergePortals(rawPortals) {
    const validRaw = Array.isArray(rawPortals) ? rawPortals.filter(function (g) {
      return g && g.group && Array.isArray(g.items) && g.items.length > 0;
    }) : [];

    const totalRawItems = validRaw.reduce(function (acc, g) { return acc + g.items.length; }, 0);
    if (totalRawItems >= 14) {
      return validRaw;
    }

    const seen = new Set();
    const merged = [];

    validRaw.concat(BUILTIN_PORTAL_GROUPS).forEach(function (grp) {
      const uniqueItems = [];
      (grp.items || []).forEach(function (it) {
        const key = (it.name || '') + '|' + (it.city || '');
        if (!seen.has(key)) {
          seen.add(key);
          uniqueItems.push({
            name: stripEmojis(it.name),
            city: stripEmojis(it.city),
            url: it.url,
            note: stripEmojis(it.note),
            priority: it.priority
          });
        }
      });
      if (uniqueItems.length > 0) {
        merged.push({ group: stripEmojis(grp.group), items: uniqueItems });
      }
    });
    return merged;
  }

  function applyDataset(data) {
    if (!data || typeof data !== 'object') return;
    state.rawData = data;
    state.meta = data.meta || {};
    state.tenders = (Array.isArray(data.tenders) ? data.tenders : []).map(normalizeTender);
    state.awards = Array.isArray(data.awards) ? data.awards : [];
    state.changelog = (Array.isArray(data.changelog) ? data.changelog : []).map(normalizeChangelogItem);
    state.portals = mergePortals(data.portals);

    recomputeAllScores(false);
    populateDynamicFilterOptions();
    renderAll();
  }

  function populateDynamicFilterOptions() {
    const citySelect = document.getElementById('filter-city');
    if (citySelect) {
      const prevVal = state.filters.city;
      const citySet = new Set();
      let hasQidong = false;
      let hasNantong = false;

      state.tenders.forEach(function (t) {
        if (t.is_qidong) hasQidong = true;
        if (t.is_nantong) hasNantong = true;
        if (t.district && /启东|海门|太仓|常熟|昆山|张家港|崇明|嘉善|慈溪|余姚|江阴|宜兴/.test(t.district)) {
          citySet.add('dist:' + t.district + '|' + t.province + ' · ' + t.district);
        }
        if (t.city) {
          citySet.add('city:' + t.city + '|' + t.province + ' · ' + t.city);
        }
      });

      const poolCount = state.tenders.filter(function (t) {
        return !state.filters.onlyBiddable || t.is_biddable;
      }).length;

      const options = ['<option value="all">全部城市 / 县区 (' + poolCount + ')</option>'];
      if (hasQidong) options.push('<option value="special:qidong">启东市本地 (优先)</option>');
      if (hasNantong) options.push('<option value="special:nantong">南通大市全域 (含启东/海门等)</option>');

      Array.from(citySet)
        .sort(function (a, b) { return a.split('|')[1].localeCompare(b.split('|')[1], 'zh-CN'); })
        .forEach(function (entry) {
          const parts = entry.split('|');
          options.push('<option value="' + escapeHtml(parts[0]) + '">' + escapeHtml(parts[1]) + '</option>');
        });

      citySelect.innerHTML = options.join('');
      if (Array.from(citySelect.options).some(function (o) { return o.value === prevVal; })) {
        citySelect.value = prevVal;
      } else {
        state.filters.city = 'all';
      }
    }

    const catSelect = document.getElementById('filter-category');
    if (catSelect) {
      const prevCat = state.filters.category;
      const baseCats = ['软件定制开发', '小程序·APP·H5', '网站与政务轻应用', '信息化运维服务', '数据与AI应用'];
      state.tenders.forEach(function (t) {
        if (t.category && baseCats.indexOf(t.category) === -1) {
          baseCats.push(t.category);
        }
      });
      const catHtml = ['<option value="all">全部软件类型</option>'].concat(
        baseCats.map(function (c) {
          return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>';
        })
      );
      catSelect.innerHTML = catHtml.join('');
      catSelect.value = baseCats.indexOf(prevCat) !== -1 ? prevCat : 'all';
    }
  }

  function isPureOpsTender(t) {
    if (!t) return false;
    const title = String(t.title || '');
    const hasDevWord = /开发|建设|改造|升级|迭代|新建|定制|小程序|网站|APP|H5/i.test(title);
    if (t.category === '信息化运维服务' && !hasDevWord) return true;
    if (/运维|维保|维护|正版化/.test(title) && !hasDevWord) return true;
    return false;
  }

  function matchesGeoFilter(t, geoKey) {
    switch (geoKey) {
      case 'qidong':
        return t.is_qidong;
      case 'nantong':
        return t.is_nantong || t.is_qidong;
      case 'cross_river_1h':
        return t.geo_ring === 'cross_river_1h' || t.is_qidong ||
          CROSS_RIVER_1H_KEYWORDS.some(function (k) {
            return (t.region_label + ' ' + t.district + ' ' + t.city).indexOf(k) !== -1;
          });
      case 'jiangsu':
        return t.province === '江苏';
      case 'shanghai':
        return t.province === '上海';
      case 'zhejiang':
        return t.province === '浙江';
      case 'today_changed':
        return t.is_today_new || t.has_change;
      case 'recommended':
      default:
        return true;
    }
  }

  function matchesNonLifecycleFilters(t) {
    const f = state.filters;
    const kw = f.keyword.trim().toLowerCase();

    const lead = state.leads[t.id];
    if (f.hideIgnored && lead && lead.status === 'ignored') {
      return false;
    }

    if (!matchesGeoFilter(t, f.geo)) return false;

    if (f.city !== 'all') {
      if (f.city === 'special:qidong' && !t.is_qidong) return false;
      if (f.city === 'special:nantong' && !(t.is_nantong || t.is_qidong)) return false;
      if (f.city.indexOf('dist:') === 0 && t.district !== f.city.slice(5)) return false;
      if (f.city.indexOf('city:') === 0 && t.city !== f.city.slice(5)) return false;
    }

    if (f.category !== 'all' && t.category !== f.category) return false;

    if (f.devOnly && isPureOpsTender(t)) return false;

    if (f.barrier === 'low_only') {
      if (t._live.readinessStatus === 'blocked' || t._live.readinessStatus === 'hard_barrier' || t._live.readinessStatus === 'non_biddable' || t.qualifications.barrier_level === 'high' || t.qualifications.barrier_level === 'blocked') return false;
    } else if (f.barrier === 'direct_ready') {
      if (t._live.readinessStatus !== 'direct_ready') return false;
    } else if (f.barrier === 'sme_only') {
      if (!t.qualifications.sme_exclusive) return false;
    }

    if (f.onlyWatchword && state.watchwords.length > 0) {
      if (!t._live || !t._live.matchedWatchwords || t._live.matchedWatchwords.length === 0) return false;
    }

    if (kw) {
      const haystack = [
        t.title,
        t.region_label,
        t.city,
        t.district,
        t.category,
        t.procurement_method,
        t.summary,
        t.purchaser.name,
        t.purchaser.contact_person,
        t.agency.name,
        t.tags.join(' '),
        t.qualifications.mandatory_list.join(' '),
        t.qualifications.bonus_list.join(' ')
      ].join(' ').toLowerCase();
      if (haystack.indexOf(kw) === -1) return false;
    }

    return true;
  }

  function getFilteredSortedTenders() {
    const f = state.filters;

    const filtered = state.tenders.filter(function (t) {
      if (f.onlyBiddable && !t.is_biddable) return false;
      return matchesNonLifecycleFilters(t);
    });

    filtered.sort(function (a, b) {
      if (a.is_biddable !== b.is_biddable) return a.is_biddable ? -1 : 1;

      if (f.sort === 'distance_asc') {
        if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
        return b._live.score - a._live.score;
      }
      if (f.sort === 'publish_desc') {
        const cmp = String(b.publish_date).localeCompare(String(a.publish_date));
        if (cmp !== 0) return cmp;
        return b._live.score - a._live.score;
      }
      if (f.sort === 'deadline_asc') {
        const da = (a.days_left === null || a.days_left < 0) ? 9999 : a.days_left;
        const db = (b.days_left === null || b.days_left < 0) ? 9999 : b.days_left;
        if (da !== db) return da - db;
        return b._live.score - a._live.score;
      }
      if (f.sort === 'budget_asc') {
        const ba = (a.budget_wan && a.budget_wan > 0) ? a.budget_wan : 99999;
        const bb = (b.budget_wan && b.budget_wan > 0) ? b.budget_wan : 99999;
        if (ba !== bb) return ba - bb;
        return b._live.score - a._live.score;
      }
      if (b._live.score !== a._live.score) return b._live.score - a._live.score;
      if (a.is_qidong !== b.is_qidong) return a.is_qidong ? -1 : 1;
      if (a.distance_km !== b.distance_km) return a.distance_km - b.distance_km;
      return String(b.publish_date).localeCompare(String(a.publish_date));
    });

    return filtered;
  }

  /* ==========================================================================
     6. RENDER FUNCTIONS (MASTHEAD, CALIBRATOR, CARDS, INSPECTOR, DIFFS, PORTALS)
     ========================================================================== */

  function renderAll() {
    syncCalibratorUI();
    renderWatchwordsBar();
    renderMastheadAndBadges();
    renderInlineChangeStrip();
    renderGeoCounts();
    renderTenderListAndInspector();
    renderChangelogView();
    renderSavedView();
    renderAwardsView();
    renderPortalsView();
  }

  function syncCalibratorUI() {
    const inputs = document.querySelectorAll('#cert-checkbox-grid input[name="cert"]');
    let checkedCount = 0;
    const checkedShorts = [];

    inputs.forEach(function (inp) {
      const isChecked = Boolean(state.profile.certs[inp.value]);
      inp.checked = isChecked;
      if (isChecked) {
        checkedCount++;
        checkedShorts.push(getCertInfo(inp.value).short);
      }
    });

    const warn = document.getElementById('no-license-warning');
    if (warn) {
      warn.hidden = Boolean(state.profile.certs.license);
    }

    document.querySelectorAll('.budget-mode-btn').forEach(function (btn) {
      const active = btn.getAttribute('data-budget-mode') === state.profile.budgetMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    const certPill = document.getElementById('summary-cert-pill');
    if (certPill) {
      if (checkedCount === 0) {
        certPill.innerHTML = ICONS.user + '<span>当前阶段：个人无执照 (0/6)</span>';
      } else if (checkedCount <= 2) {
        certPill.innerHTML = ICONS.building + '<span>已备：' + escapeHtml(checkedShorts.join(' + ')) + ' (' + checkedCount + '/6)</span>';
      } else {
        certPill.innerHTML = ICONS.building + '<span>已备：' + escapeHtml(checkedShorts.slice(0, 2).join('+')) + '等 (' + checkedCount + '/6)</span>';
      }
    }

    const budgetPill = document.getElementById('summary-budget-pill');
    if (budgetPill) {
      budgetPill.innerHTML = ICONS.currency + '<span>目标预算：' + escapeHtml(BUDGET_MODE_LABELS[state.profile.budgetMode] || '≤50万') + '</span>';
    }
  }

  function getUnreadChangelogCount() {
    return state.changelog.filter(function (c) {
      return !state.readChanges.has(c.id);
    }).length;
  }

  function getActiveSavedCount() {
    return state.tenders.filter(function (t) {
      const l = state.leads[t.id];
      return l && l.status && l.status !== 'ignored';
    }).length;
  }

  function renderMastheadAndBadges() {
    const activePool = state.tenders.filter(function (t) { return t.is_biddable; });
    const qidongActive = activePool.filter(function (t) { return t.is_qidong; }).length;
    const qidongAll = state.tenders.filter(function (t) { return t.is_qidong; }).length;
    const nantongActive = activePool.filter(function (t) { return t.is_nantong || t.is_qidong; }).length;
    const lowBarrierReadyCount = activePool.filter(function (t) {
      return t._live.readinessStatus === 'direct_ready' || t._live.readinessStatus === 'quick_fix';
    }).length;
    const biddableTotal = activePool.length;
    const todayNewCount = activePool.filter(function (t) { return t.is_today_new; }).length;
    const changedCount = state.changelog.length || state.tenders.filter(function (t) { return t.has_change; }).length;
    const unreadChanges = getUnreadChangelogCount();
    const savedCount = getActiveSavedCount();

    setText('sync-updated-at', formatCompactTimestamp(state.meta.updated_at));
    setText('footer-sync-info', stripEmojis(state.meta.sync_mode || '每日自动巡检') + ' · 最近同步 ' + (state.meta.updated_at || '--'));
    setText('change-sync-mode', '巡检机制：' + stripEmojis(state.meta.sync_mode || 'GitHub Actions 每日自动巡检 + 变更比对'));

    setText('kpi-qidong', state.filters.onlyBiddable ? qidongActive : qidongAll);
    setText('kpi-nantong', state.filters.onlyBiddable ? nantongActive : state.tenders.filter(function (t) { return t.is_nantong || t.is_qidong; }).length);
    setText('kpi-low-barrier', lowBarrierReadyCount);
    setText('kpi-total', biddableTotal);
    setText('kpi-today-new', todayNewCount);
    setText('kpi-changed', changedCount);

    const unreadPill = document.getElementById('kpi-unread-pill');
    if (unreadPill) {
      unreadPill.textContent = unreadChanges > 0 ? ('未读 ' + unreadChanges + ' 条') : '已全部查阅';
    }

    setText('desk-count-tenders', state.filters.onlyBiddable ? biddableTotal : state.tenders.length);
    setText('desk-count-changes', unreadChanges > 0 ? unreadChanges : changedCount);
    setText('desk-count-saved', savedCount);

    const mobChg = document.getElementById('mob-badge-changes');
    if (mobChg) {
      mobChg.textContent = unreadChanges;
      mobChg.hidden = unreadChanges === 0;
    }
    const mobSaved = document.getElementById('mob-badge-saved');
    if (mobSaved) {
      mobSaved.textContent = savedCount;
      mobSaved.hidden = savedCount === 0;
    }
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }

  function renderGeoCounts() {
    const keys = ['recommended', 'qidong', 'nantong', 'cross_river_1h', 'jiangsu', 'shanghai', 'zhejiang', 'today_changed'];
    keys.forEach(function (k) {
      const cnt = state.tenders.filter(function (t) {
        if (state.filters.onlyBiddable && !t.is_biddable) return false;
        if (state.filters.hideIgnored && state.leads[t.id] && state.leads[t.id].status === 'ignored') return false;
        return matchesGeoFilter(t, k);
      }).length;
      setText('geo-count-' + k, cnt);
    });

    document.querySelectorAll('.geo-pill').forEach(function (btn) {
      const active = btn.getAttribute('data-geo') === state.filters.geo;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function renderInlineChangeStrip() {
    const strip = document.getElementById('inline-change-strip');
    if (!strip) return;
    if (!state.changelog.length) {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;

    const unread = getUnreadChangelogCount();
    setText('strip-unread-count', unread > 0 ? ('未读 ' + unread + ' 条') : ('共 ' + state.changelog.length + ' 条'));

    const featured = state.changelog.find(function (c) { return !state.readChanges.has(c.id) && c.is_qidong; }) ||
                     state.changelog.find(function (c) { return !state.readChanges.has(c.id); }) ||
                     state.changelog[0];

    const headline = document.getElementById('strip-headline');
    if (headline && featured) {
      const prefix = featured.is_qidong ? '【启东本地变更】' : ('【' + (featured.city || featured.province || '公告变更') + '】');
      headline.textContent = prefix + featured.title + ' —— ' + (featured.summary || '');
    }

    const drawer = document.getElementById('inline-diffs-drawer');
    if (drawer) {
      drawer.innerHTML = state.changelog.slice(0, 4).map(function (c) {
        return buildChangelogCardHtml(c, true);
      }).join('');
    }
  }

  function buildCountdownHtml(t) {
    if (!t.is_biddable) {
      return '<span class="countdown-pill is-expired">' + escapeHtml(t.non_biddable_countdown || '已截止') + '</span>';
    }
    if (t.days_left === null || t.days_left === undefined) {
      if (/意向|计划/.test(t.notice_type + ' ' + t.title)) {
        return '<span class="countdown-pill">采购意向 · 提前锁定</span>';
      }
      return '<span class="countdown-pill">' + escapeHtml(t.deadline_date || '详见公告正文') + '</span>';
    }
    if (t.days_left < 0) {
      return '<span class="countdown-pill is-expired">已截止</span>';
    }
    if (t.days_left === 0) {
      return '<span class="countdown-pill is-urgent">' + ICONS.clock + '<span>今日截止</span></span>';
    }
    if (t.days_left <= 3) {
      return '<span class="countdown-pill is-urgent">' + ICONS.clock + '<span>仅剩 ' + t.days_left + ' 天</span></span>';
    }
    return '<span class="countdown-pill">剩余 ' + t.days_left + ' 天</span>';
  }

  function buildGapChipsHtml(t) {
    const lv = t._live;
    const chips = [];

    lv.ownedReq.forEach(function (k) {
      chips.push('<span class="gap-chip is-owned">' + ICONS.check + '<span>已备：' + escapeHtml(getCertInfo(k).short) + '</span></span>');
    });
    lv.missingEasy.forEach(function (k) {
      chips.push('<span class="gap-chip is-missing-easy">' + ICONS.bolt + '<span>待快速补办：' + escapeHtml(getCertInfo(k).short) + ' (1~3天)</span></span>');
    });
    lv.missingHard.forEach(function (k) {
      chips.push('<span class="gap-chip is-missing-hard">' + ICONS.alert + '<span>缺少硬门槛：' + escapeHtml(getCertInfo(k).short) + '</span></span>');
    });
    lv.ownedBonus.forEach(function (k) {
      chips.push('<span class="gap-chip is-owned">' + ICONS.star + '<span>已有加分项：' + escapeHtml(getCertInfo(k).short) + '</span></span>');
    });

    if (chips.length === 0 && t.qualifications.allow_natural_person) {
      chips.push('<span class="gap-chip is-owned">' + ICONS.check + '<span>允许自然人/初创零门槛参与</span></span>');
    }
    return chips.length ? ('<div class="gap-chips-row">' + chips.join('') + '</div>') : '';
  }

  function buildQualThreePartHtml(t) {
    const q = t.qualifications;
    const lv = t._live;

    const mandatoryItems = q.mandatory_list.map(function (item) {
      return '<li>' + escapeHtml(item) + '</li>';
    }).join('');

    const bonusItems = q.bonus_list.map(function (item) {
      return '<li>' + escapeHtml(item) + '</li>';
    }).join('');

    return (
      '<div class="qual-breakdown-panel">' +
        '<div class="qual-box is-mandatory">' +
          '<h4 class="qual-box-title"><span>' + ICONS.check + ' 1. 法定/强制投标资格（决定能否报名投标）</span></h4>' +
          buildGapChipsHtml(t) +
          '<ul class="qual-list">' + mandatoryItems + '</ul>' +
        '</div>' +
        '<div class="qual-box is-bonus">' +
          '<h4 class="qual-box-title"><span>' + ICONS.star + ' 2. 评分加分项（非强制门槛，无此项也可正常投标！）</span></h4>' +
          '<ul class="qual-list">' + bonusItems + '</ul>' +
        '</div>' +
        '<div class="qual-box is-advice">' +
          '<h4 class="qual-box-title"><span>' + ICONS.target + ' 3. 针对您的实时差距诊断 &amp; 启东团队投标建议</span></h4>' +
          '<p style="margin:0 0 5px;font-weight:600;color:#78350F;">' + escapeHtml(lv.dynamicGapAdvice) + '</p>' +
          '<p style="margin:0;color:#334155;">' + escapeHtml(q.startup_advice) + '</p>' +
        '</div>' +
      '</div>'
    );
  }

  function buildPurchaserInlineHtml(p) {
    const parts = [];
    if (!p.is_placeholder && p.name) {
      parts.push('<span>采购人：<strong>' + escapeHtml(p.name) + '</strong></span>');
    } else {
      parts.push('<span>采购单位详见公告正文</span>');
    }
    if (p.contact_person && p.contact_person !== '项目经办人') {
      parts.push('<span class="contact-sep">·</span><span>联系人：<strong>' + escapeHtml(p.contact_person) + '</strong></span>');
    }
    if (p.contact_phone) {
      parts.push('<span class="contact-sep">·</span><span class="mono">' + escapeHtml(p.contact_phone) + '</span>');
    }
    return '<div class="contact-entity">' + ICONS.building + parts.join('') + '</div>';
  }

  function buildTenderCardHtml(t, includeNoteEditor) {
    const lv = t._live;
    const lead = state.leads[t.id] || { status: '', note: '' };
    const isSelected = state.selectedTenderId === t.id;
    const isQualOpen = state.expandedCardQuals.has(t.id);

    const cardClasses = ['tender-card'];
    if (t.is_qidong) cardClasses.push('is-qidong-home');
    if (t.has_change) cardClasses.push('is-has-change');
    if (isSelected) cardClasses.push('is-selected');
    if (lead.status === 'ignored' || !t.is_biddable) cardClasses.push('is-ignored');

    let regionBadge = '';
    if (t.is_qidong) {
      regionBadge = '<span class="badge badge-qidong">' + ICONS.starSolid + '<span>启东本地 · 0km</span></span>';
    } else if (t.is_nantong) {
      regionBadge = '<span class="badge badge-nantong">南通同城 · ' + escapeHtml(t.district || t.city) + '</span>';
    } else if (t.geo_ring === 'cross_river_1h') {
      regionBadge = '<span class="badge badge-nantong">1h跨江圈 · ' + escapeHtml(t.district || t.city) + '</span>';
    } else {
      regionBadge = '<span class="badge badge-region">' + escapeHtml(t.region_label) + '</span>';
    }

    let readyBadgeClass = 'badge-ready';
    if (lv.readinessStatus === 'quick_fix') readyBadgeClass = 'badge-quickfix';
    else if (lv.readinessStatus === 'blocked') readyBadgeClass = 'badge-blocked';
    else if (lv.readinessStatus === 'hard_barrier') readyBadgeClass = 'badge-barrier';
    else if (lv.readinessStatus === 'non_biddable') readyBadgeClass = 'badge-closed';

    const purchaserDial = extractDialablePhone(t.purchaser.contact_phone);
    const agencyDial = extractDialablePhone(t.agency.contact_phone);

    const pPersonValid = t.purchaser.contact_person && t.purchaser.contact_person !== '项目经办人';
    const aPersonValid = t.agency.contact_person && !/负责人|经办人/.test(t.agency.contact_person);

    let primaryCallBtn = '';
    if (purchaserDial) {
      const pLabel = pPersonValid ? ('拨采购人 ' + t.purchaser.contact_person) : '拨打采购人电话';
      primaryCallBtn = '<a class="btn-call btn-call-primary mono" href="tel:' + escapeHtml(purchaserDial) + '" title="' + escapeHtml((t.purchaser.name || '采购人') + ' ' + t.purchaser.contact_phone) + '">' + ICONS.phone + '<span>' + escapeHtml(pLabel) + '</span></a>';
    } else if (agencyDial) {
      const aLabel = aPersonValid ? ('拨代理 ' + t.agency.contact_person) : '拨打代理机构';
      primaryCallBtn = '<a class="btn-call btn-call-primary mono" href="tel:' + escapeHtml(agencyDial) + '">' + ICONS.phone + '<span>' + escapeHtml(aLabel) + '</span></a>';
    } else {
      primaryCallBtn = '<a class="btn-call btn-call-secondary" href="' + escapeHtml(t.source_url) + '" target="_blank" rel="noopener noreferrer"><span>官网查联系方式</span>' + ICONS.external + '</a>';
    }

    let secondaryCallBtn = '';
    if (purchaserDial && agencyDial && agencyDial !== purchaserDial) {
      const secLabel = aPersonValid ? ('代理 ' + t.agency.contact_person) : '代理电话';
      secondaryCallBtn = '<a class="btn-call btn-call-secondary mono" href="tel:' + escapeHtml(agencyDial) + '" title="代理机构：' + escapeHtml((t.agency.name || '') + ' ' + t.agency.contact_phone) + '">' + ICONS.phone + '<span>' + escapeHtml(secLabel) + '</span></a>';
    }

    const statusOptionsHtml = ['', 'starred', 'bidding', 'contacted', 'ignored'].map(function (st) {
      const sel = (lead.status || '') === st ? ' selected' : '';
      return '<option value="' + st + '"' + sel + '>' + escapeHtml(LEAD_STATUS_META[st].label) + '</option>';
    }).join('');

    const changeBanner = t.has_change
      ? ('<div class="tcard-change-callout">' +
           '<div>' + ICONS.bolt + ' <strong>官网公告变更提醒：</strong>' + escapeHtml(t.change_summary || '官方发布了更正或延期信息，请核对最新条款') + '</div>' +
         '</div>')
      : '';

    const ownerMetaText = (lead.updatedBy || lead.updatedAt)
      ? ('由 ' + escapeHtml(lead.updatedBy || state.currentUser || '成员') + (lead.updatedAt ? (' 更新于 ' + escapeHtml(formatShortIso(lead.updatedAt))) : ''))
      : '';

    const noteEditorHtml = includeNoteEditor
      ? ('<div class="lead-note-box">' +
           '<div class="lead-collab-row" style="margin-top:0;margin-bottom:6px;">' +
             '<label class="detail-kv-label" for="note-' + escapeHtml(t.id) + '">团队跟进备忘与分工（云端实时共享）：</label>' +
             '<select class="lead-owner-select' + (lead.owner ? ' has-owner' : '') + '" data-owner-select="' + escapeHtml(t.id) + '" aria-label="指派跟进负责人">' +
               buildOwnerOptionsHtml(lead.owner) +
             '</select>' +
           '</div>' +
           '<div class="lead-note-row">' +
             '<input type="text" id="note-' + escapeHtml(t.id) + '" class="lead-note-input" data-note-input="' + escapeHtml(t.id) + '" value="' + escapeHtml(lead.note || '') + '" placeholder="记录致电反馈、准备演示原型或分工安排..." />' +
             '<button type="button" class="btn-save-note" data-save-note="' + escapeHtml(t.id) + '">保存并同步</button>' +
           '</div>' +
           (ownerMetaText ? '<div class="lead-meta-badge" style="margin-top:5px;">' + ownerMetaText + '</div>' : '') +
         '</div>')
      : '';

    return (
      '<article class="' + cardClasses.join(' ') + '" role="listitem" data-tender-card="' + escapeHtml(t.id) + '">' +
        '<div class="tcard-top">' +
          '<div class="tcard-lead">' +
            '<div class="score-gauge ' + lv.scoreTier + '" title="针对您当前资质与启东位置的实时匹配得分">' +
              '<span class="score-num">' + lv.score + '</span>' +
              '<span class="score-unit">' + escapeHtml(lv.scoreTierLabel) + '</span>' +
            '</div>' +
            '<div class="tcard-heading-wrap">' +
              '<div class="tcard-badges">' +
                regionBadge +
                '<span class="badge ' + readyBadgeClass + '">' + statusDotHtml(lv.readinessTone) + '<span>' + escapeHtml(lv.readinessText) + '</span></span>' +
                '<span class="badge badge-method">' + escapeHtml(t.procurement_method) + '</span>' +
                '<span class="badge badge-cat">' + escapeHtml(t.category) + '</span>' +
                (t.qualifications.sme_exclusive ? '<span class="badge badge-sme">专门面向中小微</span>' : '') +
                (t.is_today_new ? '<span class="badge badge-new">今日新增</span>' : '') +
                (lv.readinessStatus === 'blocked' && t.qualifications.blocking_reasons && t.qualifications.blocking_reasons.length
          ? '<div class="blocked-callout" style="margin-bottom:10px;">' + ICONS.alert + '<div><strong>特许壁垒 · 小微不可投：</strong>' + escapeHtml(t.qualifications.blocking_reasons.join('；')) + '</div></div>'
          : '') +

        (t.has_change ? '<span class="badge badge-changed">' + ICONS.bolt + '<span>有更正/延期</span></span>' : '') +
                ((t.related_notices && t.related_notices.length > 0)
                  ? '<span class="badge badge-multisource">已聚合' + t.multi_source_count + '源' + ((t.attachments && t.attachments.length) ? (' · 含' + t.attachments.length + '份附件') : '') + '</span>'
                  : '') +
                buildOwnerChipHtml(lead) +
                ((lv.matchedWatchwords && lv.matchedWatchwords.length)
                  ? '<span class="watchword-hit-badge">哨兵命中: ' + escapeHtml(lv.matchedWatchwords.slice(0, 2).join('/')) + '</span>'
                  : '') +
              '</div>' +
              '<h3 class="tcard-title">' +
                '<button type="button" class="tcard-title-btn" data-open-detail="' + escapeHtml(t.id) + '">' +
                  escapeHtml(t.title) +
                '</button>' +
              '</h3>' +
            '</div>' +
          '</div>' +

          '<div class="tcard-metrics">' +
            '<span class="budget-figure">' + escapeHtml(t.budget_text) + '</span>' +
            buildCountdownHtml(t) +
            '<span class="deadline-sub mono">' + (t.deadline_date ? ('截止 ' + escapeHtml(t.deadline_date)) : ('发布 ' + escapeHtml(t.publish_date))) + '</span>' +
          '</div>' +
        '</div>' +

        (lv.readinessStatus === 'blocked' && t.qualifications.blocking_reasons && t.qualifications.blocking_reasons.length
          ? '<div class="blocked-callout">' + ICONS.alert + '<div><strong>特许壁垒 · 小微不可投：</strong>' + escapeHtml(t.qualifications.blocking_reasons.join('；')) + '</div></div>'
          : '') +

        changeBanner +

        (t.summary ? '<p class="tcard-summary">' + escapeHtml(t.summary) + '</p>' : '') +

        '<div class="tcard-reasons">' +
          lv.liveReasons.map(function (r) {
            return '<span class="reason-chip">' + (ICONS[r.icon] || '') + '<span>' + escapeHtml(r.text) + '</span></span>';
          }).join('') +
        '</div>' +

        '<div class="tcard-qual-preview">' +
          '<button type="button" class="btn-qual-toggle" data-toggle-qual="' + escapeHtml(t.id) + '" aria-expanded="' + (isQualOpen ? 'true' : 'false') + '">' +
            '<span style="display:inline-flex;align-items:center;gap:6px;">' + ICONS.shield + '<span>资质门槛速览（法定资格 / 非强制加分项 / 您的差距补齐指南）</span></span>' +
            '<svg class="icon icon-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M5.5 7.5L10 12l4.5-4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</button>' +
          '<div data-qual-panel="' + escapeHtml(t.id) + '"' + (isQualOpen ? '' : ' hidden') + '>' +
            buildQualThreePartHtml(t) +
          '</div>' +
        '</div>' +

        '<div class="tcard-footer">' +
          '<div class="contact-inline-strip">' +
            buildPurchaserInlineHtml(t.purchaser) +
          '</div>' +

          '<div class="tcard-actions">' +
            primaryCallBtn +
            secondaryCallBtn +
            '<select class="lead-status-select' + (lead.status ? ' has-status' : '') + '" data-lead-select="' + escapeHtml(t.id) + '" aria-label="设置项目跟进状态">' +
              statusOptionsHtml +
            '</select>' +
            '<button type="button" class="btn-action" data-open-detail="' + escapeHtml(t.id) + '">完整诊断与电话 ▸</button>' +
            '<a class="btn-action" href="' + escapeHtml(t.source_url) + '" target="_blank" rel="noopener noreferrer"><span>官网原文</span>' + ICONS.external + '</a>' +
          '</div>' +
        '</div>' +

        noteEditorHtml +
      '</article>'
    );
  }

  function renderTenderListAndInspector() {
    const listEl = document.getElementById('tender-list');
    const emptyEl = document.getElementById('tender-empty-state');
    const summaryEl = document.getElementById('results-summary');
    const resetBtn = document.getElementById('btn-reset-filters');

    const filtered = getFilteredSortedTenders();

    // Count how many historical/non-biddable items were suppressed in this exact geo/filter scope
    const hiddenHistoricalCount = state.filters.onlyBiddable
      ? state.tenders.filter(function (t) { return !t.is_biddable && matchesNonLifecycleFilters(t); }).length
      : 0;

    const hasActiveFilter =
      state.filters.geo !== 'recommended' ||
      state.filters.keyword.trim() !== '' ||
      state.filters.city !== 'all' ||
      state.filters.category !== 'all' ||
      state.filters.barrier !== 'all' ||
      state.filters.devOnly ||
      !state.filters.onlyBiddable;

    if (resetBtn) resetBtn.hidden = !hasActiveFilter;

    if (summaryEl) {
      const startupEligibleCnt = filtered.filter(function (t) {
        return t.is_biddable && (t._live.readinessStatus === 'direct_ready' || t._live.readinessStatus === 'quick_fix');
      }).length;
      const directCnt = filtered.filter(function (t) { return t.is_biddable && t._live.readinessStatus === 'direct_ready'; }).length;
      const ntCnt = filtered.filter(function (t) { return t.is_qidong || t.is_nantong; }).length;
      const qualSummaryText = directCnt > 0
        ? ('现有资质直接可投 <strong>' + directCnt + '</strong> 条，含补CA可投共 <strong>' + startupEligibleCnt + '</strong> 条')
        : ('零专项门槛·初创可投 <strong>' + startupEligibleCnt + '</strong> 条');
      summaryEl.innerHTML =
        '当前为您筛出 <strong>' + filtered.length + '</strong> 条在招软件标（启东及南通 <strong>' + ntCnt +
        '</strong> 条，' + qualSummaryText + '）';
    }

    if (!listEl || !emptyEl) return;

    const archiveNoticeHtml = hiddenHistoricalCount > 0
      ? ('<div class="archive-reveal-bar">' +
           '<span>已自动为您过滤 <strong>' + hiddenHistoricalCount + '</strong> 条已截止/中标结果/废标/单一来源或硬件类公告，保持推荐列表纯净。</span>' +
           '<button type="button" class="btn-action" data-show-historical="1">展开查看往期历史记录与甲方电话</button>' +
         '</div>')
      : '';

    if (filtered.length === 0) {
      listEl.innerHTML = archiveNoticeHtml;
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = true;
      if (!state.selectedTenderId || !filtered.some(function (t) { return t.id === state.selectedTenderId; })) {
        state.selectedTenderId = filtered[0].id;
      }
      listEl.innerHTML = filtered.map(function (t) {
        return buildTenderCardHtml(t, false);
      }).join('') + archiveNoticeHtml;
    }

    renderDesktopInspector();
  }

  function buildDetailContentHtml(t, isSheet) {
    if (!t) {
      return '<div class="inspector-body"><p style="color:#64748B;margin:0;">点击左侧任意标讯卡片查看完整资质拆解与联系人直拨面板。</p></div>';
    }

    const lv = t._live;
    const lead = state.leads[t.id] || { status: '', note: '' };
    const purchaserDial = extractDialablePhone(t.purchaser.contact_phone);
    const agencyDial = extractDialablePhone(t.agency.contact_phone);

    const statusOptionsHtml = ['', 'starred', 'bidding', 'contacted', 'ignored'].map(function (st) {
      const sel = (lead.status || '') === st ? ' selected' : '';
      return '<option value="' + st + '"' + sel + '>' + escapeHtml(LEAD_STATUS_META[st].label) + '</option>';
    }).join('');

    const headerBlock = isSheet
      ? ''
      : ('<div class="inspector-header">' +
           '<span class="inspector-header-label">RADAR INSPECTOR · 深度诊断与一键联络</span>' +
           '<span class="mono" style="font-size:0.76rem;color:#CBD5E1;">' + escapeHtml(t.id) + '</span>' +
         '</div>');

    const purchaserOrgTitle = (!t.purchaser.is_placeholder && t.purchaser.name)
      ? t.purchaser.name
      : '采购单位名称详见官网公告正文';

    return (
      headerBlock +
      '<div class="inspector-body">' +
        '<div class="tcard-badges">' +
          (t.is_qidong
            ? '<span class="badge badge-qidong">' + ICONS.starSolid + '<span>启东本地 · 0km</span></span>'
            : '<span class="badge badge-region">' + escapeHtml(t.region_label) + '</span>') +
          '<span class="badge badge-method">' + escapeHtml(t.notice_type) + '</span>' +
          '<span class="badge badge-cat">' + escapeHtml(t.category) + '</span>' +
          (t.qualifications.sme_exclusive ? '<span class="badge badge-sme">专门面向中小微</span>' : '') +
        '</div>' +

        '<h2 class="detail-title" ' + (isSheet ? 'id="detail-sheet-title"' : '') + '>' + escapeHtml(t.title) + '</h2>' +

        (lv.readinessStatus === 'blocked' && t.qualifications.blocking_reasons && t.qualifications.blocking_reasons.length
          ? '<div class="blocked-callout" style="margin-bottom:10px;">' + ICONS.alert + '<div><strong>特许壁垒 · 小微不可投：</strong>' + escapeHtml(t.qualifications.blocking_reasons.join('；')) + '</div></div>'
          : '') +

        (t.has_change
          ? '<div class="tcard-change-callout" style="margin-bottom:10px;"><div>' + ICONS.bolt + ' <strong>变更提示：</strong>' + escapeHtml(t.change_summary || '该项目近期发布过更正/延期公告') + '</div></div>'
          : '') +

        '<div class="detail-kv-grid">' +
          '<div class="detail-kv"><span class="detail-kv-label">预算控制价</span><span class="detail-kv-val mono">' + escapeHtml(t.budget_text) + '</span></div>' +
          '<div class="detail-kv"><span class="detail-kv-label">响应截止时间</span><span class="detail-kv-val mono">' + escapeHtml(t.is_biddable ? (t.deadline_date || '详见公告') : (t.non_biddable_countdown || '已结束')) + '</span></div>' +
          '<div class="detail-kv"><span class="detail-kv-label">公告发布日期</span><span class="detail-kv-val mono">' + escapeHtml(t.publish_date || '--') + '</span></div>' +
          '<div class="detail-kv"><span class="detail-kv-label">信息来源平台</span><span class="detail-kv-val">' + escapeHtml(t.source_name) + '</span></div>' +
        '</div>' +

        '<div class="score-breakdown-card">' +
          '<div class="sb-head">' +
            '<span>实时综合匹配度：<strong class="mono" style="font-size:1.05rem;color:#057A55;">' + lv.score + ' / 100 分</strong> (' + escapeHtml(lv.scoreTierLabel) + ')</span>' +
          '</div>' +
          '<div class="sb-bars">' +
            '<div class="sb-item"><div class="sb-item-top"><span>启东地理圈层</span><span class="mono">' + lv.breakdown.geo + '/35</span></div><div class="sb-track"><div class="sb-fill" style="width:' + Math.round(lv.breakdown.geo / 35 * 100) + '%"></div></div></div>' +
            '<div class="sb-item"><div class="sb-item-top"><span>资质就绪程度</span><span class="mono">' + lv.breakdown.qual + '/35</span></div><div class="sb-track"><div class="sb-fill" style="width:' + Math.round(lv.breakdown.qual / 35 * 100) + '%"></div></div></div>' +
            '<div class="sb-item"><div class="sb-item-top"><span>预算规模契合</span><span class="mono">' + lv.breakdown.budget + '/20</span></div><div class="sb-track"><div class="sb-fill" style="width:' + Math.round(lv.breakdown.budget / 20 * 100) + '%"></div></div></div>' +
            '<div class="sb-item"><div class="sb-item-top"><span>类型与时效分</span><span class="mono">' + lv.breakdown.fresh + '/10</span></div><div class="sb-track"><div class="sb-fill" style="width:' + Math.round(lv.breakdown.fresh / 10 * 100) + '%"></div></div></div>' +
          '</div>' +
        '</div>' +

        (t.requirement_detail
          ? ('<div class="requirement-detail-card">' +
               '<div class="req-detail-head">' +
                 '<span>项目建设内容与需求概要</span>' +
                 (t.requirement_source ? '<span class="att-source-tag">需求来源：' + escapeHtml(t.requirement_source) + '</span>' : '') +
               '</div>' +
               '<p class="req-detail-body">' + escapeHtml(t.requirement_detail) + '</p>' +
             '</div>')
          : (t.summary ? '<p style="margin:10px 0;font-size:0.85rem;color:#334155;line-height:1.6;"><strong>项目需求摘要：</strong>' + escapeHtml(t.summary) + '</p>' : '')) +

        buildRelatedNoticesHtml(t) +

        buildQualThreePartHtml(t) +

        buildAttachmentsHtml(t) +

        buildTacticalIntelHtml(t) +

        buildRelatedAwardsHtml(t) +

        '<div class="contact-cards-stack">' +
          '<div class="contact-detail-card">' +
            '<span class="contact-role-tag">采购人 / 甲方单位</span>' +
            '<div class="contact-org-name">' + escapeHtml(purchaserOrgTitle) + '</div>' +
            '<div class="contact-person-line">' +
              '联系人：<strong>' + escapeHtml(t.purchaser.contact_person || '详见公告原文') + '</strong>' +
              (t.purchaser.contact_phone ? (' · 电话：<span class="mono">' + escapeHtml(t.purchaser.contact_phone) + '</span>') : '') +
              (t.purchaser.address ? ('<br/>地址：' + escapeHtml(t.purchaser.address)) : '') +
            '</div>' +
            '<div class="contact-cta-row">' +
              (purchaserDial
                ? ('<a class="btn-call mono" href="tel:' + escapeHtml(purchaserDial) + '">' + ICONS.phone + '<span>一键拨打 ' + escapeHtml(purchaserDial) + '</span></a>' +
                   '<button type="button" class="btn-copy-phone" data-copy-phone="' + escapeHtml(purchaserDial) + '" data-copy-label="采购人电话">复制号码</button>')
                : '<span style="font-size:0.8rem;color:#64748B;">该公告摘要未直接公开直线电话，请点击下方官网原文查阅采购文件</span>') +
            '</div>' +
          '</div>' +

          ((t.agency && (t.agency.name || t.agency.contact_phone))
            ? ('<div class="contact-detail-card is-agency">' +
                 '<span class="contact-role-tag">采购代理机构（报名/获取磋商文件咨询）</span>' +
                 '<div class="contact-org-name">' + escapeHtml(t.agency.name || '采购代理机构') + '</div>' +
                 '<div class="contact-person-line">' +
                   '项目负责人：<strong>' + escapeHtml(t.agency.contact_person || '详见公告') + '</strong>' +
                   (t.agency.contact_phone ? (' · 电话：<span class="mono">' + escapeHtml(t.agency.contact_phone) + '</span>') : '') +
                 '</div>' +
                 '<div class="contact-cta-row">' +
                   (agencyDial
                     ? ('<a class="btn-call btn-call-secondary mono" href="tel:' + escapeHtml(agencyDial) + '">' + ICONS.phone + '<span>拨打代理 ' + escapeHtml(agencyDial) + '</span></a>' +
                        '<button type="button" class="btn-copy-phone" data-copy-phone="' + escapeHtml(agencyDial) + '" data-copy-label="代理机构电话">复制号码</button>')
                     : '') +
                 '</div>' +
               '</div>')
            : '') +
        '</div>' +

        '<div class="lead-note-box" style="margin-top:14px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
            '<strong style="font-size:0.82rem;color:#0F172A;display:inline-flex;align-items:center;gap:5px;">' + ICONS.bookmark + '<span>团队跟进阶段、分工与联络备忘</span></strong>' +
            '<select class="lead-status-select' + (lead.status ? ' has-status' : '') + '" data-lead-select="' + escapeHtml(t.id) + '" aria-label="设置跟进状态">' +
              statusOptionsHtml +
            '</select>' +
          '</div>' +
          '<div class="lead-collab-row">' +
            '<select class="lead-owner-select' + (lead.owner ? ' has-owner' : '') + '" data-owner-select="' + escapeHtml(t.id) + '" aria-label="指派跟进负责人">' +
              buildOwnerOptionsHtml(lead.owner) +
            '</select>' +
            ((lead.updatedBy || lead.updatedAt)
              ? '<span class="lead-meta-badge">由 ' + escapeHtml(lead.updatedBy || state.currentUser || '成员') + (lead.updatedAt ? (' 更新于 ' + escapeHtml(formatShortIso(lead.updatedAt))) : '') + '</span>'
              : '<span class="lead-meta-badge">' + (state.cloudMode ? '保存后队友立即可见' : '当前离线暂存') + '</span>') +
          '</div>' +
          '<div class="lead-note-row">' +
            '<input type="text" class="lead-note-input" data-note-input="' + escapeHtml(t.id) + '" value="' + escapeHtml(lead.note || '') + '" placeholder="记录致电反馈、报名截止提醒或报价思路..." />' +
            '<button type="button" class="btn-save-note" data-save-note="' + escapeHtml(t.id) + '">保存</button>' +
          '</div>' +
        '</div>' +

        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">' +
          (t.is_biddable
            ? '<button type="button" class="btn-ics-export" data-export-ics="' + escapeHtml(t.id) + '" style="flex:1 1 auto;">' + ICONS.clock + '<span>一键导入投标日历 (.ics)</span></button>'
            : '') +
          '<a class="btn-official-full" href="' + escapeHtml(t.source_url) + '" target="_blank" rel="noopener noreferrer" style="margin-top:0;flex:2 1 220px;">' +
            '<span>查看官网原文公告 &amp; 下载招标文件</span>' +
            ICONS.external +
          '</a>' +
        '</div>' +
      '</div>'
    );
  }

  function renderDesktopInspector() {
    const box = document.getElementById('desktop-inspector-content');
    if (!box) return;
    const t = state.tenders.find(function (x) { return x.id === state.selectedTenderId; }) || null;
    box.innerHTML = buildDetailContentHtml(t, false);
  }

  function openTenderDetail(tenderId) {
    const t = state.tenders.find(function (x) { return x.id === tenderId; });
    if (!t) return;
    state.selectedTenderId = tenderId;

    document.querySelectorAll('[data-tender-card]').forEach(function (el) {
      el.classList.toggle('is-selected', el.getAttribute('data-tender-card') === tenderId);
    });
    renderDesktopInspector();

    if (window.innerWidth < 1100 || state.activeView !== 'tenders') {
      const backdrop = document.getElementById('detail-modal-backdrop');
      const body = document.getElementById('detail-sheet-body');
      if (backdrop && body) {
        body.innerHTML = buildDetailContentHtml(t, true);
        backdrop.hidden = false;
        document.body.style.overflow = 'hidden';
      }
    }
  }

  function closeDetailSheet() {
    const backdrop = document.getElementById('detail-modal-backdrop');
    if (backdrop && !backdrop.hidden) {
      backdrop.hidden = true;
      document.body.style.overflow = '';
    }
  }

  /* ==========================================================================
     7. RENDER VIEW 2 (CHANGELOG DIFFS), VIEW 3 (SAVED), VIEW 4 (PORTALS)
     ========================================================================== */

  function buildChangelogCardHtml(c, compact) {
    const isRead = state.readChanges.has(c.id);
    const hasLinkedTender = state.tenders.some(function (t) { return t.id === c.tender_id; });
    const diffs = Array.isArray(c.diffs) ? c.diffs : [];

    const diffsHtml = diffs.map(function (d) {
      return (
        '<div class="diff-row">' +
          '<span class="diff-field">' + escapeHtml(d.field || '变更项') + '</span>' +
          '<span class="diff-old">原：' + escapeHtml(d.old || '--') + '</span>' +
          '<span class="diff-arrow">→</span>' +
          '<span class="diff-new">新：' + escapeHtml(d.new || '--') + '</span>' +
        '</div>'
      );
    }).join('');

    const chgBadgeClass = c.change_type === 'terminated' ? 'badge-barrier' : 'badge-changed';

    return (
      '<article class="chg-card' + (isRead ? ' is-read' : '') + '">' +
        '<div class="chg-top">' +
          '<div class="chg-badges">' +
            (!isRead ? '<span class="unread-dot" title="未读变更"></span>' : '') +
            '<span class="badge ' + chgBadgeClass + '">' + escapeHtml(c.change_label || '更正公告') + '</span>' +
            (c.is_qidong
              ? '<span class="badge badge-qidong">' + ICONS.starSolid + '<span>启东本地</span></span>'
              : '<span class="badge badge-region">' + escapeHtml([c.province, c.city, c.district].filter(Boolean).join('·') || '江浙沪') + '</span>') +
          '</div>' +
          '<time class="chg-time">检测时间 ' + escapeHtml(c.detected_at || '--') + '</time>' +
        '</div>' +
        '<h3 class="chg-title">' + escapeHtml(c.title) + '</h3>' +
        (c.summary ? '<p class="chg-summary">' + escapeHtml(c.summary) + '</p>' : '') +
        (diffsHtml ? '<div class="diff-table">' + diffsHtml + '</div>' : '') +
        '<div class="chg-actions">' +
          (hasLinkedTender
            ? '<button type="button" class="btn-action" data-inspect-from-chg="' + escapeHtml(c.tender_id) + '" data-chg-id="' + escapeHtml(c.id) + '">查看标讯详情与电话 ▸</button>'
            : '') +
          (!compact
            ? ('<button type="button" class="btn-action" data-toggle-read-chg="' + escapeHtml(c.id) + '">' + (isRead ? '标为未读' : '标记已读') + '</button>')
            : '') +
          (c.source_url
            ? '<a class="btn-action" href="' + escapeHtml(c.source_url) + '" target="_blank" rel="noopener noreferrer"><span>核验官网变更原文</span>' + ICONS.external + '</a>'
            : '') +
        '</div>' +
      '</article>'
    );
  }

  function renderChangelogView() {
    const container = document.getElementById('changelog-list');
    if (!container) return;

    document.querySelectorAll('#change-filter-pills .sub-pill').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-chg-filter') === state.changeFilter);
    });

    const filtered = state.changelog.filter(function (c) {
      if (state.changeFilter === 'unread') return !state.readChanges.has(c.id);
      if (state.changeFilter === 'home') return Boolean(c.is_qidong) || /南通|启东/.test((c.city || '') + (c.district || ''));
      if (state.changeFilter === 'followed') {
        const l = state.leads[c.tender_id];
        return l && l.status && l.status !== 'ignored';
      }
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML =
        '<div class="empty-state-card">' +
          '<h3>当前分类下暂无变更记录</h3>' +
          '<p>当江浙沪各政府采购网发布更正、延期或资格调整公告时，GitHub Actions 巡检会自动在此生成前后对比卡片。</p>' +
        '</div>';
    } else {
      container.innerHTML = filtered.map(function (c) {
        return buildChangelogCardHtml(c, false);
      }).join('');
    }
  }

  function renderSavedView() {
    const listEl = document.getElementById('saved-list');
    const emptyEl = document.getElementById('saved-empty-state');
    const statsEl = document.getElementById('saved-stats-bar');
    if (!listEl || !emptyEl) return;

    const counts = { active: 0, bidding: 0, contacted: 0, starred: 0, ignored: 0 };
    state.tenders.forEach(function (t) {
      const st = (state.leads[t.id] && state.leads[t.id].status) || '';
      if (st && counts[st] !== undefined) {
        counts[st]++;
        if (st !== 'ignored') counts.active++;
      }
    });

    if (statsEl) {
      statsEl.innerHTML =
        '<span class="saved-stat-chip">跟进中总计<strong>' + counts.active + '</strong></span>' +
        '<span class="saved-stat-chip">' + ICONS.edit + '<span>拟投标</span><strong>' + counts.bidding + '</strong></span>' +
        '<span class="saved-stat-chip">' + ICONS.phone + '<span>已联系</span><strong>' + counts.contacted + '</strong></span>';
    }

    document.querySelectorAll('#saved-stage-pills .sub-pill').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-saved-filter') === state.savedFilter);
    });
    document.querySelectorAll('#saved-owner-pills .sub-pill').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-owner-filter') === state.savedOwnerFilter);
    });

    const items = state.tenders.filter(function (t) {
      const lead = state.leads[t.id];
      const st = (lead && lead.status) || '';
      if (!st) return false;
      if (state.savedFilter === 'active' && st === 'ignored') return false;
      if (state.savedFilter !== 'active' && st !== state.savedFilter) return false;

      const owner = (lead && lead.owner) || '';
      if (state.savedOwnerFilter === 'mine') {
        if (owner !== state.currentUser && owner !== 'both') return false;
      } else if (state.savedOwnerFilter === 'partner') {
        if (!owner || owner === state.currentUser) return false;
      } else if (state.savedOwnerFilter === 'unassigned') {
        if (owner) return false;
      }
      return true;
    });

    if (items.length === 0) {
      listEl.innerHTML = '';
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = true;
      listEl.innerHTML = items.map(function (t) {
        return buildTenderCardHtml(t, true);
      }).join('');
    }
  }

  function renderPortalsView() {
    const srcGrid = document.getElementById('crawler-sources-grid');
    const srcText = document.getElementById('sources-summary-text');
    const sources = Array.isArray(state.meta.sources) && state.meta.sources.length
      ? state.meta.sources
      : [
          { name: '南通市公共资源交易平台(含启东)', region: '启东 / 南通全域', url: 'http://ggzyjy.nantong.gov.cn/', status: 'online', count: state.tenders.filter(function (t) { return t.is_nantong; }).length },
          { name: '江苏政府采购网(苏采云)', region: '江苏省13地市及区县', url: 'http://www.ccgp-jiangsu.gov.cn/', status: 'online', count: state.tenders.filter(function (t) { return t.province === '江苏'; }).length },
          { name: '上海政府采购网(政采云)', region: '上海市级及16区', url: 'http://www.zfcg.sh.gov.cn/', status: 'online', count: state.tenders.filter(function (t) { return t.province === '上海'; }).length },
          { name: '浙江政府采购网(政采云)', region: '浙江省11地市及区县', url: 'https://zfcg.czt.zj.gov.cn/', status: 'online', count: state.tenders.filter(function (t) { return t.province === '浙江'; }).length }
        ];

    if (srcText) {
      srcText.textContent = '已接入 ' + sources.length + ' 个省市级核心数据源 · 自动去重与资质结构化解析';
    }
    if (srcGrid) {
      srcGrid.innerHTML = sources.map(function (s) {
        return (
          '<a class="source-item" href="' + escapeHtml(s.url || '#') + '" target="_blank" rel="noopener noreferrer">' +
            '<div class="source-item-left">' +
              '<span class="source-dot"></span>' +
              '<div>' +
                '<div class="source-name">' + escapeHtml(stripEmojis(s.name)) + '</div>' +
                '<div class="source-region">' + escapeHtml(stripEmojis(s.region || '官方直连')) + '</div>' +
              '</div>' +
            '</div>' +
            '<span class="badge badge-region mono">' + (typeof s.count === 'number' ? (s.count + ' 条') : '在线') + ' ↗</span>' +
          '</a>'
        );
      }).join('');
    }

    const dirBox = document.getElementById('portals-groups-container');
    if (!dirBox) return;
    const kw = state.portalKeyword.trim().toLowerCase();

    const groupsHtml = state.portals.map(function (grp) {
      const matchedItems = (grp.items || []).filter(function (it) {
        if (!kw) return true;
        const hay = ((it.name || '') + ' ' + (it.city || '') + ' ' + (it.note || '') + ' ' + grp.group).toLowerCase();
        return hay.indexOf(kw) !== -1;
      });
      if (!matchedItems.length) return '';

      const cards = matchedItems.map(function (it) {
        const isHome = it.priority === 'home' || /启东|南通/.test(it.city || '');
        return (
          '<a class="portal-link-card' + (isHome ? ' is-home-portal' : '') + '" href="' + escapeHtml(it.url) + '" target="_blank" rel="noopener noreferrer">' +
            '<div class="portal-card-top">' +
              '<span class="portal-name">' + escapeHtml(it.name) + ' ↗</span>' +
              '<span class="portal-city-badge">' + escapeHtml(it.city || '官方') + '</span>' +
            '</div>' +
            '<div class="portal-note">' + escapeHtml(it.note || '政府采购与招投标官方门户') + '</div>' +
          '</a>'
        );
      }).join('');

      return (
        '<div class="portal-group-block">' +
          '<h4 class="portal-group-title">' + escapeHtml(grp.group) + '</h4>' +
          '<div class="portal-cards-grid">' + cards + '</div>' +
        '</div>'
      );
    }).filter(Boolean).join('');

    dirBox.innerHTML = groupsHtml || '<div class="empty-state-card"><h3>未匹配到对应城市官网</h3><p>请尝试搜索“启东”、“南通”、“上海”、“苏州”、“浙江”等关键词。</p></div>';
  }

  /* ==========================================================================
     7B. WATCHWORDS SENTINEL, TACTICAL INTEL, .ICS EXPORT, AWARDS & DOC ANALYZER
     ========================================================================== */

  function renderWatchwordsBar() {
    const row = document.getElementById('watchwords-active-row');
    const listEl = document.getElementById('watchwords-list');
    const onlyChk = document.getElementById('toggle-only-watchword');
    if (!row || !listEl) return;

    if (onlyChk) onlyChk.checked = Boolean(state.filters.onlyWatchword);
    if (!state.watchwords.length) {
      row.hidden = true;
      listEl.innerHTML = '';
      if (state.filters.onlyWatchword) {
        state.filters.onlyWatchword = false;
        if (onlyChk) onlyChk.checked = false;
      }
      return;
    }

    row.hidden = false;
    listEl.innerHTML = state.watchwords.map(function (kw) {
      return (
        '<span class="watchword-pill">' +
          '<span>' + escapeHtml(kw) + '</span>' +
          '<button type="button" class="watchword-remove-btn" data-remove-watchword="' + escapeHtml(kw) + '" aria-label="移除盯防词 ' + escapeHtml(kw) + '">×</button>' +
        '</span>'
      );
    }).join('');
  }

  function addWatchword(raw) {
    const kw = String(raw || '').trim();
    if (!kw) return;
    if (state.watchwords.indexOf(kw) !== -1) {
      showToast('盯防词「' + kw + '」已在哨兵列表中', 'amber');
      return;
    }
    if (state.watchwords.length >= 12) {
      showToast('最多支持同时配置 12 个盯防词', 'amber');
      return;
    }
    state.watchwords.push(kw);
    saveWatchwords();
    recomputeAllScores(false);
    renderWatchwordsBar();
    renderTenderListAndInspector();
    showToast('已添加盯防词「' + kw + '」，命中项目已自动加 8 分置顶');
  }

  function removeWatchword(kw) {
    state.watchwords = state.watchwords.filter(function (x) { return x !== kw; });
    saveWatchwords();
    recomputeAllScores(false);
    renderWatchwordsBar();
    renderTenderListAndInspector();
  }

  function buildAttachmentsHtml(t) {
    if (!Array.isArray(t.attachments) || !t.attachments.length) return '';
    const rows = t.attachments.map(function (att) {
      const srcTag = att.source_name
        ? '<span class="att-source-tag">来自：' + escapeHtml(att.source_name) + '</span>'
        : '';
      return (
        '<a class="attachment-link" href="' + escapeHtml(att.url || '#') + '" target="_blank" rel="noopener noreferrer">' +
          '<div class="att-link-main">' +
            '<span>' + escapeHtml(att.name || '采购文件附件') + '</span>' +
            srcTag +
          '</div>' +
          '<span class="attachment-ext">' + escapeHtml(att.ext || 'file') + '</span>' +
        '</a>'
      );
    }).join('');
    return (
      '<div class="tactical-intel-card">' +
        '<div class="tactical-intel-head"><h4>官网直达招标 / 需求文件附件（' + t.attachments.length + ' 份）</h4></div>' +
        '<div class="attachments-list">' + rows + '</div>' +
      '</div>'
    );
  }

  function buildRelatedNoticesHtml(t) {
    if (!Array.isArray(t.related_notices) || !t.related_notices.length) return '';
    const rows = t.related_notices.map(function (n) {
      const attBadge = n.attachments_count > 0
        ? '<span class="att-source-tag is-emerald">含 ' + n.attachments_count + ' 份附件</span>'
        : '';
      return (
        '<a class="related-notice-item" href="' + escapeHtml(n.source_url || '#') + '" target="_blank" rel="noopener noreferrer">' +
          '<div class="related-notice-top">' +
            '<span class="related-notice-source">' + escapeHtml(n.source_name || '官方平台') + '</span>' +
            '<span class="related-notice-meta mono">' + escapeHtml(n.publish_date || '') + ' · ' + escapeHtml(n.notice_type || '相关公告') + '</span>' +
          '</div>' +
          '<div class="related-notice-title">' + escapeHtml(n.title || '查看关联公告原文') + '</div>' +
          '<div class="related-notice-foot">' +
            '<span>预算：' + escapeHtml(n.budget_text || '详见官网正文') + '</span>' +
            attBadge +
          '</div>' +
        '</a>'
      );
    }).join('');
    return (
      '<div class="related-notices-card">' +
        '<div class="tactical-intel-head"><h4>同项目跨平台关联公告（含启东市政府网等原文）</h4></div>' +
        '<div class="related-notices-list">' + rows + '</div>' +
      '</div>'
    );
  }

  function buildTacticalIntelHtml(t) {
    const intel = t.tender_intel;
    if (!intel) return '';
    const flags = Array.isArray(intel.disqualify_flags) ? intel.disqualify_flags : [];
    const hints = Array.isArray(intel.scoring_hints) ? intel.scoring_hints : [];
    const scripts = Array.isArray(intel.call_script) ? intel.call_script : [];
    const fullScriptText = scripts.join('\n');

    return (
      '<div class="tactical-intel-card">' +
        '<div class="tactical-intel-head">' +
          '<h4>' + ICONS.shield + '<span>投标实战锦囊（废标红线 &amp; 致电话术）</span></h4>' +
          (scripts.length
            ? '<button type="button" class="btn-copy-phone" data-copy-script="' + escapeHtml(fullScriptText) + '">复制话术</button>'
            : '') +
        '</div>' +
        (flags.length
          ? '<div class="intel-subsection"><div class="intel-subsection-title is-warn">废标红线 / 关键注意事项</div><ul class="intel-list">' +
              flags.map(function (x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('') +
            '</ul></div>'
          : '') +
        (hints.length
          ? '<div class="intel-subsection"><div class="intel-subsection-title">初创拿分与报价策略</div><ul class="intel-list">' +
              hints.map(function (x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('') +
            '</ul></div>'
          : '') +
        (scripts.length
          ? '<div class="intel-subsection"><div class="intel-subsection-title">首次致电采购人参考话术</div><div class="call-script-box">' +
              scripts.map(function (s, i) { return '<p><strong>' + (i + 1) + '.</strong> ' + escapeHtml(s) + '</p>'; }).join('') +
            '</div></div>'
          : '') +
      '</div>'
    );
  }

  function buildRelatedAwardsHtml(t) {
    if (!Array.isArray(state.awards) || !state.awards.length) return '';
    const pName = (t.purchaser && t.purchaser.name) || '';
    const matches = state.awards.filter(function (aw) {
      if (pName && aw.purchaser && aw.purchaser.indexOf(pName.slice(0, 6)) !== -1) return true;
      if (t.is_qidong && aw.is_qidong) return true;
      if (t.is_nantong && aw.is_nantong && aw.category === t.category) return true;
      return false;
    }).slice(0, 3);
    if (!matches.length) return '';

    const rows = matches.map(function (aw) {
      return (
        '<div class="related-award-row">' +
          '<a href="' + escapeHtml(aw.source_url || '#') + '" target="_blank" rel="noopener noreferrer" style="font-weight:600;color:#0F172A;">' +
            escapeHtml(aw.title) +
          '</a>' +
          '<div class="related-award-meta">' +
            '<span>成交价：<strong class="mono" style="color:#057A55;">' + escapeHtml(aw.win_amount_text || '详见原文') + '</strong></span>' +
            '<span>中标方：' + escapeHtml(aw.winner || '详见原文') + '</span>' +
            '<span class="mono">' + escapeHtml(aw.award_date || '') + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="related-awards-box">' +
        '<div class="intel-subsection-title" style="color:#92400E;margin-bottom:4px;">同区域 / 同类项目历史成交价参考</div>' +
        rows +
      '</div>'
    );
  }

  function formatIcsDate(dateObj) {
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return (
      dateObj.getFullYear() +
      pad(dateObj.getMonth() + 1) +
      pad(dateObj.getDate()) +
      'T' +
      pad(dateObj.getHours()) +
      pad(dateObj.getMinutes()) +
      '00'
    );
  }

  function escapeIcsText(s) {
    return String(s || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function exportTenderIcs(tender) {
    if (!tender) return;
    const mDate = String(tender.deadline_date || '').match(/(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{1,2}):(\d{2}))?/);
    const now = new Date();
    let deadlineDt;
    if (mDate) {
      deadlineDt = new Date(
        Number(mDate[1]),
        Number(mDate[2]) - 1,
        Number(mDate[3]),
        mDate[4] ? Number(mDate[4]) : 9,
        mDate[5] ? Number(mDate[5]) : 30
      );
    } else {
      deadlineDt = new Date(now.getTime() + 7 * 86400000);
      deadlineDt.setHours(9, 30, 0, 0);
    }

    const prepDt = new Date(deadlineDt.getTime() - 2 * 86400000);
    prepDt.setHours(10, 0, 0, 0);
    const stamp = formatIcsDate(now);
    const phoneInfo = (tender.purchaser && tender.purchaser.contact_phone) ? ('联系人电话：' + tender.purchaser.contact_phone) : '';
    const desc = [
      '采购单位：' + ((tender.purchaser && tender.purchaser.name) || '详见公告'),
      '预算：' + (tender.budget_text || '详见正文'),
      phoneInfo,
      '官网链接：' + (tender.source_url || '')
    ].filter(Boolean).join('\n');

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//JZH Software Tender Radar//CN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + tender.id + '-prep@jzh-radar',
      'DTSTAMP:' + stamp,
      'DTSTART:' + formatIcsDate(prepDt),
      'DTEND:' + formatIcsDate(new Date(prepDt.getTime() + 3600000)),
      'SUMMARY:' + escapeIcsText('[标书核查/邮寄] ' + tender.title),
      'DESCRIPTION:' + escapeIcsText('距截标仅剩2天！请核对盖章、报价单及邮寄/CA加密上传。\n' + desc),
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:' + tender.id + '-deadline@jzh-radar',
      'DTSTAMP:' + stamp,
      'DTSTART:' + formatIcsDate(deadlineDt),
      'DTEND:' + formatIcsDate(new Date(deadlineDt.getTime() + 3600000)),
      'SUMMARY:' + escapeIcsText('[投标截止] ' + tender.title),
      'DESCRIPTION:' + escapeIcsText(desc),
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tender.id + '-投标日历提醒.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已生成 .ics 日历文件（含截标前2天检查 + 正式截标提醒）');
  }

  function switchToolsTab(tabName) {
    state.toolsTab = tabName || 'awards';
    document.querySelectorAll('[data-tools-tab]').forEach(function (btn) {
      const active = btn.getAttribute('data-tools-tab') === state.toolsTab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    ['awards', 'analyzer', 'portals'].forEach(function (k) {
      const panel = document.getElementById('tools-panel-' + k);
      if (panel) panel.hidden = k !== state.toolsTab;
    });
  }

  function renderAwardsView() {
    const countEl = document.getElementById('tools-awards-count');
    const summaryEl = document.getElementById('awards-summary-strip');
    const gridEl = document.getElementById('awards-list-container');
    if (countEl) countEl.textContent = String(state.awards.length || 0);
    if (!gridEl) return;

    const kw = (state.awardsKeyword || '').trim().toLowerCase();
    const filtered = state.awards.filter(function (aw) {
      if (state.awardsRegion === 'qidong' && !aw.is_qidong) return false;
      if (state.awardsRegion === 'nantong' && !aw.is_nantong) return false;
      if (state.awardsRegion === 'shzj' && aw.province === '江苏') return false;
      if (kw) {
        const hay = [aw.title, aw.winner, aw.purchaser, aw.region_label, aw.category].join(' ').toLowerCase();
        if (hay.indexOf(kw) === -1) return false;
      }
      return true;
    });

    const priced = filtered.filter(function (a) { return typeof a.win_amount_wan === 'number' && a.win_amount_wan > 0; });
    const avgWan = priced.length
      ? (priced.reduce(function (s, a) { return s + a.win_amount_wan; }, 0) / priced.length).toFixed(1)
      : '--';
    const qdCount = state.awards.filter(function (a) { return a.is_qidong; }).length;

    if (summaryEl) {
      summaryEl.innerHTML =
        '<span class="saved-stat-chip">总情报<strong>' + state.awards.length + '</strong></span>' +
        '<span class="saved-stat-chip">启东本地<strong>' + qdCount + '</strong></span>' +
        '<span class="saved-stat-chip">当前均价<strong class="mono">' + (avgWan === '--' ? '--' : (avgWan + '万')) + '</strong></span>';
    }

    document.querySelectorAll('[data-award-region]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-award-region') === state.awardsRegion);
    });

    if (!filtered.length) {
      gridEl.innerHTML = '<div class="empty-state-card" style="grid-column:1/-1;"><h3>暂无匹配的历史成交记录</h3><p>可切换为「全部地区」或清空搜索词查看启东、南通及沪浙软件中标报价参考。</p></div>';
      return;
    }

    gridEl.innerHTML = filtered.map(function (aw) {
      return (
        '<article class="award-card' + (aw.is_qidong ? ' is-home' : '') + '">' +
          '<div class="award-card-head">' +
            '<span class="badge ' + (aw.is_qidong ? 'badge-qidong' : 'badge-region') + '">' + escapeHtml(aw.region_label || '江浙沪') + '</span>' +
            '<span class="mono">' + escapeHtml(aw.award_date || '') + '</span>' +
          '</div>' +
          '<h3 class="award-card-title">' + escapeHtml(aw.title) + '</h3>' +
          '<div class="award-price-row">' +
            '<span style="font-size:0.76rem;color:#64748B;">中标 / 成交金额</span>' +
            '<span class="award-price-val">' + escapeHtml(aw.win_amount_text || '详见原文') + '</span>' +
          '</div>' +
          '<div class="award-meta-lines">' +
            '<div>中标供应商：<span class="award-winner-name">' + escapeHtml(aw.winner || '详见原文') + '</span></div>' +
            '<div>采购单位：' + escapeHtml(aw.purchaser || '详见原文') + '</div>' +
          '</div>' +
          '<a href="' + escapeHtml(aw.source_url || '#') + '" target="_blank" rel="noopener noreferrer" style="margin-top:auto;font-size:0.8rem;font-weight:600;display:inline-flex;align-items:center;gap:4px;">' +
            '<span>查看官方成交公告</span>' + ICONS.external +
          '</a>' +
        '</article>'
      );
    }).join('');
  }

  // Client-side pure-JS DOCX XML reader using native DecompressionStream('deflate-raw')
  async function parseDocxArrayBuffer(buf) {
    const view = new DataView(buf);
    let offset = 0;
    while (offset + 30 <= view.byteLength) {
      const sig = view.getUint32(offset, true);
      if (sig !== 0x04034b50) break;
      const method = view.getUint16(offset + 8, true);
      const compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameBytes = new Uint8Array(buf, offset + 30, nameLen);
      const fileName = new TextDecoder('utf-8').decode(nameBytes);
      const dataStart = offset + 30 + nameLen + extraLen;
      const dataEnd = dataStart + compSize;
      if (fileName === 'word/document.xml' && compSize > 0 && dataEnd <= view.byteLength) {
        const compBytes = new Uint8Array(buf, dataStart, compSize);
        let xmlBytes = compBytes;
        if (method === 8) {
          if (typeof DecompressionStream === 'undefined') {
            throw new Error('当前浏览器版本暂不支持直接解压 .docx，请打开 Word 复制正文粘贴至下方文本框');
          }
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(compBytes);
          writer.close();
          const outBuf = await new Response(ds.readable).arrayBuffer();
          xmlBytes = new Uint8Array(outBuf);
        }
        const xmlStr = new TextDecoder('utf-8').decode(xmlBytes);
        const xmlDoc = new DOMParser().parseFromString(xmlStr, 'application/xml');
        const paras = [];
        const pNodes = xmlDoc.getElementsByTagName('w:p');
        for (let i = 0; i < pNodes.length; i++) {
          const tNodes = pNodes[i].getElementsByTagName('w:t');
          let line = '';
          for (let j = 0; j < tNodes.length; j++) {
            line += tNodes[j].textContent || '';
          }
          if (line.trim()) paras.push(line.trim());
        }
        return paras.join('\n');
      }
      if (compSize === 0) break;
      offset = dataEnd;
    }
    throw new Error('未在 .docx 文件中解析出有效正文，请直接复制内容粘贴分析');
  }

  function analyzeTenderText(rawText) {
    const text = String(rawText || '').trim();
    const out = document.getElementById('doc-analysis-result');
    if (!out) return;
    if (text.length < 20) {
      showToast('请先选择 .docx / .txt 文件，或粘贴至少 20 个字的招标正文', 'amber');
      return;
    }

    const mBudget = text.match(/(?:预算金额|采购预算|最高限价|控制价)[：:\s（(人民币）)约]*([0-9,.]+)\s*(万元|万|元)/);
    const budgetStr = mBudget ? (mBudget[1] + ' ' + mBudget[2]) : '未显式写明（请查报价表）';
    const mDeadline = text.match(/(?:投标截止时间|响应文件(?:提交|递交)截止时间|截止时间|开标时间)(?:[（(][^）)]{0,24}[）)])?[：:\s至为]*([2][0][2][5-9][-年/.][01]?\d[-月/.][0-3]?\d(?:日)?(?:\s*[0-2]?\d[:：点时][0-5]\d分?)?)/);
    const deadlineStr = mDeadline ? mDeadline[1] : '未识别到明确日期';
    const mPhone = text.match(/(?:0\d{2,3}[-\s]?\d{7,8}|1[3-9]\d{9})/);
    const submitMode = /仅限邮寄|不接收现场/.test(text) ? '仅限邮寄递交（注意提前2~3天寄出）' : (/不见面|苏采云|政采云|电子/.test(text) ? '线上电子化不见面开标' : '见递交章节说明');

    const lines = text.split(/[\n。；]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 6; });
    const redlines = lines.filter(function (s) { return /★|▲|实质性|废标|无效|不接受联合体|不得转包|不得分包|逾期/.test(s); }).slice(0, 8);
    const quals = lines.filter(function (s) { return /中小企业|小微|软著|著作权|ISO|CMMI|业绩|营业执照|本地|价格分|技术分|评分/.test(s); }).slice(0, 8);

    const hasHeavy = /CMMI|涉密|电子与智能化工程专业承包/.test(text);
    const hasSme = /专门面向中小|小微企业/.test(text) && !/非专门面向中小/.test(text);
    const advice = hasHeavy
      ? '检测到可能包含较重专项资质要求，建议先核实是“资格硬门槛（否决项）”还是“仅评分加分项”。'
      : (hasSme
        ? '检测到专门面向中小微企业，大型企业无法参与！初创软件团队可直接准备中小企业声明函与针对性方案冲刺。'
        : '暂未检测到极端重资质门槛，建议重点核查下方废标红线条款，并优先准备系统原型截图与本地快速响应承诺。');

    out.hidden = false;
    out.innerHTML =
      '<div class="analyzer-panel">' +
        '<h3>1. 核心概况速览</h3>' +
        '<div class="analyzer-kv-list">' +
          '<div class="analyzer-kv-row"><span class="analyzer-kv-label">识别预算/限价</span><span class="analyzer-kv-val mono">' + escapeHtml(budgetStr) + '</span></div>' +
          '<div class="analyzer-kv-row"><span class="analyzer-kv-label">响应截止时间</span><span class="analyzer-kv-val mono">' + escapeHtml(deadlineStr) + '</span></div>' +
          '<div class="analyzer-kv-row"><span class="analyzer-kv-label">递交方式</span><span class="analyzer-kv-val">' + escapeHtml(submitMode) + '</span></div>' +
          '<div class="analyzer-kv-row"><span class="analyzer-kv-label">识别联系电话</span><span class="analyzer-kv-val mono">' + escapeHtml(mPhone ? mPhone[0] : '未识别到电话') + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="analyzer-panel is-emerald">' +
        '<h3>2. 初创团队投标判断建议</h3>' +
        '<p style="margin:0;font-size:0.86rem;line-height:1.65;color:#065F46;">' + escapeHtml(advice) + '</p>' +
        '<div style="margin-top:10px;font-size:0.78rem;color:#475569;">共扫描 <strong>' + text.length + '</strong> 字，提取 <strong>' + redlines.length + '</strong> 条红线提示、<strong>' + quals.length + '</strong> 条资质/评分线索。</div>' +
      '</div>' +
      '<div class="analyzer-panel is-warn">' +
        '<h3>3. 废标红线与实质性条款（务必逐条响应）</h3>' +
        (redlines.length
          ? '<ul class="intel-list">' + redlines.map(function (r) { return '<li>' + escapeHtml(r.slice(0, 120)) + '</li>'; }).join('') + '</ul>'
          : '<p style="margin:0;font-size:0.83rem;color:#64748B;">未在文本中检测到 ★/废标/不得转包 等高危关键词，仍请仔细核对封标密封与截止时间要求。</p>') +
      '</div>' +
      '<div class="analyzer-panel">' +
        '<h3>4. 资格门槛与评分权重线索</h3>' +
        (quals.length
          ? '<ul class="intel-list">' + quals.map(function (q) { return '<li>' + escapeHtml(q.slice(0, 120)) + '</li>'; }).join('') + '</ul>'
          : '<p style="margin:0;font-size:0.83rem;color:#64748B;">未匹配到明显评分/资质关键字，请重点关注正文附件中的评审方法表格。</p>') +
      '</div>';
  }

  /* ==========================================================================
     8. CLOUD LIVE FETCH (`./data/tenders.json?t=...`)
     ========================================================================== */

  function syncLatestJson(isManual) {
    const syncBtn = document.getElementById('btn-manual-sync');
    const syncBtn2 = document.getElementById('btn-sync-from-changes');
    const dot = document.getElementById('sync-status-dot');

    if (syncBtn) syncBtn.classList.add('is-loading');
    if (syncBtn2) syncBtn2.classList.add('is-loading');
    if (dot) dot.classList.add('is-syncing');

    const url = './data/tenders.json?t=' + Date.now();

    fetch(url, { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        if (json && Array.isArray(json.tenders)) {
          window.__TENDER_DATA__ = json;
          applyDataset(json);
          if (isManual) {
            showToast('已同步云端最新数据：共 ' + json.tenders.length + ' 条江浙沪标讯记录');
          }
        }
      })
      .catch(function () {
        if (isManual) {
          if (window.location.protocol === 'file:') {
            showToast('当前为本地直接打开模式，已加载本地最新数据包；部署到 GitHub Pages 后支持一键拉取云端更新', 'amber');
          } else {
            showToast('暂未连接到云端 JSON，已保持展示当前缓存标讯数据', 'amber');
          }
        }
      })
      .finally(function () {
        if (syncBtn) syncBtn.classList.remove('is-loading');
        if (syncBtn2) syncBtn2.classList.remove('is-loading');
        if (dot) dot.classList.remove('is-syncing');
      });
  }

  /* ==========================================================================
     9. VIEW NAVIGATION & EVENT DELEGATION
     ========================================================================== */

  function switchView(viewName) {
    if (!viewName) return;
    state.activeView = viewName;

    const views = {
      tenders: document.getElementById('view-tenders'),
      changes: document.getElementById('view-changes'),
      saved: document.getElementById('view-saved'),
      portals: document.getElementById('view-portals')
    };

    Object.keys(views).forEach(function (k) {
      if (views[k]) {
        const active = k === viewName;
        views[k].hidden = !active;
        views[k].classList.toggle('is-active', active);
      }
    });

    document.querySelectorAll('[data-nav-view]').forEach(function (btn) {
      const active = btn.getAttribute('data-nav-view') === viewName;
      btn.classList.toggle('is-active', active);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetAllFilters() {
    state.filters.geo = 'recommended';
    state.filters.keyword = '';
    state.filters.city = 'all';
    state.filters.category = 'all';
    state.filters.barrier = 'all';
    state.filters.sort = 'score_desc';
    state.filters.onlyBiddable = true;
    state.filters.devOnly = false;
    state.filters.onlyWatchword = false;

    const kwInp = document.getElementById('filter-keyword');
    const clearBtn = document.getElementById('btn-clear-search');
    const citySel = document.getElementById('filter-city');
    const catSel = document.getElementById('filter-category');
    const barSel = document.getElementById('filter-barrier');
    const sortSel = document.getElementById('filter-sort');
    const onlyBiddableChk = document.getElementById('toggle-only-biddable');
    const devOnlyChk = document.getElementById('toggle-dev-only');
    const onlyWatchChk = document.getElementById('toggle-only-watchword');

    if (kwInp) kwInp.value = '';
    if (clearBtn) clearBtn.hidden = true;
    if (citySel) citySel.value = 'all';
    if (catSel) catSel.value = 'all';
    if (barSel) barSel.value = 'all';
    if (sortSel) sortSel.value = 'score_desc';
    if (onlyBiddableChk) onlyBiddableChk.checked = true;
    if (devOnlyChk) devOnlyChk.checked = false;
    if (onlyWatchChk) onlyWatchChk.checked = false;

    populateDynamicFilterOptions();
    renderMastheadAndBadges();
    renderGeoCounts();
    renderTenderListAndInspector();
  }

  let eventsBound = false;

  const EYE_OPEN_SVG = '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z" stroke-linejoin="round"/><circle cx="8" cy="8" r="2"/></svg>';
  const EYE_OFF_SVG = '<svg class="svg-ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.2 2.2l11.6 11.6M6.5 6.6A2 2 0 009.4 9.5M4.2 4.9C2.6 6 1.5 8 1.5 8s2.4 4 6.5 4c1.3 0 2.4-.3 3.4-.9M7.2 4.1C7.5 4 7.7 4 8 4c4.1 0 6.5 4 6.5 4s-.8 1.4-2.2 2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function togglePasswordInputVisibility(btn) {
    if (!btn) return;
    const targetId = btn.getAttribute('data-toggle-pwd');
    const inp = targetId ? document.getElementById(targetId) : null;
    if (!inp) return;
    const nextVisible = inp.type === 'password';
    inp.type = nextVisible ? 'text' : 'password';
    btn.classList.toggle('is-visible', nextVisible);
    btn.setAttribute('aria-pressed', nextVisible ? 'true' : 'false');
    btn.innerHTML = nextVisible ? EYE_OFF_SVG : EYE_OPEN_SVG;
  }

  function resetPasswordFieldToggles(container) {
    if (!container) return;
    container.querySelectorAll('[data-toggle-pwd]').forEach(function (btn) {
      const targetId = btn.getAttribute('data-toggle-pwd');
      const inp = targetId ? document.getElementById(targetId) : null;
      if (inp) inp.type = 'password';
      btn.classList.remove('is-visible');
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = EYE_OPEN_SVG;
    });
  }

  function showInlineError(el, msg) {
    if (!el) return;
    if (!msg) {
      el.textContent = '';
      el.hidden = true;
    } else {
      el.textContent = msg;
      el.hidden = false;
    }
  }

  function openPwdModal() {
    const backdrop = document.getElementById('pwd-modal-backdrop');
    const form = document.getElementById('pwd-form');
    const errEl = document.getElementById('pwd-error');
    const userEl = document.getElementById('pwd-modal-username');
    if (!backdrop) return;
    if (form) form.reset();
    resetPasswordFieldToggles(backdrop);
    showInlineError(errEl, '');
    if (userEl) userEl.textContent = state.currentUser || '--';
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    const curInp = document.getElementById('pwd-current');
    if (curInp) {
      setTimeout(function () { curInp.focus(); }, 20);
    }
  }

  function closePwdModal() {
    const backdrop = document.getElementById('pwd-modal-backdrop');
    const form = document.getElementById('pwd-form');
    const errEl = document.getElementById('pwd-error');
    if (!backdrop || backdrop.hidden) return;
    backdrop.hidden = true;
    if (form) form.reset();
    resetPasswordFieldToggles(backdrop);
    showInlineError(errEl, '');
    const detailBackdrop = document.getElementById('detail-modal-backdrop');
    if (!detailBackdrop || detailBackdrop.hidden) {
      document.body.style.overflow = '';
    }
  }

  function enterAuthenticatedApp(session, showDefaultPwdHint) {
    if (!session || !session.username) return;
    state.currentUser = session.username;

    const userNameEl = document.getElementById('current-user-name');
    const modalUserEl = document.getElementById('pwd-modal-username');
    if (userNameEl) userNameEl.textContent = session.username;
    if (modalUserEl) modalUserEl.textContent = session.username;

    loadPersistedState();

    const authGate = document.getElementById('auth-gate');
    const appShell = document.getElementById('app-shell');
    if (authGate) authGate.hidden = true;
    if (appShell) appShell.hidden = false;
    document.body.classList.remove('auth-locked');

    switchView('tenders');
    resetAllFilters();

    if (window.__TENDER_DATA__ && Array.isArray(window.__TENDER_DATA__.tenders)) {
      applyDataset(window.__TENDER_DATA__);
    } else {
      const loadingEl = document.getElementById('tender-loading-state');
      if (loadingEl) loadingEl.hidden = false;
    }

    syncLatestJson(false);

    const loadingEl = document.getElementById('tender-loading-state');
    if (loadingEl) loadingEl.hidden = true;

    // 异步连接 Cloudflare D1 云端协作与偏好同步
    if (window.JZHAuth && window.JZHAuth.isCloudMode()) {
      updateCloudPill('syncing', '同步中');
      syncCloudCollabState(false);
    } else {
      updateCloudPill('offline', '离线模式');
    }

    const isDefault = Boolean(session.isDefaultPassword) ||
      (!session.cloud && window.JZHAuth && window.JZHAuth.isUsingDefaultPassword(session.username));
    if (showDefaultPwdHint && isDefault) {
      setTimeout(function () {
        showToast('当前账号正在使用初始密码，建议点击顶部「修改密码」及时更新（全设备生效）', 'amber');
      }, 650);
    }
  }

  function lockToAuthGate(toastMessage) {
    if (window.JZHAuth) {
      window.JZHAuth.logout();
    }
    closeDetailSheet();
    closePwdModal();

    state.currentUser = null;
    state.cloudMode = false;
    state.cloudSyncing = false;
    if (state.prefsSyncTimer) {
      clearTimeout(state.prefsSyncTimer);
      state.prefsSyncTimer = null;
    }
    updateCloudPill('offline', '离线模式');
    state.leads = {};
    state.readChanges = new Set();
    state.expandedCardQuals = new Set();
    state.selectedTenderId = null;
    state.tenders = [];
    state.changelog = [];

    const tenderListEl = document.getElementById('tender-list');
    if (tenderListEl) tenderListEl.innerHTML = '';

    const appShell = document.getElementById('app-shell');
    const authGate = document.getElementById('auth-gate');
    if (appShell) appShell.hidden = true;
    if (authGate) authGate.hidden = false;
    document.body.classList.add('auth-locked');
    document.body.style.overflow = '';

    const pwdInp = document.getElementById('login-password');
    const errEl = document.getElementById('login-error');
    if (pwdInp) pwdInp.value = '';
    resetPasswordFieldToggles(authGate);
    showInlineError(errEl, '');

    const userInp = document.getElementById('login-username');
    if (userInp) {
      setTimeout(function () { userInp.focus(); }, 30);
    }

    if (toastMessage) {
      showToast(toastMessage);
    }
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!window.JZHAuth) return;
        const userInp = document.getElementById('login-username');
        const pwdInp = document.getElementById('login-password');
        const remInp = document.getElementById('login-remember');
        const errEl = document.getElementById('login-error');
        const submitBtn = document.getElementById('btn-login-submit');
        const submitSpan = submitBtn ? submitBtn.querySelector('span') : null;

        if (submitBtn) submitBtn.disabled = true;
        if (submitSpan) submitSpan.textContent = '验证中...';

        let res;
        try {
          res = await window.JZHAuth.loginAsync(
            userInp ? userInp.value : '',
            pwdInp ? pwdInp.value : '',
            remInp ? remInp.checked : true
          );
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitSpan) submitSpan.textContent = '登录进入商情终端';
        }

        if (!res || !res.ok) {
          showInlineError(errEl, (res && res.error) || '登录失败，请重试');
          if (pwdInp) {
            pwdInp.value = '';
            pwdInp.focus();
          }
          return;
        }
        showInlineError(errEl, '');
        if (pwdInp) pwdInp.value = '';
        enterAuthenticatedApp(res, true);
        if (res.fallbackOffline) {
          showToast('当前离线验证进入：' + res.username + '（恢复联网后自动同步协作）', 'amber');
        } else {
          showToast('云端登录成功，欢迎回来：' + res.username);
        }
      });
    }

    const btnOpenPwd = document.getElementById('btn-open-pwd-modal');
    const btnClosePwd = document.getElementById('btn-close-pwd-modal');
    const btnCancelPwd = document.getElementById('btn-cancel-pwd-modal');
    const pwdBackdrop = document.getElementById('pwd-modal-backdrop');
    const pwdForm = document.getElementById('pwd-form');
    const btnLogout = document.getElementById('btn-logout');

    if (btnOpenPwd) btnOpenPwd.addEventListener('click', openPwdModal);
    if (btnClosePwd) btnClosePwd.addEventListener('click', closePwdModal);
    if (btnCancelPwd) btnCancelPwd.addEventListener('click', closePwdModal);
    if (pwdBackdrop) {
      pwdBackdrop.addEventListener('click', function (e) {
        if (e.target === pwdBackdrop) closePwdModal();
      });
    }
    if (pwdForm) {
      pwdForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!window.JZHAuth || !state.currentUser) return;
        const curInp = document.getElementById('pwd-current');
        const newInp = document.getElementById('pwd-new');
        const confirmInp = document.getElementById('pwd-confirm');
        const errEl = document.getElementById('pwd-error');
        const saveBtn = document.getElementById('btn-submit-pwd');

        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = '同步保存中...';
        }
        let res;
        try {
          res = await window.JZHAuth.changePasswordAsync(
            state.currentUser,
            curInp ? curInp.value : '',
            newInp ? newInp.value : '',
            confirmInp ? confirmInp.value : ''
          );
        } finally {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = '保存新密码';
          }
        }
        if (!res || !res.ok) {
          showInlineError(errEl, (res && res.error) || '修改密码失败');
          return;
        }
        closePwdModal();
        showToast(res.cloud
          ? '密码已同步至云端！手机与电脑全部设备立即生效'
          : '密码修改成功（当前离线模式，仅本机生效）');
      });
    }
    if (btnLogout) {
      btnLogout.addEventListener('click', function () {
        lockToAuthGate('已安全退出登录');
      });
    }

    const cloudPill = document.getElementById('cloud-sync-pill');
    if (cloudPill) {
      cloudPill.addEventListener('click', function () {
        if (window.JZHAuth && window.JZHAuth.isCloudMode()) {
          syncCloudCollabState(true);
        } else {
          showToast('当前为离线模式，退出后重新联网登录即可开启云端协作', 'amber');
        }
      });
    }

    const btnRefreshCollab = document.getElementById('btn-refresh-collab');
    if (btnRefreshCollab) {
      btnRefreshCollab.addEventListener('click', function () {
        syncCloudCollabState(true);
      });
    }

    const btnResetLocalAuth = document.getElementById('btn-reset-local-auth');
    if (btnResetLocalAuth) {
      btnResetLocalAuth.addEventListener('click', function () {
        if (window.JZHAuth && typeof window.JZHAuth.resetLocalOverrides === 'function') {
          window.JZHAuth.resetLocalOverrides();
        }
        const errEl = document.getElementById('login-error');
        showInlineError(errEl, '');
        showToast('已清除本机旧密码缓存，可使用云端密码或初始密码登录');
      });
    }

    const btnToggleCal = document.getElementById('btn-toggle-calibrator');
    const calDrawer = document.getElementById('calibrator-drawer');
    const calLabel = document.getElementById('calibrator-toggle-label');

    if (btnToggleCal && calDrawer) {
      btnToggleCal.addEventListener('click', function () {
        const nextOpen = calDrawer.hidden;
        calDrawer.hidden = !nextOpen;
        btnToggleCal.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        if (calLabel) calLabel.textContent = nextOpen ? '收起校准面板' : '校准资质与预算';
        try { localStorage.setItem(scopedStorageKey(STORAGE_KEYS.CALIBRATOR_OPEN), nextOpen ? '1' : '0'); } catch (_) {}
      });
    }

    const certGrid = document.getElementById('cert-checkbox-grid');
    if (certGrid) {
      certGrid.addEventListener('change', function (e) {
        const inp = e.target;
        if (inp && inp.name === 'cert') {
          state.profile.certs[inp.value] = inp.checked;
          saveProfile();
          recomputeAllScores(true);
          renderAll();
        }
      });
    }

    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const preset = btn.getAttribute('data-preset');
        if (preset === 'qidong_startup') {
          state.profile.certs = { license: true, ca_account: false, soft_copyright: false, iso: false, high_tech: false, cmmi: false };
          state.profile.budgetMode = 'startup_50';
          showToast('已重置为启东初创默认画像（具备基础营业执照 · 目标预算≤50万）');
        } else if (preset === 'natural_person') {
          state.profile.certs = { license: false, ca_account: false, soft_copyright: false, iso: false, high_tech: false, cmmi: false };
          showToast('已切换为个人无执照排摸模式');
        } else if (preset === 'ready_ca_soft') {
          state.profile.certs = { license: true, ca_account: true, soft_copyright: true, iso: false, high_tech: false, cmmi: false };
          showToast('已模拟办妥政采CA及软件著作权后的匹配得分');
        }
        saveProfile();
        recomputeAllScores(true);
        renderAll();
      });
    });

    document.querySelectorAll('[data-budget-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const mode = btn.getAttribute('data-budget-mode');
        if (BUDGET_MODE_LABELS[mode]) {
          state.profile.budgetMode = mode;
          saveProfile();
          recomputeAllScores(true);
          renderAll();
        }
      });
    });

    document.querySelectorAll('.geo-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filters.geo = btn.getAttribute('data-geo') || 'recommended';
        renderGeoCounts();
        renderTenderListAndInspector();
      });
    });

    const kwInp = document.getElementById('filter-keyword');
    const clearSearchBtn = document.getElementById('btn-clear-search');
    if (kwInp) {
      kwInp.addEventListener('input', function () {
        state.filters.keyword = kwInp.value;
        if (clearSearchBtn) clearSearchBtn.hidden = kwInp.value.length === 0;
        renderTenderListAndInspector();
      });
    }
    if (clearSearchBtn && kwInp) {
      clearSearchBtn.addEventListener('click', function () {
        kwInp.value = '';
        state.filters.keyword = '';
        clearSearchBtn.hidden = true;
        renderTenderListAndInspector();
        kwInp.focus();
      });
    }

    ['city', 'category', 'barrier', 'sort'].forEach(function (field) {
      const sel = document.getElementById('filter-' + field);
      if (sel) {
        sel.addEventListener('change', function () {
          state.filters[field] = sel.value;
          renderTenderListAndInspector();
        });
      }
    });

    const onlyBiddableChk = document.getElementById('toggle-only-biddable');
    if (onlyBiddableChk) {
      onlyBiddableChk.addEventListener('change', function () {
        state.filters.onlyBiddable = onlyBiddableChk.checked;
        populateDynamicFilterOptions();
        renderMastheadAndBadges();
        renderGeoCounts();
        renderTenderListAndInspector();
      });
    }

    const devOnlyChk = document.getElementById('toggle-dev-only');
    if (devOnlyChk) {
      devOnlyChk.addEventListener('change', function () {
        state.filters.devOnly = devOnlyChk.checked;
        renderGeoCounts();
        renderTenderListAndInspector();
      });
    }

    const hideIgnoredChk = document.getElementById('toggle-hide-ignored');
    if (hideIgnoredChk) {
      hideIgnoredChk.addEventListener('change', function () {
        state.filters.hideIgnored = hideIgnoredChk.checked;
        renderGeoCounts();
        renderTenderListAndInspector();
      });
    }

    const resetBtn = document.getElementById('btn-reset-filters');
    const emptyResetBtn = document.getElementById('btn-empty-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    if (emptyResetBtn) emptyResetBtn.addEventListener('click', resetAllFilters);

    const syncBtn = document.getElementById('btn-manual-sync');
    const syncBtn2 = document.getElementById('btn-sync-from-changes');
    if (syncBtn) syncBtn.addEventListener('click', function () { syncLatestJson(true); });
    if (syncBtn2) syncBtn2.addEventListener('click', function () { syncLatestJson(true); });

    const btnInlineDiffs = document.getElementById('btn-toggle-inline-diffs');
    const inlineDiffsDrawer = document.getElementById('inline-diffs-drawer');
    if (btnInlineDiffs && inlineDiffsDrawer) {
      btnInlineDiffs.addEventListener('click', function () {
        const nextOpen = inlineDiffsDrawer.hidden;
        inlineDiffsDrawer.hidden = !nextOpen;
        btnInlineDiffs.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      });
    }

    const btnMarkAllRead = document.getElementById('btn-mark-all-read');
    if (btnMarkAllRead) {
      btnMarkAllRead.addEventListener('click', function () {
        state.changelog.forEach(function (c) { state.readChanges.add(c.id); });
        saveReadChanges();
        renderMastheadAndBadges();
        renderInlineChangeStrip();
        renderChangelogView();
        showToast('已将全部变更公告标为已读');
      });
    }

    const portalSearch = document.getElementById('portal-search-input');
    if (portalSearch) {
      portalSearch.addEventListener('input', function () {
        state.portalKeyword = portalSearch.value;
        renderPortalsView();
      });
    }

    const awardsSearch = document.getElementById('awards-search-input');
    if (awardsSearch) {
      awardsSearch.addEventListener('input', function () {
        state.awardsKeyword = awardsSearch.value;
        renderAwardsView();
      });
    }

    const watchInput = document.getElementById('watchword-input');
    const btnAddWatch = document.getElementById('btn-add-watchword');
    if (btnAddWatch && watchInput) {
      btnAddWatch.addEventListener('click', function () {
        addWatchword(watchInput.value);
        watchInput.value = '';
      });
      watchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          addWatchword(watchInput.value);
          watchInput.value = '';
        }
      });
    }

    const onlyWatchChk = document.getElementById('toggle-only-watchword');
    if (onlyWatchChk) {
      onlyWatchChk.addEventListener('change', function () {
        state.filters.onlyWatchword = onlyWatchChk.checked;
        renderTenderListAndInspector();
      });
    }

    const docFileInput = document.getElementById('doc-file-input');
    const docStatus = document.getElementById('doc-file-status');
    const docPaste = document.getElementById('doc-paste-input');
    if (docFileInput) {
      docFileInput.addEventListener('change', function () {
        const f = docFileInput.files && docFileInput.files[0];
        if (!f) return;
        if (docStatus) docStatus.textContent = '正在本地读取：' + f.name + '...';
        const lowerName = f.name.toLowerCase();
        if (lowerName.endsWith('.docx')) {
          f.arrayBuffer().then(parseDocxArrayBuffer).then(function (txt) {
            if (docPaste) docPaste.value = txt;
            if (docStatus) docStatus.textContent = '已解析：' + f.name + '（' + txt.length + ' 字）';
            analyzeTenderText(txt);
          }).catch(function (err) {
            if (docStatus) docStatus.textContent = '解析失败：' + (err && err.message ? err.message : '请改用复制粘贴');
            showToast((err && err.message) || '文件解析失败，请复制正文粘贴', 'amber');
          });
        } else {
          f.text().then(function (txt) {
            if (docPaste) docPaste.value = txt;
            if (docStatus) docStatus.textContent = '已读取：' + f.name + '（' + txt.length + ' 字）';
            analyzeTenderText(txt);
          }).catch(function () {
            if (docStatus) docStatus.textContent = '读取失败，请直接复制粘贴正文';
          });
        }
      });
    }

    const btnAnalyzeDoc = document.getElementById('btn-analyze-doc');
    if (btnAnalyzeDoc && docPaste) {
      btnAnalyzeDoc.addEventListener('click', function () {
        analyzeTenderText(docPaste.value);
      });
    }

    const btnClearDoc = document.getElementById('btn-clear-doc');
    if (btnClearDoc) {
      btnClearDoc.addEventListener('click', function () {
        if (docPaste) docPaste.value = '';
        if (docFileInput) docFileInput.value = '';
        if (docStatus) docStatus.textContent = '未选择文件（也支持直接粘贴正文）';
        const out = document.getElementById('doc-analysis-result');
        if (out) { out.hidden = true; out.innerHTML = ''; }
      });
    }

    const closeSheetBtn = document.getElementById('btn-close-sheet');
    const backdrop = document.getElementById('detail-modal-backdrop');
    if (closeSheetBtn) closeSheetBtn.addEventListener('click', closeDetailSheet);
    if (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) closeDetailSheet();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        const pwdBackdropEl = document.getElementById('pwd-modal-backdrop');
        if (pwdBackdropEl && !pwdBackdropEl.hidden) {
          closePwdModal();
        } else {
          closeDetailSheet();
        }
      }
    });

    document.addEventListener('click', function (e) {
      const togglePwdBtn = e.target.closest('[data-toggle-pwd]');
      if (togglePwdBtn) {
        togglePasswordInputVisibility(togglePwdBtn);
        return;
      }

      const showHistBtn = e.target.closest('[data-show-historical]');
      if (showHistBtn) {
        state.filters.onlyBiddable = false;
        const chk = document.getElementById('toggle-only-biddable');
        if (chk) chk.checked = false;
        populateDynamicFilterOptions();
        renderMastheadAndBadges();
        renderGeoCounts();
        renderTenderListAndInspector();
        showToast('已为您展开历史已截止与结果公示记录');
        return;
      }

      const navBtn = e.target.closest('[data-nav-view]');
      if (navBtn) {
        switchView(navBtn.getAttribute('data-nav-view'));
        return;
      }

      const jumpBtn = e.target.closest('[data-jump-view]');
      if (jumpBtn) {
        switchView(jumpBtn.getAttribute('data-jump-view'));
        return;
      }

      const kpiBtn = e.target.closest('[data-kpi-action]');
      if (kpiBtn) {
        const act = kpiBtn.getAttribute('data-kpi-action');
        if (act === 'changes') {
          switchView('changes');
        } else {
          switchView('tenders');
          resetAllFilters();
          if (act === 'qidong_nantong') state.filters.geo = 'nantong';
          else if (act === 'low_barrier') {
            state.filters.barrier = 'low_only';
            const bs = document.getElementById('filter-barrier');
            if (bs) bs.value = 'low_only';
          } else if (act === 'today_new') {
            state.filters.geo = 'today_changed';
          }
          renderGeoCounts();
          renderTenderListAndInspector();
        }
        return;
      }

      const qualToggle = e.target.closest('[data-toggle-qual]');
      if (qualToggle) {
        const tid = qualToggle.getAttribute('data-toggle-qual');
        const panel = qualToggle.parentElement.querySelector('[data-qual-panel]');
        const isOpen = state.expandedCardQuals.has(tid);
        if (isOpen) state.expandedCardQuals.delete(tid);
        else state.expandedCardQuals.add(tid);
        qualToggle.setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
        if (panel) panel.hidden = isOpen;
        return;
      }

      const openDetailBtn = e.target.closest('[data-open-detail]');
      if (openDetailBtn) {
        openTenderDetail(openDetailBtn.getAttribute('data-open-detail'));
        return;
      }

      const inspectChgBtn = e.target.closest('[data-inspect-from-chg]');
      if (inspectChgBtn) {
        const cid = inspectChgBtn.getAttribute('data-chg-id');
        const tid = inspectChgBtn.getAttribute('data-inspect-from-chg');
        if (cid) {
          state.readChanges.add(cid);
          saveReadChanges();
          renderMastheadAndBadges();
          renderInlineChangeStrip();
          renderChangelogView();
        }
        openTenderDetail(tid);
        return;
      }

      const toggleReadBtn = e.target.closest('[data-toggle-read-chg]');
      if (toggleReadBtn) {
        const cid = toggleReadBtn.getAttribute('data-toggle-read-chg');
        if (state.readChanges.has(cid)) state.readChanges.delete(cid);
        else state.readChanges.add(cid);
        saveReadChanges();
        renderMastheadAndBadges();
        renderInlineChangeStrip();
        renderChangelogView();
        return;
      }

      const chgFilterBtn = e.target.closest('[data-chg-filter]');
      if (chgFilterBtn) {
        state.changeFilter = chgFilterBtn.getAttribute('data-chg-filter');
        renderChangelogView();
        return;
      }

      const savedFilterBtn = e.target.closest('[data-saved-filter]');
      if (savedFilterBtn) {
        state.savedFilter = savedFilterBtn.getAttribute('data-saved-filter');
        renderSavedView();
        return;
      }

      const ownerFilterBtn = e.target.closest('[data-owner-filter]');
      if (ownerFilterBtn) {
        state.savedOwnerFilter = ownerFilterBtn.getAttribute('data-owner-filter') || 'all';
        renderSavedView();
        return;
      }

      const copyPhoneBtn = e.target.closest('[data-copy-phone]');
      if (copyPhoneBtn) {
        copyToClipboard(
          copyPhoneBtn.getAttribute('data-copy-phone'),
          copyPhoneBtn.getAttribute('data-copy-label') || '电话号码'
        );
        return;
      }

      const copyScriptBtn = e.target.closest('[data-copy-script]');
      if (copyScriptBtn) {
        copyToClipboard(copyScriptBtn.getAttribute('data-copy-script'), '首次致电参考话术');
        return;
      }

      const exportIcsBtn = e.target.closest('[data-export-ics]');
      if (exportIcsBtn) {
        const tid = exportIcsBtn.getAttribute('data-export-ics');
        const found = state.tenders.find(function (x) { return x.id === tid; });
        exportTenderIcs(found);
        return;
      }

      const quickWatchBtn = e.target.closest('[data-quick-watchword]');
      if (quickWatchBtn) {
        addWatchword(quickWatchBtn.getAttribute('data-quick-watchword'));
        return;
      }

      const remWatchBtn = e.target.closest('[data-remove-watchword]');
      if (remWatchBtn) {
        removeWatchword(remWatchBtn.getAttribute('data-remove-watchword'));
        return;
      }

      const toolsTabBtn = e.target.closest('[data-tools-tab]');
      if (toolsTabBtn) {
        switchToolsTab(toolsTabBtn.getAttribute('data-tools-tab'));
        return;
      }

      const awardRegionBtn = e.target.closest('[data-award-region]');
      if (awardRegionBtn) {
        state.awardsRegion = awardRegionBtn.getAttribute('data-award-region') || 'all';
        renderAwardsView();
        return;
      }

      const saveNoteBtn = e.target.closest('[data-save-note]');
      if (saveNoteBtn) {
        const tid = saveNoteBtn.getAttribute('data-save-note');
        const container = saveNoteBtn.closest('.lead-note-box');
        const inp = container ? container.querySelector('[data-note-input]') : null;
        if (tid && inp) {
          const cur = Object.assign({ status: 'starred', owner: '', note: '' }, state.leads[tid] || {});
          if (!cur.status) cur.status = 'starred';
          cur.note = inp.value.trim();
          cur.updatedBy = state.currentUser || '';
          cur.updatedAt = new Date().toISOString();
          state.leads[tid] = cur;
          saveLeads();
          pushLeadToCloud(tid, cur);
          renderMastheadAndBadges();
          renderTenderListAndInspector();
          renderSavedView();
          if (!document.getElementById('detail-modal-backdrop').hidden && state.selectedTenderId === tid) {
            const t = state.tenders.find(function (x) { return x.id === tid; });
            document.getElementById('detail-sheet-body').innerHTML = buildDetailContentHtml(t, true);
          }
          showToast(state.cloudMode ? '已保存并同步至云端（队友立即可见）' : '已保存跟进备忘（本地暂存）');
        }
        return;
      }
    });

    document.addEventListener('change', function (e) {
      const ownerSel = e.target.closest('[data-owner-select]');
      if (ownerSel) {
        const tid = ownerSel.getAttribute('data-owner-select');
        const nextOwner = ownerSel.value || '';
        const cur = Object.assign({ status: '', owner: '', note: '' }, state.leads[tid] || {});
        if (nextOwner && !cur.status) cur.status = 'starred';
        cur.owner = nextOwner;
        if (!cur.status && !cur.owner && !cur.note) {
          delete state.leads[tid];
          saveLeads();
          pushLeadToCloud(tid, null);
        } else {
          cur.updatedBy = state.currentUser || '';
          cur.updatedAt = new Date().toISOString();
          state.leads[tid] = cur;
          saveLeads();
          pushLeadToCloud(tid, cur);
        }
        renderMastheadAndBadges();
        renderTenderListAndInspector();
        renderSavedView();
        showToast(nextOwner ? ('已指派给：' + LEAD_OWNER_META[nextOwner].short) : '已取消负责人指派');
        return;
      }

      const sel = e.target.closest('[data-lead-select]');
      if (!sel) return;
      const tid = sel.getAttribute('data-lead-select');
      const nextStatus = sel.value;
      const cur = Object.assign({ status: '', owner: '', note: '' }, state.leads[tid] || {});

      if (!nextStatus && !cur.note && !cur.owner) {
        delete state.leads[tid];
        saveLeads();
        pushLeadToCloud(tid, null);
      } else {
        cur.status = nextStatus;
        cur.updatedBy = state.currentUser || '';
        cur.updatedAt = new Date().toISOString();
        state.leads[tid] = cur;
        saveLeads();
        pushLeadToCloud(tid, cur);
      }
      renderMastheadAndBadges();
      renderGeoCounts();
      renderTenderListAndInspector();
      renderSavedView();

      if (nextStatus) {
        showToast('已标记为「' + LEAD_STATUS_META[nextStatus].short + '」' + (state.cloudMode ? '（已同步云端）' : ''));
      }
    });
  }

  /* ==========================================================================
     10. BOOTSTRAP
     ========================================================================== */

  function init() {
    bindEvents();

    // Register lightweight PWA Service Worker on HTTPS / localhost only
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }

    const session = window.JZHAuth ? window.JZHAuth.getSession() : null;
    if (session) {
      enterAuthenticatedApp(session, false);
    } else {
      const authGate = document.getElementById('auth-gate');
      const appShell = document.getElementById('app-shell');
      if (authGate) authGate.hidden = false;
      if (appShell) appShell.hidden = true;
      document.body.classList.add('auth-locked');
      const userInp = document.getElementById('login-username');
      if (userInp) userInp.focus();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
