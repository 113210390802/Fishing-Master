"use strict";
/* ===== 目标！钓鱼大师：挑战世界篇 · 游戏核心数据 ===== */

/* 稀有度 */
const RARITY = {
  T:   { name: "遗物", color: "#8a9aa0" },
  N:   { name: "普通", color: "#5eb85e" },
  R:   { name: "稀有", color: "#4f9cf9" },
  SR:  { name: "史诗", color: "#a569f0" },
  SSR: { name: "传说", color: "#f5a623" },
};

/* 鱼竿(索引即等级)：endurance 为本竿可用耐力，reelForce 为每秒收线消耗的鱼力。 */
const RODS = [
  { name: "竹制溪流竿",       price: 0,     desc: "轻巧柔韧，适合溪流小鱼。", endurance: 100,  reelForce: 7,  waitCut: 0,    biteMs: 0,   breakRes: 1.00 },
  { name: "碳纤路亚竿",       price: 450,   desc: "更省力的碳布竿身，适合中型鱼。等待 −8%，提竿窗口 +0.1s。", endurance: 200,  reelForce: 12, waitCut: 0.08, biteMs: 100, breakRes: 1.18 },
  { name: "亚马逊重型雷强竿", price: 1800,  desc: "重型腰力支撑长时间搏鱼。等待 −15%，提竿窗口 +0.2s。", endurance: 420,  reelForce: 17, waitCut: 0.15, biteMs: 200, breakRes: 1.38 },
  { name: "远洋深海船钓竿",   price: 6500,  desc: "强化支撑，挑战深水巨物。等待 −22%，提竿窗口 +0.3s。", endurance: 850,  reelForce: 22, waitCut: 0.22, biteMs: 300, breakRes: 1.60 },
  { name: "世界名人·龙宫神竿", price: 22000, desc: "充足耐力应对终极大鱼。等待 −28%，提竿窗口 +0.4s。", endurance: 1600, reelForce: 27, waitCut: 0.28, biteMs: 400, breakRes: 1.90 },
];

/* 钓线：按顺序购买，提升抗拉能力；线色会显示在实际钓线上。 */
const LINES = [
  { name: "溪流尼龙线", price: 0, breakRes: 1.00, screenColor: "rgba(235,246,238,0.84)", desc: "柔软易抛的入门单丝线，适合溪流小鱼。" },
  { name: "耐磨氟碳线", price: 260, breakRes: 1.08, screenColor: "rgba(164,226,220,0.92)", desc: "低反光耐磨，轻度提升抗拉强度。" },
  { name: "多股 PE 编织线", price: 950, breakRes: 1.18, screenColor: "rgba(241,211,133,0.94)", desc: "细径高强度编织线，应对更有冲劲的鱼。" },
  { name: "深海加强 PE", price: 3600, breakRes: 1.32, screenColor: "rgba(141,218,224,0.96)", desc: "强化编织结构，降低大鱼冲刺时的断线风险。" },
  { name: "世界大师·幻彩线", price: 12500, breakRes: 1.48, screenColor: "rgba(247,198,119,0.98)", desc: "远投级高强 PE，强韧线体泛着暖金微光。" },
];

/* 对口鱼饵(购买后永久解锁进饵盒，可在水边随时自由切换以针对不同洲的稀有红鱼!) */
const BAITS = [
  { id: "worm",   name: "红蚯蚓",       emoji: "🪱", price: 0,    desc: "万能天然基础饵，淡水与近岸常见鱼通吃。",               fx: { rgb: "238, 126, 108", core: "#ffe6dc", kind: "scent" } },
  { id: "shrimp", name: "活南极磷虾",   emoji: "🦐", price: 350,  desc: "鲜甜海味！腔棘鱼、湄公巨鲶、巨口鲨与乌贼龙虾最爱。",   fx: { rgb: "102, 232, 248", core: "#e4fcff", kind: "plankton" } },
  { id: "frog",   name: "雷蛙拟饵",     emoji: "🐸", price: 1200, desc: "水面系泳姿逼真！巨骨舌鱼、黄金河虎、鳄雀鳝与狗鱼最爱。", fx: { rgb: "98, 232, 138",  core: "#dcffe8", kind: "ripple" } },
  { id: "meat",   name: "特制鲜肉块",   emoji: "🥩", price: 3200, desc: "浓烈血腥诱惑！尼斯湖怪鱼、红肚食人鱼、大白鲨最爱。",   fx: { rgb: "238, 78, 88",   core: "#ffd0cc", kind: "chum" } },
  { id: "lure",   name: "大师幻彩路亚", emoji: "✨", price: 8500, desc: "折射七彩炫光！蓝枪鱼、樱鳟王、黄金神鲷与深渊魔神鱼最爱。", fx: { rgb: "255, 202, 122", core: "#fff7dc", kind: "prism" } },
];

/* CS:GO 风格外观稀有度与磨损品相体系 */
const SKIN_TIERS = {
  blue:   { id: "blue",   name: "军规级",     color: "#4b69ff", weight: 52,  refund: 3000 },
  purple: { id: "purple", name: "受限级",     color: "#8847ff", weight: 26,  refund: 6000 },
  pink:   { id: "pink",   name: "保密级",     color: "#d32ce6", weight: 13,  refund: 12000 },
  red:    { id: "red",    name: "隐秘级",     color: "#eb4b4b", weight: 6.2, refund: 24000 },
  gold:   { id: "gold",   name: "★ 极其罕见", color: "#ffd700", weight: 2.8, refund: 60000 },
};
const CASE_PRICE_SINGLE = 12000;
const CASE_PRICE_TEN = 108000;

function wearInfo(w) {
  const v = Math.max(0, Math.min(0.9999, Number.isFinite(w) ? w : 0.12));
  if (v < 0.07) return { code: "FN", name: "崭新出厂", color: "#4be88a", value: v };
  if (v < 0.15) return { code: "MW", name: "略有磨损", color: "#9ee84b", value: v };
  if (v < 0.38) return { code: "FT", name: "久经沙场", color: "#f2cc4b", value: v };
  if (v < 0.45) return { code: "WW", name: "破损不堪", color: "#f28c3c", value: v };
  return { code: "BS", name: "战痕累累", color: "#e8544b", value: v };
}

/* 磨损品相对特效强度的统一映射：破损不堪(>=0.38)与战痕累累(>=0.45)完全关闭特效，其余三档逐档递减 */
function wearFxScale(w) {
  const v = Math.max(0, Math.min(0.9999, Number.isFinite(w) ? w : 0.12));
  if (v >= 0.38) return 0;
  if (v < 0.07) return 1;
  if (v < 0.15) return 0.72;
  return 0.42;
}

