/* ==========================================================================
   ARKNIGHTS DAILY TERMINAL — 静态数据
   任务名称与印章/奖励数值整理自 PRTS《任务列表》：
   https://prts.wiki/w/任务列表
   本工具只截取覆盖全部印章奖励所需的核心任务，保留官方原名与原始数值。
   ========================================================================== */
(function () {
  'use strict';

  var ICONS = {
    lmd: 'assets/icons/lmd.webp',
    orundum: 'assets/icons/orundum.webp',
    record: 'assets/icons/record.webp',
    recordLow: 'assets/icons/record-low.webp',
    recordMid: 'assets/icons/record-mid.webp',
    recordHigh: 'assets/icons/record-high.webp',
    recruit: 'assets/icons/recruit.webp',
    stamp: 'assets/icons/stamp.webp',
    stampWhite: 'assets/icons/stamp-white.webp',
    originite: 'assets/icons/originite.webp',
    sanity: 'assets/icons/sanity.webp',
    credit: 'assets/icons/credit.webp',
    gold: 'assets/icons/gold.webp',
    purchase: 'assets/icons/purchase.webp',
    permitFast: 'assets/icons/permit-fast.webp',
    carbon: 'assets/icons/carbon.webp',
    furniture: 'assets/icons/furniture.webp',
    proxyCard: 'assets/icons/proxy-card.webp',
    qualification: 'assets/icons/qualification.webp',
    skill1: 'assets/icons/skill1.webp',
    sanityPotion: 'assets/icons/sanity-potion.webp',
    module: 'assets/icons/module.webp'
  };

  var ITEMS = {
    lmd: { name: '龙门币', icon: ICONS.lmd },
    orundum: { name: '合成玉', icon: ICONS.orundum },
    record: { name: '基础作战记录', icon: ICONS.record },
    recordLow: { name: '初级作战记录', icon: ICONS.recordLow },
    recordMid: { name: '中级作战记录', icon: ICONS.recordMid },
    recordHigh: { name: '高级作战记录', icon: ICONS.recordHigh },
    recruit: { name: '招聘许可', icon: ICONS.recruit },
    permitFast: { name: '加急许可', icon: ICONS.permitFast },
    carbon: { name: '碳', icon: ICONS.carbon },
    purchase: { name: '采购凭证', icon: ICONS.purchase },
    furniture: { name: '家具零件', icon: ICONS.furniture },
    proxyCard: { name: '常态事务代理卡', icon: ICONS.proxyCard },
    gold: { name: '赤金', icon: ICONS.gold },
    qualification: { name: '资质凭证', icon: ICONS.qualification },
    skill1: { name: '技巧概要·卷1', icon: ICONS.skill1 },
    sanityPotion: { name: '应急理智浓缩液', icon: ICONS.sanityPotion },
    module: { name: '模组数据块', icon: ICONS.module }
  };

  /* 日常任务：15 项，印章合计 22（与 PRTS 日常奖励上限一致） */
  var DAILY_TASKS = [
    { id: 'd_run2',  name: '通关任意关卡 2 次',                         stamp: 1, cat: '作战', en: 'COMBAT' },
    { id: 'd_run4',  name: '通关任意关卡 4 次',                         stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'd_run8',  name: '通关任意关卡 8 次',                         stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'd_boss3', name: '在主线关卡中击败 3 次敌方领袖',              stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'd_kill300', name: '累计击败任意 300 名敌兵',                  stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'd_upgrade', name: '进行 1 次干员强化',                        stamp: 1, cat: '养成', en: 'DEVELOP' },
    { id: 'd_recruit1', name: '完成 1 次公开招募',                       stamp: 1, cat: '招募', en: 'RECRUIT' },
    { id: 'd_recruit3', name: '完成 3 次公开招募',                       stamp: 2, cat: '招募', en: 'RECRUIT' },
    { id: 'd_credit_get', name: '从信用商店收取 1 次信用',               stamp: 1, cat: '采购', en: 'STORE' },
    { id: 'd_credit_buy', name: '在信用商店中购买任意商品 1 次',        stamp: 1, cat: '采购', en: 'STORE' },
    { id: 'd_trust10', name: '在基建内与干员进行 10 次增加信赖的互动',  stamp: 1, cat: '基建', en: 'BASE' },
    { id: 'd_manufacture', name: '累计收取 1 次制造站的制造产物',       stamp: 1, cat: '基建', en: 'BASE' },
    { id: 'd_order20', name: '完成 20 笔订单',                           stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'd_dorm10', name: '让 10 名干员在宿舍中恢复心情',              stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'd_visit', name: '访问 1 次好友的基建',                        stamp: 1, cat: '社交', en: 'SOCIAL' }
  ];

  /* 周常任务：16 项，印章合计 26（与 PRTS 周常奖励上限一致） */
  var WEEKLY_TASKS = [
    { id: 'w_run10',  name: '通关任意关卡 10 次',                        stamp: 1, cat: '作战', en: 'COMBAT' },
    { id: 'w_run30',  name: '通关任意关卡 30 次',                        stamp: 1, cat: '作战', en: 'COMBAT' },
    { id: 'w_run50',  name: '通关任意关卡 50 次',                        stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'w_run100', name: '通关任意关卡 100 次',                       stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'w_boss5',  name: '在主线关卡中击败 5 次敌方领袖',             stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'w_kill2000', name: '累计击败任意 2000 名敌兵',                stamp: 1, cat: '作战', en: 'COMBAT' },
    { id: 'w_kill4000', name: '累计击败任意 4000 名敌兵',                stamp: 2, cat: '作战', en: 'COMBAT' },
    { id: 'w_friend5', name: '使用好友助战干员完成任意关卡 5 次',       stamp: 1, cat: '社交', en: 'SOCIAL' },
    { id: 'w_upgrade5', name: '进行 5 次干员强化',                       stamp: 1, cat: '养成', en: 'DEVELOP' },
    { id: 'w_recruit10', name: '完成 10 次公开招募',                     stamp: 2, cat: '招募', en: 'RECRUIT' },
    { id: 'w_trust60', name: '在基建内与干员进行 60 次增加信赖的互动',  stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'w_manufacture20', name: '累计收取 20 次制造站的制造产物',    stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'w_order30', name: '完成 30 笔订单',                           stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'w_order80', name: '完成 80 笔订单',                           stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'w_dorm40', name: '让 40 名干员在宿舍中恢复心情',              stamp: 2, cat: '基建', en: 'BASE' },
    { id: 'w_visit5', name: '访问 5 次好友的基建',                       stamp: 1, cat: '社交', en: 'SOCIAL' }
  ];

  /* 里程碑数值来自 PRTS 奖励表；threshold 为累计印章需求。
     周六/周日第 11 枚印章的奖励与工作日不同，保留官方差异。 */
  var DAILY_REWARDS = [
    { threshold: 1,  items: [{ id: 'lmd', qty: 500 }] },
    { threshold: 3,  items: [{ id: 'record', qty: 3 }] },
    { threshold: 5,  items: [{ id: 'lmd', qty: 1000 }, { id: 'skill1', qty: 2 }] },
    { threshold: 7,  items: [{ id: 'recruit', qty: 1 }, { id: 'record', qty: 5 }] },
    { threshold: 9,  items: [{ id: 'lmd', qty: 2000 }, { id: 'carbon', qty: 3 }] },
    { threshold: 11, items: [{ id: 'permitFast', qty: 1 }, { id: 'recordLow', qty: 5 }],
                     weekendItems: [{ id: 'recruit', qty: 1 }, { id: 'recordLow', qty: 5 }] },
    { threshold: 13, items: [{ id: 'orundum', qty: 100 }] },
    { threshold: 16, items: [{ id: 'purchase', qty: 5 }, { id: 'furniture', qty: 60 }] },
    { threshold: 19, items: [{ id: 'proxyCard', qty: 1 }] },
    { threshold: 22, items: [{ id: 'lmd', qty: 6000 }, { id: 'recordMid', qty: 6 }] }
  ];

  var WEEKLY_REWARDS = [
    { threshold: 1,  items: [{ id: 'lmd', qty: 1000 }, { id: 'record', qty: 4 }] },
    { threshold: 3,  items: [{ id: 'gold', qty: 4 }, { id: 'recruit', qty: 2 }] },
    { threshold: 5,  items: [{ id: 'lmd', qty: 2000 }, { id: 'furniture', qty: 50 }] },
    { threshold: 7,  items: [{ id: 'recordLow', qty: 4 }, { id: 'skill1', qty: 5 }] },
    { threshold: 9,  items: [{ id: 'lmd', qty: 4000 }, { id: 'recruit', qty: 3 }] },
    { threshold: 11, items: [{ id: 'sanityPotion', qty: 1 }, { id: 'gold', qty: 10 }] },
    { threshold: 13, items: [{ id: 'lmd', qty: 6000 }, { id: 'recruit', qty: 5 }] },
    { threshold: 15, items: [{ id: 'recordHigh', qty: 4 }, { id: 'furniture', qty: 200 }] },
    { threshold: 17, items: [{ id: 'orundum', qty: 500 }] },
    { threshold: 19, items: [{ id: 'purchase', qty: 30 }, { id: 'qualification', qty: 20 }] },
    { threshold: 21, items: [{ id: 'sanityPotion', qty: 1 }, { id: 'recordMid', qty: 4 }] },
    { threshold: 23, items: [{ id: 'module', qty: 1 }] },
    { threshold: 26, items: [{ id: 'lmd', qty: 10000 }, { id: 'recordHigh', qty: 5 }] }
  ];

  var QUOTES = {
    terminal: [
      '博士，您工作辛苦了。',
      '罗德岛全舰正处于通常航行状态。博士，整理下航程信息吧？',
      '博士，您还有许多事情需要处理。现在还不能休息哦。'
    ],
    attendance: [
      '欢迎回家，博士！',
      '虽然这可能是我一厢情愿的想法，但我希望罗德岛能成为大家的第二个故乡……'
    ],
    records: [
      '作为罗德岛的领导者我还有很多不成熟的地方，希望您能更多地为我指明前进的方向。',
      '我们失去了很多才走到今天。有时候我会问自己，这一切真的值得么……？'
    ],
    complete: '辛苦了，博士。今天的日常已经全部完成。'
  };

  var BOOT_LOGS = [
    'PRTS CORE ........................ OK',
    'ORIGINIUM ENGINE ................. OK',
    'RHODES ISLAND / CRUISING STATUS .. OK',
    'NEURAL TRANSMITTER ............... LINK',
    'RELEASE NEUROTRANSMITTER ......... 74%',
    'CONNECTION ESTABLISHED ........... 100%'
  ];

  window.AK_DATA = {
    meta: {
      source: 'PRTS',
      sourceUrl: 'https://prts.wiki/w/%E4%BB%BB%E5%8A%A1%E5%88%97%E8%A1%A8',
      sourceLabel: 'PRTS《任务列表》',
      snapshot: '2026-12-01',
      snapshotLabel: '2026.12.01',
      officialDaily: 29,
      officialWeekly: 32,
      officialDailyStamps: 39,
      officialWeeklyStamps: 51,
      biliUrl: 'https://www.bilibili.com/video/BV1pPiMBJEaK/',
      biliLabel: '【明日方舟】「追迹日落以西」活动UI/交互/动效记录',
      biliBv: 'BV1pPiMBJEaK'
    },
    icons: ICONS,
    items: ITEMS,
    dailyTasks: DAILY_TASKS,
    weeklyTasks: WEEKLY_TASKS,
    rewards: { daily: DAILY_REWARDS, weekly: WEEKLY_REWARDS },
    quotes: QUOTES,
    bootLogs: BOOT_LOGS,
    dailyMax: 22,
    weeklyMax: 26
  };
})();
