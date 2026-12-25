/**
 * Complete 106-action catalog compatible with Chenxuan-Xie/antigravity-gemini-pet v4.0,
 * plus zero-dependency Chinese lunar + solar festival detection and mealtime pools.
 */

export const CATEGORIES = [
  { id: 'core', label: '核心基础', icon: '✦' },
  { id: 'clicks', label: '点击互动', icon: '♥' },
  { id: 'moves', label: '移动转向', icon: '🏃' },
  { id: 'work', label: '专注工作', icon: '🔧' },
  { id: 'eat', label: '美食饭点', icon: '🍜' },
  { id: 'daily', label: '日常动作', icon: '✨' },
  { id: 'play', label: '玩耍才艺', icon: '🎮' },
  { id: 'season', label: '时节节日', icon: '🎆' },
  { id: 'whisper', label: '碎碎念', icon: '💬' },
  { id: 'balance', label: '钱袋彩蛋', icon: '💰' },
];

export const ACTION_CATALOG = [
  // Core (2)
  { id: 'idle', name: '待机呼吸休闲', cat: 'core', core: true, loop: true },
  { id: 'drag', name: '被拖拽悬空反馈', cat: 'core', core: true, loop: true },

  // Clicks (5)
  { id: 'click_happy', name: '开心跃动', cat: 'clicks', core: true, sound: 'nya', bubble: '喵呜～好开心！' },
  { id: 'click_shy', name: '害羞惊讶', cat: 'clicks', core: true, sound: 'palm', bubble: '呀…别突然戳人家啦！' },
  { id: 'click_tsundere', name: '傲娇生气', cat: 'clicks', core: true, sound: 'hiss', bubble: '哼！再戳我就不理你了哦！' },
  { id: 'click_tickle', name: '挠痒咯咯笑', cat: 'clicks', core: true, sound: 'nya', bubble: '哈哈好痒好痒，停手啦～' },
  { id: 'click_wave', name: '元气挥手', cat: 'clicks', core: true, sound: 'nya', bubble: '嗨～今天也要元气满满哦！' },

  // Moves (4)
  { id: 'turn', name: '东张西望', cat: 'moves', core: true },
  { id: 'move_crab', name: '螃蟹走路', cat: 'moves', core: true, loop: true },
  { id: 'move_step', name: '原地漂浮踏步', cat: 'moves', core: true, loop: true },
  { id: 'move_run', name: '原地左转奔跑', cat: 'moves', core: true, loop: true },

  // Work / Focus (6)
  { id: 'work_think', name: '思考冒泡', cat: 'work', core: true, bubble: '嗯…让我认真想想～' },
  { id: 'work_tool', name: '忙碌点按', cat: 'work', core: true, bubble: '噼里啪啦努力干活中！' },
  { id: 'work_result', name: '清点归档', cat: 'work', core: true, bubble: '整理好啦，井井有条～' },
  { id: 'work_wait', name: '原地踱步张望', cat: 'work', core: true, bubble: '等你一下下哦～' },
  { id: 'work_success', name: '雀跃庆祝', cat: 'work', core: true, sound: 'nya', bubble: '太棒啦！大功告成！🎉' },
  { id: 'work_error', name: '垂头叹气冒汗', cat: 'work', core: true, sound: 'bonk', bubble: '呜…好像有点累了，歇一下吧。' },

  // Balance (6)
  { id: 'bal_full', name: '钱袋满溢', cat: 'balance' },
  { id: 'bal_jingling', name: '金袋叮当', cat: 'balance' },
  { id: 'bal_normal', name: '钱袋如常', cat: 'balance' },
  { id: 'bal_frown', name: '数金皱眉', cat: 'balance' },
  { id: 'bal_empty', name: '袋空如洗', cat: 'balance' },
  { id: 'bal_zero', name: '分文不剩', cat: 'balance' },

  // Whisper (3)
  { id: 'whisper_wipe', name: '擦桌碎碎念', cat: 'whisper', bubble: '擦擦桌面，干干净净～' },
  { id: 'whisper_daydream', name: '发呆碎碎念', cat: 'whisper', bubble: '云朵看起来好像棉花糖…' },
  { id: 'whisper_screen', name: '对屏碎碎念', cat: 'whisper', bubble: '今天也在认真看屏幕呀～' },

  // Daily (20)
  { id: 'act_hum', name: '悠闲哼歌', cat: 'daily', bubble: '啦啦啦～心情不错♪' },
  { id: 'act_stretch', name: '超大伸懒腰', cat: 'daily', bubble: '呼——伸个大懒腰好舒服！' },
  { id: 'act_knock', name: '原地敲击桌面', cat: 'daily', sound: 'bonk', bubble: '叩叩叩，注意坐姿哦～' },
  { id: 'act_squish', name: '重力下蹲压缩', cat: 'daily', sound: 'bonk' },
  { id: 'act_yawn', name: '哈欠连天', cat: 'daily', bubble: '哈啊……有点困了呢～' },
  { id: 'act_nap', name: '原地小憩沉眠', cat: 'daily', bubble: 'zzZ…小眯一会儿…' },
  { id: 'act_curtsy', name: '星光礼裙屈膝礼', cat: 'daily', bubble: '向你行个星光礼～✨' },
  { id: 'act_startled', name: '被吓一跳', cat: 'daily', sound: 'hiss' },
  { id: 'act_spin', name: '360° 旋转展示', cat: 'daily' },
  { id: 'act_sneak_snack', name: '偷吃零食被抓住', cat: 'daily', sound: 'nom', bubble: '唔！被发现了…分你一口！' },
  { id: 'act_tail_pat', name: '蓬松猫尾拍地', cat: 'daily' },
  { id: 'act_doze_wake', name: '打瞌睡被惊醒', cat: 'daily', bubble: '啊！我没睡着！继续加油！' },
  { id: 'act_mirror', name: '照镜子', cat: 'daily' },
  { id: 'act_outfit_try', name: '整体换装试色', cat: 'daily' },
  { id: 'act_note', name: '轻快记录', cat: 'daily', bubble: '拿小本本记下来～' },
  { id: 'act_code', name: '写代码', cat: 'daily', bubble: 'Bug 退散！代码一次过！' },
  { id: 'act_fan', name: '摇扇纳凉', cat: 'daily' },
  { id: 'act_brush_teeth', name: '晨间刷牙', cat: 'daily', bubble: '早安～刷牙洗脸精神一整天！' },
  { id: 'txt_what_eat', name: '是啊，吃什么', cat: 'daily', bubble: '世纪难题：等会儿吃什么好呢？' },
  { id: 'txt_deep_think', name: '深度思考碎碎念', cat: 'daily' },

  // Play (27)
  { id: 'play_cube', name: '玩魔方', cat: 'play' },
  { id: 'play_car', name: '玩玩具汽车', cat: 'play' },
  { id: 'play_bubbles', name: '星光泡泡魔法', cat: 'play' },
  { id: 'play_pop_orb', name: '跳跃抓碎星光球', cat: 'play' },
  { id: 'play_gamer_rage', name: '玩游戏气急败坏', cat: 'play' },
  { id: 'play_watergun', name: '玩水枪', cat: 'play' },
  { id: 'play_violin', name: '小提琴演奏', cat: 'play' },
  { id: 'play_gemini_stars', name: '双子星召唤术', cat: 'play', bubble: '双子星，闪烁吧！✦' },
  { id: 'play_waltz', name: '星光华尔兹', cat: 'play' },
  { id: 'play_swing_dance', name: '轻快摇摆舞', cat: 'play' },
  { id: 'play_idol_dance', name: '可爱宅舞', cat: 'play' },
  { id: 'play_balloon', name: '吹气球', cat: 'play' },
  { id: 'play_animals', name: '动物环绕', cat: 'play' },
  { id: 'play_kite', name: '放风筝', cat: 'play' },
  { id: 'play_gift', name: '拆礼物', cat: 'play' },
  { id: 'play_dove', name: '变鸽子', cat: 'play' },
  { id: 'play_cards', name: '扑克魔术', cat: 'play' },
  { id: 'play_top', name: '抽陀螺', cat: 'play' },
  { id: 'play_flute', name: '吹笛子', cat: 'play' },
  { id: 'play_butterflies', name: '蝴蝶蜜蜂环绕', cat: 'play' },
  { id: 'play_pet_cat', name: '撸猫', cat: 'play', sound: 'nya' },
  { id: 'play_magic_flower', name: '凭空生花', cat: 'play' },
  { id: 'play_rocking_horse', name: '骑木马', cat: 'play' },
  { id: 'play_juggle', name: '三球抛接', cat: 'play' },
  { id: 'play_shuttlecock', name: '踢毽子', cat: 'play' },
  { id: 'play_gomoku', name: '下五子棋', cat: 'play' },
  { id: 'play_swing', name: '荡秋千', cat: 'play' },

  // Eat / Mealtime (12)
  { id: 'eat_token', name: '吃 Token', cat: 'eat', core: true, sound: 'nom', bubble: '啊呜一口香喷喷的能量！' },
  { id: 'eat_breakfast', name: '吃早餐', cat: 'eat', sound: 'nom', bubble: '早餐时间到！记得好好吃早饭哦～' },
  { id: 'eat_lunch', name: '吃午餐', cat: 'eat', sound: 'nom', bubble: '干饭时间到！中午吃顿好的吧～' },
  { id: 'eat_dinner', name: '吃晚餐', cat: 'eat', sound: 'nom', bubble: '辛苦一天啦，去吃顿热乎的晚饭吧～' },
  { id: 'eat_rice', name: '吃白饭', cat: 'eat', sound: 'nom', bubble: '香喷喷的大米饭最治愈了！' },
  { id: 'eat_snack', name: '大口吃零食', cat: 'eat', sound: 'nom', bubble: '下午茶时间～来点小零食补充能量！' },
  { id: 'eat_icecream', name: '吃冰淇淋融化', cat: 'eat', sound: 'nom', bubble: '冰冰凉凉超解暑，快吃别化啦！' },
  { id: 'eat_crab', name: '吃大闸蟹', cat: 'eat', sound: 'nom', bubble: '今天犒劳一下自己，吃大闸蟹！🦀' },
  { id: 'eat_tanghulu', name: '吃糖葫芦', cat: 'eat', sound: 'nom', bubble: '酸酸甜甜冰糖葫芦～' },
  { id: 'eat_noodles', name: '吃长寿面', cat: 'eat', sound: 'nom', bubble: '嗦一碗热腾腾的面条吧！🍜' },
  { id: 'eat_watermelon', name: '吃西瓜', cat: 'eat', sound: 'nom', bubble: '咔嚓咔嚓吃西瓜，清爽～🍉' },
  { id: 'eat_hotpot', name: '涮火锅', cat: 'eat', sound: 'nom', bubble: '咕嘟咕嘟涮火锅，没有什么是一顿火锅解决不了的！🍲' },

  // Season & Festivals (21)
  { id: 'fireworks', name: '放烟花', cat: 'season', bubble: '咻——砰！一起看烟花吧！🎆' },
  { id: 'sea_leaves', name: '被落叶淹没', cat: 'season' },
  { id: 'sea_mooncake', name: '中秋赏月吃月饼', cat: 'season', sound: 'nom', bubble: '中秋快乐！一起赏月吃月饼～🌕' },
  { id: 'sea_snowman', name: '堆雪人', cat: 'season', bubble: '好冷呀，堆个小雪人陪你～⛄' },
  { id: 'sea_zongzi', name: '吃粽子', cat: 'season', sound: 'nom', bubble: '端午安康！你喜欢甜粽还是咸粽？' },
  { id: 'sea_niangao', name: '吃年糕', cat: 'season', sound: 'nom' },
  { id: 'sea_qingtuan', name: '吃青团', cat: 'season', sound: 'nom' },
  { id: 'sea_laba', name: '吃腊八粥', cat: 'season', sound: 'nom', bubble: '腊八节喝碗暖呼呼的腊八粥～' },
  { id: 'sea_chongyang', name: '吃重阳糕', cat: 'season', sound: 'nom' },
  { id: 'sea_hongbao', name: '收红包', cat: 'season', bubble: '新年快乐！恭喜发财红包拿来！🧧' },
  { id: 'sea_fu', name: '写福字', cat: 'season', bubble: '福气满满，万事顺遂！' },
  { id: 'sea_qixi', name: '穿针乞巧', cat: 'season', bubble: '七夕快乐～星河璀璨✨' },
  { id: 'sea_lion_dance', name: '舞狮头', cat: 'season', bubble: '咚咚锵！新春舞狮送好运！🦁' },
  { id: 'sea_pumpkin', name: '讨糖南瓜灯', cat: 'season', bubble: '不给糖就捣蛋！🎃' },
  { id: 'sea_chrysanthemum', name: '插茱萸赏菊', cat: 'season' },
  { id: 'sea_river_lantern', name: '放河灯', cat: 'season' },
  { id: 'sea_ghost', name: '萌化小幽灵', cat: 'season', bubble: 'Boo~ 被可爱小幽灵吓到了吗？👻' },
  { id: 'sea_christmas', name: '装点圣诞树', cat: 'season', bubble: '圣诞快乐！挂满亮晶晶的星星～🎄' },
  { id: 'sea_sky_lantern', name: '放孔明灯', cat: 'season', bubble: '许个愿，放飞孔明灯吧～🏮' },
  { id: 'sea_tangyuan', name: '吃汤圆', cat: 'season', sound: 'nom', bubble: '元宵快乐！吃碗软糯汤圆～' },
  { id: 'sea_dumpling', name: '吃饺子', cat: 'season', sound: 'nom', bubble: '冬至/过年吃饺子，不怕冻耳朵！🥟' },
];

