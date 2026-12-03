/* ==========================================================================
   MASTERY FALLBACK DATA
   The normal flow fetches an operator page from PRTS and parses it live.
   This sample is bundled so the planner can be demonstrated offline.
   Source: PRTS「银灰」 https://prts.wiki/w/银灰
   ========================================================================== */
(function () {
  'use strict';
  window.MASTERY_DATA = {
    sample: {
      name: '银灰',
      pageName: '银灰',
      charId: 'char_172_svrash',
      isAlter: false,
      formLabel: '本体',
      en: 'SilverAsh',
      rarity: 6,
      profession: '近卫',
      branch: '领主',
      avatar: 'assets/operators/silverash.webp',
      avatarResolved: true,
      avatarRemote: true,
      skills: ['强力击·γ型', '雪境生存法则', '真银斩'],
      materials: {
        '0': {
          '1': [
            { name: '技巧概要·卷3', qty: 6 },
            { name: '异铁块', qty: 4 },
            { name: '糖组', qty: 4 }
          ],
          '2': [
            { name: '技巧概要·卷3', qty: 12 },
            { name: '白马醇', qty: 4 },
            { name: '酮阵列', qty: 8 }
          ],
          '3': [
            { name: '技巧概要·卷3', qty: 15 },
            { name: 'D32钢', qty: 6 },
            { name: '白马醇', qty: 7 }
          ]
        },
        '1': {
          '1': [
            { name: '技巧概要·卷3', qty: 6 },
            { name: '酮阵列', qty: 4 },
            { name: '聚酸酯组', qty: 6 }
          ],
          '2': [
            { name: '技巧概要·卷3', qty: 12 },
            { name: '三水锰矿', qty: 4 },
            { name: '改量装置', qty: 5 }
          ],
          '3': [
            { name: '技巧概要·卷3', qty: 15 },
            { name: 'D32钢', qty: 6 },
            { name: '糖聚块', qty: 6 }
          ]
        },
        '2': {
          '1': [
            { name: '技巧概要·卷3', qty: 6 },
            { name: '改量装置', qty: 3 },
            { name: '异铁组', qty: 4 }
          ],
          '2': [
            { name: '技巧概要·卷3', qty: 12 },
            { name: '五水研磨石', qty: 4 },
            { name: '白马醇', qty: 9 }
          ],
          '3': [
            { name: '技巧概要·卷3', qty: 15 },
            { name: '双极纳米片', qty: 6 },
            { name: '糖聚块', qty: 5 }
          ]
        }
      }
    },
    source: 'PRTS 干员页 · 技能升级材料',
    sourceUrl: 'https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88'
  };
})();