/* 钓手外观皮肤（纯外观装饰，消耗后期金币，零额外包体积；自由混搭不绑套装） */
const SKINS = {
  rod: [
    { id: "default",       name: "经典碳素涂装",   tier: "blue",   price: 0,      swatch: "#2e4c46", accent: "#aeb5b4", desc: "按当前鱼竿等级自动呈现原厂碳布色泽。" },
    { id: "sakura",        name: "樱吹雪·珠光漆",  tier: "blue",   price: 18000,  swatch: "#e8a8bc", accent: "#f5d49a", blank: 0xe6a8bc, grip: 0x3a262e, dark: 0x482c36, metal: 0xf4c8ba, ring: 0xf7d898, roughness: 0.24, metalness: 0.45, desc: "五瓣立体樱花护手与粉白珠光竿身，配玫瑰金纺车轮。" },
    { id: "cobalt",        name: "深海钴蓝·钛金",  tier: "purple", price: 45000,  swatch: "#245ea8", accent: "#6bd0f5", blank: 0x1e5599, grip: 0x162230, dark: 0x192d46, metal: 0xcbe0f0, ring: 0x62cbf5, roughness: 0.22, metalness: 0.68, desc: "双翼钛金散热鳍配三道悬浮电蓝光环，远洋竞技风范。" },
    { id: "obsidian_gold", name: "曜石烫金·大师",  tier: "pink",   price: 120000, swatch: "#23211e", accent: "#ecc464", blank: 0x1a1a1f, grip: 0x161310, dark: 0x241f18, metal: 0xe8c166, ring: 0xf8db80, roughness: 0.20, metalness: 0.74, desc: "六齿鎏金皇冠护手与螺旋金丝光带，配八面体金钻尾饰。" },
    { id: "jade_palace",   name: "龙宫翡翠·琉璃",  tier: "pink",   price: 260000, swatch: "#1d7a66", accent: "#74f0d2", blank: 0x1c7560, grip: 0x1a2c27, dark: 0x133e35, metal: 0xe8cb78, ring: 0x6ef0ce, roughness: 0.20, metalness: 0.56, desc: "双层太极翡翠玉环与公转琉璃灵珠，温润通透。" },
    { id: "crimson_boss",  name: "绯红霸主·红鱼",  tier: "red",    price: 500000, swatch: "#a82822", accent: "#f2b85c", blank: 0xa42420, grip: 0x261614, dark: 0x3b1412, metal: 0xf0ba5c, ring: 0xff6e4a, roughness: 0.22, metalness: 0.64, desc: "四刃赤红战翼与熔岩脉冲核心，专为悬赏巨物打造。" },
    { id: "doppler_p2",    name: "多普勒·星云粉",  tier: "red",    price: 0, crateOnly: true, finish: "doppler", swatch: "#c838a8", accent: "#ff72d8", blank: 0x7c1f74, grip: 0x1c1424, dark: 0x2a1230, metal: 0xf0a6e4, ring: 0xff68d0, roughness: 0.14, metalness: 0.82, desc: "开箱限定：深紫与星云粉流动金属涂装，随角度流转迷幻星辉。" },
    { id: "case_hardened", name: "表面淬火·锻钢",  tier: "red",    price: 0, crateOnly: true, finish: "hardened", swatch: "#3d78d8", accent: "#e8b44c", blank: 0x4a76c8, grip: 0x1c1c20, dark: 0x262830, metal: 0xdcb464, ring: 0x5ea2ff, roughness: 0.16, metalness: 0.86, desc: "开箱限定：高温淬火蓝金紫斑纹，极低概率开出稀有「蓝顶」模板。" },
    { id: "fade",          name: "渐变之色·虹彩",  tier: "red",    price: 0, crateOnly: true, finish: "fade", swatch: "#ff6ea0", accent: "#ffd452", blank: 0xe66890, grip: 0x1d1b22, dark: 0x26202c, metal: 0xf6cf74, ring: 0xff82b0, roughness: 0.12, metalness: 0.86, desc: "开箱限定：紫→粉→橙→金全竿身虹彩渐变，附带随机渐变度（80%–100%）。" },
    { id: "gem_ruby",      name: "★ 红宝石·棱镜",  tier: "gold",   price: 0, crateOnly: true, finish: "gem", swatch: "#d9162a", accent: "#ff6678", blank: 0xc81028, grip: 0x240c10, dark: 0x3c0a12, metal: 0xff5a6e, ring: 0xff3b52, roughness: 0.08, metalness: 0.90, desc: "★ 极其罕见：血红宝石通透镜面竿身，配多面体红晶棱镜护手与炽红星芒。" },
    { id: "gem_sapphire",  name: "★ 蓝宝石·棱镜",  tier: "gold",   price: 0, crateOnly: true, finish: "gem", swatch: "#1446e0", accent: "#5ea8ff", blank: 0x1240d6, grip: 0x0c1428, dark: 0x0c1c42, metal: 0x62b0ff, ring: 0x3b9eff, roughness: 0.08, metalness: 0.90, desc: "★ 极其罕见：电光蓝宝石镜面竿身，配多面体蓝晶棱镜护手与星蓝流光。" },
    { id: "gem_emerald",   name: "★ 绿宝石·棱镜",  tier: "gold",   price: 0, crateOnly: true, finish: "gem", swatch: "#10b868", accent: "#64ffbe", blank: 0x0ea860, grip: 0x0c2218, dark: 0x0c3422, metal: 0x5effb8, ring: 0x2ef09c, roughness: 0.08, metalness: 0.90, desc: "★ 极其罕见：祖母绿宝石通透竿身，配多面体绿晶棱镜护手与翡翠星尘。" },
  ],
  glove: [
    { id: "default",        name: "经典棕皮手套",    tier: "blue",   price: 0,      swatch: "#7b5a42", accent: "#56635b", tint: null,      desc: "经典耐磨棕皮钓手手套与深灰布料袖口。" },
    { id: "frost",          name: "极地霜白手套",    tier: "blue",   price: 15000,  swatch: "#d6e2ec", accent: "#9fb5c7", tint: "#d8e6f2", lift: 0.34, sat: 0.25, desc: "冰海远征款银白防寒手套，冰晶菱格压花。" },
    { id: "stealth",        name: "暗夜战术手套",    tier: "purple", price: 40000,  swatch: "#2f353d", accent: "#36f0c0", tint: "#4a525d", lift: -0.16, sat: 0.15, desc: "炭黑凯夫拉碳纤维蜂窝网格，配荧光青战术缝线。" },
    { id: "navy",           name: "远洋海军手套",    tier: "purple", price: 85000,  swatch: "#3b699e", accent: "#f2c96b", tint: "#4f82bd", lift: 0.04, sat: 0.65, desc: "深海船钓队海军蓝皮革，象牙白护指配双金袖章。" },
    { id: "crimson",        name: "绯红战手套",      tier: "pink",   price: 180000, swatch: "#a83c34", accent: "#f5be58", tint: "#c84f45", lift: 0.05, sat: 0.72, desc: "红鱼狩猎俱乐部荣誉绯红手套，金鳞龙纹与战甲尖刺。" },
    { id: "champagne",      name: "香槟金大师手",    tier: "pink",   price: 360000, swatch: "#d8b464", accent: "#fff3c4", tint: "#e6c36c", lift: 0.16, sat: 0.70, desc: "世界钓鱼大师定制香槟金菱格压花手套，尊贵典藏。" },
    { id: "sport_hedge",    name: "★ 翡翠迷宫·运动", tier: "gold",   price: 0, crateOnly: true, swatch: "#28c866", accent: "#f2f5f7", tint: "#28c866", desc: "★ 开箱限定：荧光翡翠绿透气网格配纯白拼接与防滑指节护垫。" },
    { id: "sport_omega",    name: "★ 欧米茄金黑·运动",tier: "gold",  price: 0, crateOnly: true, swatch: "#f5c420", accent: "#22262b", tint: "#f5c420", desc: "★ 开箱限定：碳黑凯夫拉底衬撞色亮赛黄护垫与斜切运动条纹。" },
    { id: "sport_slingshot",name: "★ 猩红弹弓·运动", tier: "gold",   price: 0, crateOnly: true, swatch: "#e03028", accent: "#f0e8d8", tint: "#e03028", desc: "★ 开箱限定：竞速猩红手背配奶油米白滚边与炭黑指节块。" },
    { id: "sport_pandora",  name: "★ 潘多拉星云·运动",tier: "gold",  price: 0, crateOnly: true, swatch: "#6a32d6", accent: "#b87cff", tint: "#6a32d6", desc: "★ 开箱限定：电紫星云六角网格、曜石黑护指与紫罗兰霓虹斜纹。" },
    { id: "sport_vice",     name: "★ 迈阿密霓虹·运动",tier: "gold",  price: 0, crateOnly: true, swatch: "#ff4da6", accent: "#2ce8f5", tint: "#ff4da6", desc: "★ 开箱限定：电光粉红与霓虹青蓝撞色拼接，配炭黑指节装甲与魔术贴腕带。" },
  ],
  float: [
    { id: "default",       name: "经典红白浮漂", tier: "blue",   price: 0,      swatch: "#d94432", accent: "#fffcf0", body: ["#d4cbb4", "#fffcf0", "#9c927a"], band1: "#d94432", band2: "#f2cf78", segs: ["#ff4633", "#ffe159", "#55f29b", "#ff5938", "#ff3b28"], desc: "经典高辨识度红白漆面芦苇漂。" },
    { id: "sakura",        name: "樱花夜光漂",   tier: "blue",   price: 12000,  swatch: "#f28cb1", accent: "#ffe8f0", body: ["#e4b8c8", "#fff5f9", "#b37c91"], band1: "#f06292", band2: "#ffe082", segs: ["#ff80ab", "#fff176", "#ff80ab", "#f48fb1", "#ff4081"], desc: "五瓣樱花水面浮托配夜光顶灯，咬钩亮粉提醒。" },
    { id: "cyber_blue",    name: "深海荧光蓝漂", tier: "blue",   price: 35000,  swatch: "#29b6f6", accent: "#80f8ff", body: ["#46789c", "#d8f6ff", "#1f4763"], band1: "#00bcd4", band2: "#80f8ff", segs: ["#00e5ff", "#84ffff", "#29b6f6", "#00e5ff", "#18ffff"], desc: "菱形科技浮标配全息扫描环，阴雨浓雾水域格外醒目。" },
    { id: "imperial_gold", name: "黄金皇冠漂",   tier: "purple", price: 95000,  swatch: "#e8b948", accent: "#fff3b8", body: ["#b88928", "#fff3bd", "#7d5916"], band1: "#e65100", band2: "#ffd54f", segs: ["#ffd54f", "#ffab00", "#fff59d", "#ffca28", "#ff8f00"], desc: "三尖黄金皇冠浮座配旋转十字金芒星光。" },
    { id: "dragon_jade",   name: "龙宫碧玉漂",   tier: "purple", price: 200000, swatch: "#26a69a", accent: "#a7ffeb", body: ["#2a7a6c", "#d8fff5", "#174f45"], band1: "#00bfa5", band2: "#f5d67b", segs: ["#64ffda", "#ffd54f", "#1de9b6", "#a7ffeb", "#00e676"], desc: "翡翠宝葫芦浮身配卷云金翼与悬浮青金灵珠。" },
  ],
};
function skinById(slot, id) {
  const list = SKINS[slot] || [];
  return list.find((s) => s.id === id) || list[0];
}