export const ACTION_BY_ID = Object.fromEntries(ACTION_CATALOG.map((a) => [a.id, a]));

export const FESTIVALS = [
  { id: 'auto', label: '自动识别（公历+农历）', actions: [] },
  { id: 'none', label: '关闭节日氛围', actions: [] },
  { id: 'spring', label: '🏮 春节', actions: ['sea_lion_dance', 'sea_hongbao', 'sea_fu', 'fireworks', 'sea_dumpling', 'sea_niangao'] },
  { id: 'lantern', label: '🏮 元宵节', actions: ['sea_tangyuan', 'sea_sky_lantern', 'fireworks'] },
  { id: 'dragon_boat', label: '🎋 端午节', actions: ['sea_zongzi', 'sea_river_lantern'] },
  { id: 'qixi', label: '✨ 七夕节', actions: ['sea_qixi', 'play_gemini_stars', 'sea_river_lantern'] },
  { id: 'mid_autumn', label: '🌕 中秋节', actions: ['sea_mooncake', 'sea_sky_lantern'] },
  { id: 'valentine', label: '💝 情人节', actions: ['play_magic_flower', 'play_gift', 'click_shy'] },
  { id: 'halloween', label: '🎃 万圣节', actions: ['sea_pumpkin', 'sea_ghost'] },
  { id: 'christmas', label: '🎄 圣诞节', actions: ['sea_christmas', 'sea_snowman', 'play_gift'] },
  { id: 'late_night', label: '🌙 深夜暖灯', actions: ['act_nap', 'act_yawn', 'sea_sky_lantern'] },
];