/* 稀有度基础权重(按已解锁最高鱼饵等级 0..4) */
const RARITY_W = [
  { N: 62, R: 26, SR: 9,  SSR: 3 },
  { N: 56, R: 29, SR: 11, SSR: 4 },
  { N: 50, R: 31, SR: 13, SSR: 6 },
  { N: 45, R: 32, SR: 15, SSR: 8 },
  { N: 40, R: 33, SR: 17, SSR: 10 },
];

/* 七大世界巡回钓场 (致敬《目标！钓鱼大师：挑战世界篇》全球赛区与隐藏龙宫)
 * mapX / mapY: 世界航线大地图百分比坐标 */
const LOCATIONS = [
  {
    id: "shimanto", name: "日本·四万十川", short: "四万十川", region: "东亚起点", flag: "🇯🇵",
    emoji: "🌸", price: 0, scene: "shimanto", mapX: 81, mapY: 28,
    desc: "以四万十川为起点的清流、河口与日本近海组合钓区，收藏 50 种水域生灵。",
    collectionScope: "日本清流 · 河口 · 近海",
    weathers: ["sunny", "sunny", "rain", "fog"],
  },
  {
    id: "mekong", name: "东南亚·湄公大河", short: "湄公大河", region: "亚洲巡回", flag: "🌏",
    emoji: "🛶", price: 600, scene: "mekong", mapX: 68, mapY: 52,
    desc: "湄公河与东南亚热带河湖组成的游戏钓区，浅湾小鱼与深潭巨鲶各有偏好。",
    collectionScope: "东南亚热带河湖",
    weathers: ["sunny", "rain", "rain", "fog"],
  },
  {
    id: "amazon", name: "南美·亚马逊秘境", short: "亚马逊河", region: "南美雨林", flag: "🇧🇷",
    emoji: "🌴", price: 2400, scene: "amazon", mapX: 31, mapY: 64,
    desc: "巨木藤蔓与王莲交织的翡翠洪流，黄金河虎与巨骨舌鱼在此称霸。",
    collectionScope: "南美雨林河湖",
    weathers: ["sunny", "rain", "storm", "fog"],
  },
  {
    id: "lochness", name: "欧洲·尼斯湖古堡", short: "尼斯湖", region: "英伦高地", flag: "🇬🇧",
    emoji: "🏰", price: 6000, scene: "lochness", mapX: 47, mapY: 24,
    desc: "以古堡湖区为起点，组合欧洲冷水河湖与北大西洋沿岸鱼类；深潭保留水怪传说。",
    collectionScope: "欧洲冷水河湖 · 北大西洋沿岸",
    weathers: ["fog", "fog", "rain", "storm", "sunny"],
  },
  {
    id: "hawaii", name: "北美·夏威夷碧海", short: "夏威夷", region: "太平洋群岛", flag: "🇺🇸",
    emoji: "🏝️", price: 13000, scene: "hawaii", mapX: 14, mapY: 46,
    desc: "火山椰影映衬着琉璃珊瑚礁，外海断层是蓝枪鱼与白鲨王的猎场。",
    collectionScope: "夏威夷珊瑚礁 · 太平洋外海",
    weathers: ["sunny", "sunny", "rain", "storm", "fog"],
  },
  {
    id: "capetown", name: "非洲·开普敦深洋", short: "开普敦", region: "好望角海沟", flag: "🇿🇦",
    emoji: "🗼", price: 25000, scene: "capetown", mapX: 52, mapY: 80,
    desc: "两洋交汇的怒涛与灯塔夜色，深渊海沟藏着三亿年前的活化石腔棘鱼。",
    collectionScope: "南非海岸 · 两洋深水",
    weathers: ["sunny", "storm", "storm", "fog", "rain"],
  },
  {
    id: "ryugu", name: "幻境·海底龙宫", short: "海底龙宫", region: "终局神域", flag: "🐉",
    emoji: "🏯", price: 50000, scene: "ryugu", mapX: 85, mapY: 72,
    desc: "唯有世界名手方能踏足的珊瑚琉璃宫阙，黄金神鲷与魔神鱼在此镇守！",
    collectionScope: "深海奇鱼 · 龙宫幻想生物",
    weathers: ["sunny", "fog", "storm", "rain"],
  },
];

/* 天气:rareMul 稀有权重乘子 biteMul 咬钩等待乘子 winMul 咬钩窗口乘子 wMul 重量乘子 drainMul 收线消耗乘子 */
const WEATHERS = {
  sunny: { name: "晴朗", emoji: "☀️", rareMul: 1,    biteMul: 1,    winMul: 1,    wMul: 1,    drainMul: 1,    desc: "风平浪静，适合熟悉各地鱼情。" },
  rain:  { name: "阵雨", emoji: "🌧️", rareMul: 1.5,  biteMul: 0.96, winMul: 1,    wMul: 1.05, drainMul: 1,    desc: "雨水增氧鱼口大开！史诗/传说概率 +50%。" },
  storm: { name: "雷暴", emoji: "⛈️", rareMul: 1.85, biteMul: 0.72, winMul: 0.88, wMul: 1.1,  drainMul: 1.12, desc: "巨浪翻涌！传说与红鱼 Boss 概率暴涨，但控竿更难！" },
  fog:   { name: "浓雾", emoji: "🌫️", rareMul: 0.9,  biteMul: 1.05, winMul: 1.1,  wMul: 1.25, drainMul: 0.98, desc: "迷雾藏巨物！鱼体重量 +25%，水怪级大鱼偏爱雾境。" },
};

/* 一次性天气切换卡（金币购买，消耗 1 张立即切换当前天气并持续 6 竿） */
const WEATHER_CARDS = [
  { id: "sunny", name: "晴空切换卡", emoji: "☀️", price: 600,  casts: 6, desc: "消耗 1 张：立即切换为晴朗（持续 6 竿），控竿更稳。" },
  { id: "rain",  name: "唤雨切换卡", emoji: "🌧️", price: 1800, casts: 6, desc: "消耗 1 张：立即切换为阵雨（持续 6 竿），史诗/传说概率 +50%。" },
  { id: "fog",   name: "召雾切换卡", emoji: "🌫️", price: 2400, casts: 6, desc: "消耗 1 张：立即切换为浓雾（持续 6 竿），鱼体重量 +25%。" },
  { id: "storm", name: "雷暴切换卡", emoji: "⛈️", price: 4200, casts: 6, desc: "消耗 1 张：立即切换为雷暴（持续 6 竿），史诗/传说 +85% 且咬钩加快！" },
];

/* 远投深水区:力度阈值与加成 */
const DEEP_POWER = 0.72;
const DEEP_RARE_MUL = 1.55;

/* 双体力拔河对抗参数(按稀有度; BOSS 为各赛区招牌红鱼强化档) */
const FIGHT = {
  T:    { strength: 18,  load: 0.10, fishV: 0.25, dart: 0.55, dartMin: 0.35, biteMs: 1500 },
  N:    { strength: 26,  load: 0.20, fishV: 0.50, dart: 0.40, dartMin: 0.22, biteMs: 1300 },
  R:    { strength: 42,  load: 0.28, fishV: 0.60, dart: 0.35, dartMin: 0.16, biteMs: 1150 },
  SR:   { strength: 62,  load: 0.40, fishV: 0.74, dart: 0.32, dartMin: 0.13, biteMs: 1000 },
  SSR:  { strength: 86,  load: 0.54, fishV: 0.88, dart: 0.34, dartMin: 0.10, biteMs: 900 },
  BOSS: { strength: 110, load: 0.66, fishV: 0.92, dart: 0.36, dartMin: 0.09, biteMs: 880 },
};