/**
 * Zero-dependency Chinese Lunar calendar parser using Intl.DateTimeFormat.
 */
export function getChineseLunarMonthDay(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);
    const monthPart = parts.find((p) => p.type === 'month')?.value || '';
    const dayPart = parts.find((p) => p.type === 'day')?.value || '';
    const month = parseInt(monthPart.replace(/\D/g, ''), 10);
    const day = parseInt(dayPart.replace(/\D/g, ''), 10);
    if (Number.isFinite(month) && Number.isFinite(day)) {
      return { month, day };
    }
  } catch {
    // Fallback if runtime lacks ICU chinese calendar
  }
  return null;
}

export function detectFestival(date = new Date(), override = 'auto') {
  if (override === 'none') return null;
  if (override && override !== 'auto') {
    return FESTIVALS.find((f) => f.id === override) || null;
  }

  const m = date.getMonth() + 1;
  const d = date.getDate();
  const h = date.getHours();

  // Solar festivals
  if (m === 12 && d >= 23 && d <= 26) return FESTIVALS.find((f) => f.id === 'christmas');
  if (m === 10 && d >= 29 && d <= 31) return FESTIVALS.find((f) => f.id === 'halloween');
  if (m === 2 && d === 14) return FESTIVALS.find((f) => f.id === 'valentine');
  if (m === 1 && d === 1) return FESTIVALS.find((f) => f.id === 'spring');

  // Lunar festivals
  const lunar = getChineseLunarMonthDay(date);
  if (lunar) {
    if ((lunar.month === 1 && lunar.day <= 7) || (lunar.month === 12 && lunar.day >= 29)) {
      return FESTIVALS.find((f) => f.id === 'spring');
    }
    if (lunar.month === 1 && lunar.day >= 14 && lunar.day <= 16) {
      return FESTIVALS.find((f) => f.id === 'lantern');
    }
    if (lunar.month === 5 && lunar.day >= 4 && lunar.day <= 6) {
      return FESTIVALS.find((f) => f.id === 'dragon_boat');
    }
    if (lunar.month === 7 && lunar.day === 7) {
      return FESTIVALS.find((f) => f.id === 'qixi');
    }
    if (lunar.month === 8 && lunar.day >= 14 && lunar.day <= 16) {
      return FESTIVALS.find((f) => f.id === 'mid_autumn');
    }
  }

  // Late-night cozy glow
  if (h >= 23 || h < 5) {
    return FESTIVALS.find((f) => f.id === 'late_night');
  }

  return null;
}

/**
 * Picks the first available action from `preferredIds` that exists in `installedSet`,
 * or falls back to `fallbackId`.
 */
export function pickAvailableAction(preferredIds, installedSet, fallbackId = 'idle') {
  const candidates = preferredIds.filter((id) => installedSet.has(id));
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  if (installedSet.has(fallbackId)) return fallbackId;
  return 'idle';
}