// Gameplay motion profiles: species change the rhythm as well as the illustration.
const FISH_MOTION = {
  cruise: { label: "巡游摆尾", speed: 1, burst: 1, endurance: 1, interval: 1.5, tail: 0.045, swimRate: 5, depth: 0.12, leap: false },
  dash: { label: "横向疾冲", speed: 1.30, burst: 1.35, endurance: 1.15, interval: 1.30, tail: 0.04, swimRate: 8, depth: 0.20, leap: false },
  dive: { label: "沉底拉扯", speed: 0.76, burst: 1.22, endurance: 1.28, interval: 1.9, tail: 0.04, swimRate: 3.5, depth: 0.45, leap: false },
  leap: { label: "跃水洗鳃", speed: 1.14, burst: 1.25, endurance: 1.06, interval: 1.65, tail: 0.065, swimRate: 6, depth: 0.08, leap: true },
};
function fishMotionProfile(item) {
  if (FISH_MOTION[item?.motion]) return FISH_MOTION[item.motion];
  const id = item?.id;
  if (["trout", "sakura_king", "huchen", "dorado", "mahimahi", "marlin", "arowana"].includes(id)) return FISH_MOTION.leap;
  if (["tuna", "gt", "barracuda", "pike", "piranha", "greatwhite"].includes(id)) return FISH_MOTION.dash;
  if (["yellow", "redtail", "mekong_cat", "sturgeon", "coelacanth", "mola", "gar", "pirarucu"].includes(id)) return FISH_MOTION.dive;
  return FISH_MOTION.cruise;
}

const FISH_DEPTH = {
  shallow: {name:"近岸浅水", hint:"蓄力低于 72%，在近岸浅水抛竿"},
  deep: {name:"远投深水", hint:"蓄力达到 72%，远投深水"},
  both: {name:"全水层", hint:"近岸和远投都可遇见"},
};

/* 保留最初 48 项存档键；species-catalog.js 将每个赛区扩展至 50 项。 */
const FISHES = [
  // ---- 1. 日本·四万十川 (shimanto) ----
  { id: "minnow",      name: "溪哥白条",     emoji: "🐟", loc: "shimanto", rarity: "N",   prefBait: "worm",   wMin: 0.03, wMax: 0.25, base: 10,  flavor: "清流浅滩成群跃动，银鳞映着樱花影子。" },
  { id: "ayu",         name: "四万十香鱼",   emoji: "🐟", loc: "shimanto", rarity: "N",   prefBait: "worm",   wMin: 0.08, wMax: 0.38, base: 14,  flavor: "自带清甜西瓜香气，被誉为日本清流女王。" },
  { id: "puffer",      name: "虎河豚",       emoji: "🐡", loc: "shimanto", rarity: "R",   prefBait: "shrimp", wMin: 0.4,  wMax: 2.4,  base: 42,  flavor: "一离开水面就把肚皮鼓成圆球，气势十足。" },
  { id: "koi",         name: "昭和三色锦鲤", emoji: "🎏", loc: "shimanto", rarity: "SR",  prefBait: "worm",   wMin: 1.2,  wMax: 6.8,  base: 115, flavor: "红白黑三色晕染如水墨名画，带来整日好运。" },
  { id: "giant",       name: "日本大山椒鱼", emoji: "🦎", loc: "shimanto", rarity: "SR",  prefBait: "meat",   wMin: 3.0,  wMax: 18.0, base: 135, flavor: "潜居冰凉溪谷石缝的远古两栖活化石。" },
  { id: "sakura_king", name: "幻之樱鳟王",   emoji: "👑", loc: "shimanto", rarity: "SSR", prefBait: "lure",   boss: true, wMin: 4.5,  wMax: 12.5, base: 460, flavor: "【悬赏红鱼】身披绯红婚姻斑纹的清流帝王，唯有路亚远投方能引其咬钩！" },

  // ---- 2. 东南亚·湄公大河 (mekong) ----
  { id: "shrimp",      name: "湄公罗氏巨虾", emoji: "🦐", loc: "mekong",   rarity: "N",   prefBait: "worm",   wMin: 0.08, wMax: 0.65, base: 15,  flavor: "湛蓝修长的巨螯大虾，炭烤香气扑鼻。" },
  { id: "yellow",      name: "暹罗胡子鲶",   emoji: "🐠", loc: "mekong",   rarity: "N",   prefBait: "worm",   wMin: 0.3,  wMax: 1.9,  base: 18,  flavor: "暮色一下水便四处觅食的热带急先锋。" },
  { id: "redtail",     name: "红尾皇冠鲶",   emoji: "🐟", loc: "mekong",   rarity: "R",   prefBait: "meat",   wMin: 2.5,  wMax: 18.0, base: 58,  flavor: "墨黑宽背配烈焰红尾，一口吞饵毫不犹豫。" },
  { id: "arowana",     name: "亚洲过背金龙", emoji: "🐉", loc: "mekong",   rarity: "SR",  prefBait: "shrimp", wMin: 1.8,  wMax: 8.5,  base: 165, flavor: "金鳞满背宛若真龙巡游，收藏家梦寐以求的祥瑞。" },
  { id: "huchen",      name: "澜沧巨哲罗",   emoji: "🐋", loc: "mekong",   rarity: "SR",  prefBait: "lure",   wMin: 6.0,  wMax: 38.0, base: 175, flavor: "激流深潭中的凶猛猎手，咬钩瞬间水花炸裂。" },
  { id: "mekong_cat",  name: "湄公河巨鲶",   emoji: "👑", loc: "mekong",   rarity: "SSR", prefBait: "shrimp", boss: true, wMin: 45.0, wMax: 290.0, base: 560, flavor: "【悬赏红鱼】重达数百斤的东南亚河底巨兽，偏爱深水区的鲜活磷虾！" },

  // ---- 3. 南美·亚马逊秘境 (amazon) ----
  { id: "angelfish",   name: "大神仙鱼",     emoji: "🐠", loc: "amazon",   rarity: "N",   prefBait: "worm",   wMin: 0.06, wMax: 0.42, base: 20,  flavor: "高耸如帆的银黑条纹鱼鳍，在沉木间优雅穿梭。" },
  { id: "piranha",     name: "红肚食人鱼",   emoji: "🦷", loc: "amazon",   rarity: "R",   prefBait: "meat",   wMin: 0.3,  wMax: 2.4,  base: 68,  flavor: "猩红腹部与钢锯利齿，闻到鲜肉味便疯狂扑咬！" },
  { id: "eleceel",     name: "亚马逊电鳗",   emoji: "⚡", loc: "amazon",   rarity: "R",   prefBait: "meat",   wMin: 2.0,  wMax: 16.5, base: 76,  flavor: "能瞬间释放六百伏高压电流，提竿时手心发麻！" },
  { id: "softshell",   name: "亚马逊枯叶龟", emoji: "🐢", loc: "amazon",   rarity: "SR",  prefBait: "meat",   wMin: 3.0,  wMax: 14.0, base: 185, flavor: "伪装成一片水底枯叶静候猎物的奇特古龟。" },
  { id: "gar",         name: "巨型鳄雀鳝",   emoji: "🐊", loc: "amazon",   rarity: "SR",  prefBait: "frog",   wMin: 8.0,  wMax: 48.0, base: 205, flavor: "满嘴尖牙配硬鳞铠甲，活脱脱一条水中短吻鳄。" },
  { id: "dorado",      name: "黄金河虎",     emoji: "✨", loc: "amazon",   rarity: "SR",  prefBait: "frog",   wMin: 4.0,  wMax: 24.0, base: 230, flavor: "通体灿若纯金，咬中雷蛙拟饵后会连续跃出水面洗鳃！" },
  { id: "pirarucu",    name: "巨骨舌鱼·海象", emoji: "👑", loc: "amazon",  rarity: "SSR", prefBait: "frog",   boss: true, wMin: 42.0, wMax: 220.0, base: 680, flavor: "【悬赏红鱼】尾镶赤红重甲的世界最大淡水鱼！雷蛙远投深水方能一决高下。" },

  // ---- 4. 欧洲·尼斯湖古堡 (lochness) ----
  { id: "trout",       name: "苏格兰高地鳟", emoji: "🐟", loc: "lochness", rarity: "N",   prefBait: "worm",   wMin: 0.4,  wMax: 2.8,  base: 24,  flavor: "冰川融水孕育的冷水鳟鱼，体侧跃动绯色霞光。" },
  { id: "perch",       name: "欧洲赤鳍河鲈", emoji: "🐠", loc: "lochness", rarity: "N",   prefBait: "worm",   wMin: 0.3,  wMax: 2.2,  base: 26,  flavor: "橄榄虎斑配鲜橙腹鳍，古堡石岸边的常客。" },
  { id: "pike",        name: "高地巨型狗鱼", emoji: "🦈", loc: "lochness", rarity: "R",   prefBait: "frog",   wMin: 2.5,  wMax: 16.5, base: 88,  flavor: "潜伏在冷雾芦苇丛里的伏击大师，咬钩凶狠如闪电。" },
  { id: "princess_trout", name: "皇冠公主鳟", emoji: "👸", loc: "lochness", rarity: "SR", prefBait: "lure",   wMin: 1.5,  wMax: 5.5,  base: 260, flavor: "头顶纯金迷你皇冠的传奇彩蛋名鱼，据说曾是古堡公主的爱宠！" },
  { id: "sturgeon",    name: "百年欧洲鳇",   emoji: "🐋", loc: "lochness", rarity: "SR",  prefBait: "shrimp", wMin: 25.0, wMax: 185.0, base: 250, flavor: "身披五列骨质棱甲的远古巨鲟，常被游客误认作湖怪。" },
  { id: "dinofish",    name: "尼斯湖怪鱼",   emoji: "👑", loc: "lochness", rarity: "SSR", prefBait: "meat",   boss: true, wMin: 60.0, wMax: 350.0, base: 820, flavor: "【悬赏红鱼】迷雾古堡深渊苏醒的太古鳍龙怪鱼！最爱深水区的特制鲜肉块！" },

  // ---- 5. 北美·夏威夷碧海 (hawaii) ----
  { id: "sardine",     name: "太平洋沙丁鱼", emoji: "🐟", loc: "hawaii",   rarity: "N",   prefBait: "worm",   wMin: 0.08, wMax: 0.35, base: 28,  flavor: "成千上万聚成银色风暴，吸引外海巨物前来围猎。" },
  { id: "parrotfish",  name: "七彩鹦嘴鱼",   emoji: "🦜", loc: "hawaii",   rarity: "N",   prefBait: "shrimp", wMin: 0.5,  wMax: 3.4,  base: 32,  flavor: "身披孔雀绿与珊瑚粉霞衣，珊瑚礁里最绚丽的画家。" },
  { id: "mahimahi",    name: "鬼头刀鲯鳅",   emoji: "🐬", loc: "hawaii",   rarity: "R",   prefBait: "lure",   wMin: 3.0,  wMax: 22.0, base: 105, flavor: "翠绿鎏金的流线闪电，夏威夷海钓客的最爱。" },
  { id: "barracuda",   name: "太平洋大梭鱼", emoji: "🗡️", loc: "hawaii",   rarity: "R",   prefBait: "lure",   wMin: 4.0,  wMax: 28.0, base: 112, flavor: "银白鱼雷般的凶猛海狼，冲刺时速堪比快艇。" },
  { id: "tuna",        name: "黄鳍金枪鱼",   emoji: "🐟", loc: "hawaii",   rarity: "SR",  prefBait: "lure",   wMin: 12.0, wMax: 88.0, base: 285, flavor: "永不停歇的远洋发动机，中鱼瞬间线杯狂飙冒烟！" },
  { id: "seaturtle",   name: "夏威夷绿海龟", emoji: "🐢", loc: "hawaii",   rarity: "SR",  prefBait: "shrimp", wMin: 15.0, wMax: 90.0, base: 150, special: "seaturtle", flavor: "夏威夷人尊称为 Honu 的海洋守护神，钓到请温柔放生！" },
  { id: "marlin",      name: "太平洋蓝枪鱼", emoji: "⚔️", loc: "hawaii",   rarity: "SSR", prefBait: "lure",   wMin: 65.0, wMax: 380.0, base: 860, flavor: "长吻如剑破浪腾空，与它搏斗是每位海钓大师的勋章！" },
  { id: "greatwhite",  name: "噬人白鲨王",   emoji: "👑", loc: "hawaii",   rarity: "SSR", prefBait: "meat",   boss: true, wMin: 180.0, wMax: 950.0, base: 1050, flavor: "【悬赏红鱼】统御外海断层的顶级大白鲨霸主！特制鲜肉块远投可正面挑战！" },

  // ---- 6. 非洲·开普敦深洋 (capetown) ----
  { id: "horsemack",   name: "好望角竹荚鱼", emoji: "🐟", loc: "capetown", rarity: "N",   prefBait: "shrimp", wMin: 0.2,  wMax: 1.2,  base: 34,  flavor: "寒暖洋流交汇处的肥美银鱼，刺少肉甜。" },
  { id: "squid",       name: "开普敦长枪乌贼", emoji: "🦑", loc: "capetown", rarity: "R", prefBait: "shrimp", wMin: 0.5,  wMax: 3.6,  base: 118, flavor: "夜航灯下成群浮起，出水时还会喷射墨汁抗议。" },
  { id: "sawshark",    name: "印度洋锯齿鲨", emoji: "🪚", loc: "capetown", rarity: "R",   prefBait: "shrimp", wMin: 4.0,  wMax: 18.5, base: 135, flavor: "吻部延伸出锋利双排骨锯的奇特深海鲨。" },
  { id: "gt",          name: "浪人鲹 GT",    emoji: "💥", loc: "capetown", rarity: "SR",  prefBait: "lure",   wMin: 10.0, wMax: 65.0, base: 320, flavor: "暴力美学的代名词，第一波冲刺足以拉弯重型船竿！" },
  { id: "mola",        name: "远洋翻车鱼",   emoji: "🐋", loc: "capetown", rarity: "SR",  prefBait: "shrimp", wMin: 80.0, wMax: 520.0, base: 340, flavor: "慢悠悠漂在海面晒太阳的温柔巨无霸。" },
  { id: "kraken",      name: "好望角大王乌贼", emoji: "🐙", loc: "capetown", rarity: "SSR", prefBait: "shrimp", wMin: 35.0, wMax: 185.0, base: 920, flavor: "从千米海沟浮上的深渊巨妖，吸盘比碗口还大！" },
  { id: "megamouth",   name: "深海巨口鲨",   emoji: "🦈", loc: "capetown", rarity: "SSR", prefBait: "shrimp", wMin: 150.0, wMax: 680.0, base: 980, flavor: "全世界目击不足百次的幻之深海滤食巨鲨，追随磷虾群而来！" },
  { id: "coelacanth",  name: "活化石腔棘鱼", emoji: "👑", loc: "capetown", rarity: "SSR", prefBait: "shrimp", boss: true, wMin: 25.0, wMax: 98.0, base: 1350, flavor: "【悬赏红鱼】《挑战世界篇》头号传奇！跨越三亿六千万年的远古肉鳍活化石！" },

  // ---- 7. 幻境·海底龙宫 (ryugu) ----
  { id: "jellyfish",   name: "龙宫琉璃水母", emoji: "🪼", loc: "ryugu",    rarity: "N",   prefBait: "shrimp", wMin: 0.2,  wMax: 2.5,  base: 45,  flavor: "伞盖流淌着星辰般的紫蓝荧光，仿佛龙宫飘出的宫灯。" },
  { id: "hairtail",    name: "银龙太刀鱼",   emoji: "🗡️", loc: "ryugu",    rarity: "R",   prefBait: "lure",   wMin: 0.8,  wMax: 4.8,  base: 155, flavor: "浑身如镜面冷银锻造，在幽海中竖立游弋如宝刀出鞘。" },
  { id: "lobster",     name: "龙宫锦绣龙虾", emoji: "🦞", loc: "ryugu",    rarity: "SR",  prefBait: "shrimp", wMin: 1.2,  wMax: 6.8,  base: 380, flavor: "披挂翡翠与流金甲胄的虾中贵族，龙王宴席上的珍馐。" },
  { id: "oarfish",     name: "龙宫使者皇带鱼", emoji: "🎗️", loc: "ryugu",  rarity: "SR",  prefBait: "shrimp", wMin: 18.0, wMax: 140.0, base: 440, flavor: "银白长躯配赤红冠羽，古人相传它是来自海底龙宫的信使！" },
  { id: "turtleking",  name: "万年玄武灵龟", emoji: "🐢", loc: "ryugu",    rarity: "SSR", prefBait: "meat",   wMin: 30.0, wMax: 160.0, base: 1180, flavor: "背负珊瑚玉树的老寿星，见证过沧海桑田的流转。" },
  { id: "goldfish_boss", name: "龙宫黄金神鲷", emoji: "🌟", loc: "ryugu",  rarity: "SSR", prefBait: "lure",   wMin: 12.0, wMax: 58.0, base: 1450, flavor: "通体如二十四K纯金铸就的梦幻神鲷，照亮整片深海！" },
  { id: "fiendfish",   name: "深渊魔神鱼",   emoji: "👑", loc: "ryugu",    rarity: "SSR", prefBait: "lure",   boss: true, wMin: 120.0, wMax: 666.0, base: 1880, flavor: "【终极红鱼 BOSS】盘踞海底龙宫最深处的角甲魔神鱼！唯有真·世界钓鱼大师能将其制服！" },
];

/* 远洋与水底遗物收藏(8 种) */
const JUNKS = [
  { id: "strawshoe", name: "漂流竹编草鞋",   emoji: "🥾", loc: "shimanto", rarity: "T", recycle: 4,    w: 28, flavor: "顺着四万十川漂下来的老草鞋，还带着山草味。" },
  { id: "can",       name: "探险队旧铁罐",   emoji: "🥫", loc: "mekong",   rarity: "T", recycle: 6,    w: 28, flavor: "印着外文老商标的马口铁罐，顺手带走护河清洁。" },
  { id: "tire",      name: "雨林越野旧胎",   emoji: "🛞", loc: "amazon",   rarity: "T", recycle: 8,    w: 28, flavor: "不知哪支雨林考察车队遗落的沉重轮胎。" },
  { id: "oldrod",    name: "折断的名匠钓竿", emoji: "🎣", loc: "lochness", rarity: "T", recycle: 12,   w: 28, flavor: "被尼斯湖某种巨物生生拉断的古典木柄鱼竿！" },
  { id: "goggles",   name: "珊瑚礁深潜镜",   emoji: "🥽", loc: "hawaii",   rarity: "T", recycle: 15,   w: 28, flavor: "镜片里还倒映着夏威夷五彩斑斓的珊瑚礁。" },
  { id: "boot",      name: "老船长防水靴",   emoji: "👢", loc: "capetown", rarity: "T", recycle: 18,   w: 28, flavor: "走遍七大洋的老水手长靴，钓鱼界永恒的经典。" },
  { id: "chest",     name: "大航海黄金宝箱", emoji: "🧰", loc: "all",      rarity: "T", recycle: 25,   w: 12, special: "chest", flavor: "沉睡海底百年的橡木镶金宝箱，打开有惊喜金币！" },
  { id: "axe",       name: "海神黄金三叉斧", emoji: "🪓", loc: "all",      rarity: "T", recycle: 5000, w: 1,  special: "axe",   flavor: "海神微笑着浮出水面：「这把纯金战斧，是勇敢钓师的奖赏！」" },
];

/* 爷爷的挑战信件 (致敬《挑战世界篇》邮件/短信稀有鱼线索与巡回悬赏任务!) */
const GRANDPA_LETTERS = [
  {
    id: "letter_shimanto", loc: "shimanto", targetId: "sakura_king", reward: 500, title: "清流名手",
    subject: "来自爷爷的第一封信：清流的绯红帝王",
    clue: "想走出日本挑战世界，先拿下【四万十川】的幻之红鱼！换上闪亮的【大师幻彩路亚】（或趁阵雨天），蓄力 ≥72% 远投深水区，就能引出【幻之樱鳟王】！",
  },
  {
    id: "letter_mekong", loc: "mekong", targetId: "mekong_cat", reward: 1200, title: "大河征服者",
    subject: "东南亚急电：湄公河底的巨影",
    clue: "当地渔夫在【湄公大河】目击了重达数百斤的【湄公河巨鲶】！它对鲜甜的【活南极磷虾】毫无抵抗力，记得抛进金色深水区！",
  },
  {
    id: "letter_amazon", loc: "amazon", targetId: "pirarucu", reward: 3000, title: "雨林猎手",
    subject: "雨林手札：身披红甲的淡水霸王",
    clue: "【亚马逊秘境】的【巨骨舌鱼·海象】喜欢捕食水面的蛙类！挂上【雷蛙拟饵】远投深水区，小心它周期性的狂暴猛拽！",
  },
  {
    id: "letter_lochness", loc: "lochness", targetId: "dinofish", reward: 6500, title: "幻兽探秘家",
    subject: "古堡密信：迷雾中的太古鳍龙",
    clue: "苏格兰【尼斯湖古堡】雾气最浓的时候，水下总有巨影游过……带上【特制鲜肉块】抛向深水区，把传说中的【尼斯湖怪鱼】钓上来轰动世界吧！",
  },
  {
    id: "letter_hawaii", loc: "hawaii", targetId: "greatwhite", reward: 12000, title: "怒海狂人",
    subject: "太平洋警报：外礁白死神出没",
    clue: "【夏威夷碧海】外礁断层出现了体型惊人的【噬人白鲨王】！挂上【特制鲜肉块】远投深海，备好高级海钓竿与它正面拔河！",
  },
  {
    id: "letter_capetown", loc: "capetown", targetId: "coelacanth", reward: 25000, title: "深渊考古家",
    subject: "好望角绝密：三亿年前的活化石",
    clue: "老友在【开普敦深洋】海沟探测到了古代红鱼【活化石腔棘鱼】！它只吃【活南极磷虾】且栖息在最深的海沟（≥72% 远投），快去创造奇迹！",
  },
  {
    id: "letter_ryugu", loc: "ryugu", targetId: "fiendfish", reward: 60000, title: "世界钓鱼大师",
    subject: "终极挑战状：海底龙宫的魔神试炼",
    clue: "你已抵达梦幻终章【海底龙宫】！装上【大师幻彩路亚】向深渊发起最后一击，降伏【深渊魔神鱼】，加冕真正的世界钓鱼大师！",
  },
];

function locFishAll(locId) { return FISHES.filter((f) => f.loc === locId); }
function bookCount(s) {
  return FISHES.filter((f) => (s.fish[f.id] || { n: 0 }).n > 0).length +
         JUNKS.filter((j) => (s.junk[j.id] || { n: 0 }).n > 0).length;
}
/* 图鉴逐条解锁：caught 已收录 / spotted 待发现（悬赏红鱼或曾经交手脱钩，已知名字）/ unknown 未发现 */
function discoveryState(s, item) {
  const rec = (item.rarity === "T" ? s.junk : s.fish)[item.id];
  if (rec && rec.n > 0) return "caught";
  if (item.boss || s.seen?.[item.id]) return "spotted";
  return "unknown";
}
function bossCaughtCount(s) {
  return FISHES.filter((f) => f.boss && (s.fish[f.id] || { n: 0 }).n > 0).length;
}

/* 成就(12 枚世界挑战纹章) */
const ACHIEVEMENTS = [
  { id: "first",     name: "世界第一步",   desc: "钓起世界巡回的第一条渔获",          check: (s) => s.totals.catches >= 1 },
  { id: "hundred",   name: "百鱼斩名手",   desc: "累计钓起 100 条渔获",               check: (s) => s.totals.catches >= 100, prog: (s) => [Math.min(s.totals.catches, 100), 100] },
  { id: "cast300",   name: "千竿巡游者",   desc: "累计在世界各地抛竿 300 次",          check: (s) => s.totals.casts >= 300, prog: (s) => [Math.min(s.totals.casts, 300), 300] },
  { id: "legend",    name: "红鱼挑战者",   desc: "首次钓起传说(SSR)或悬赏红鱼",        check: (s) => s.totals.ssr >= 1 },
  { id: "hot",       name: "连竿狂热",     desc: "连续钓起 10 条不跑鱼",               check: (s) => s.totals.maxCombo >= 10, prog: (s) => [Math.min(s.totals.maxCombo, 10), 10] },
  { id: "sniper",    name: "深海远投王",   desc: "深水区(≥72%力度)累计捕获 30 次",    check: (s) => s.totals.deepCatches >= 30, prog: (s) => [Math.min(s.totals.deepCatches, 30), 30] },
  { id: "locmaster", name: "赛区制霸",     desc: "100% 集齐任意一处世界钓场的鱼类图鉴",
    check: (s) => LOCATIONS.some((l) => locFishAll(l.id).every((f) => (s.fish[f.id] || { n: 0 }).n > 0)) },
  { id: "boss3",     name: "世界红鱼猎人", desc: "击败全部 7 大赛区的悬赏红鱼 BOSS",
    check: (s) => bossCaughtCount(s) >= 7, prog: (s) => [bossCaughtCount(s), 7] },
  { id: "scavenger", name: "七海寻宝王",   desc: "集齐全部 8 件世界水域遗物与秘宝",    check: (s) => JUNKS.every((j) => (s.junk[j.id] || { n: 0 }).n > 0),
    prog: (s) => [JUNKS.filter((j) => (s.junk[j.id] || { n: 0 }).n > 0).length, JUNKS.length] },
  { id: "rich",      name: "黄金巡回赛主", desc: "同时持有 20000 金币",                check: (s) => s.coins >= 20000, prog: (s) => [Math.min(s.coins, 20000), 20000] },
  { id: "turtle",    name: "Honu 守护者",  desc: "温柔放生一只夏威夷绿海龟",           check: (s) => s.totals.turtleFreed >= 1 },
  { id: "axe",       name: "海神的眷顾",   desc: "钓起传说中的海神黄金三叉斧",         check: (s) => s.totals.axes >= 1 },
  { id: "soul",      name: "真·世界钓鱼大师", get desc() { return "集齐全部 " + (FISHES.length + JUNKS.length) + " 项世界名鱼与秘宝图鉴"; }, check: (s) => bookCount(s) >= FISHES.length + JUNKS.length,
    prog: (s) => [bookCount(s), FISHES.length + JUNKS.length] },
];
