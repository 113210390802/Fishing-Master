"use strict";
/* Regional game collections, including adjacent rivers/estuaries/coasts.
 * These are gameplay habitats and size ranges, not a local biodiversity survey.
 * Stable IDs are save keys. Do not reuse an ID for another species.
 * id | name | art family | rank | bait | min kg | max kg | water | weather | motion | palette | markings
 */
const SPECIES_CATALOG = {
  shimanto: `
jp_oikawa|桃花马口鱼|minnow|N|worm|0.03|0.18|shallow|sunny|dash|pink|stripe
jp_kawamutsu|宽鳍鱲|minnow|N|worm|0.04|0.22|shallow|rain|dash|olive|stripe
jp_ugui|日本雅罗鱼|minnow|N|worm|0.1|1.1|both|rain|cruise|silver|stripe
jp_aburahaya|油餐条|ayu|N|worm|0.02|0.12|shallow|fog|cruise|gold|spots
jp_medaka|青鳉|silver|N|worm|0.01|0.03|shallow|sunny|cruise|silver|plain
jp_bitterling|日本鳑鲏|bitter|N|worm|0.02|0.09|shallow|sunny|cruise|pink|stripe
jp_yaritanago|长须鳑鲏|bitter|N|worm|0.02|0.1|shallow|rain|cruise|gold|stripe
jp_kanehira|大鳍鱊|bitter|R|worm|0.03|0.18|shallow|sunny|cruise|teal|bars
jp_crucian|银鲫|crucian|N|worm|0.2|1.8|both|fog|dive|silver|plain
jp_gengoro|日本鲫|crucian|R|worm|0.4|3.8|deep|fog|dive|gold|plain
jp_commoncarp|野生鲤鱼|carp|R|worm|1|12|deep|rain|dive|copper|plain
jp_nigoi|日本似鲤|carp|R|shrimp|0.4|4.2|deep|rain|dive|silver|plain
jp_kamatuka|镰柄鱼|goby|N|worm|0.04|0.2|shallow|sunny|dive|sand|spots
jp_gigi|长须黄颡鱼|catfish|R|shrimp|0.2|2.4|deep|fog|dive|gold|plain
jp_namazu|日本鲶|catfish|SR|meat|1.5|18|deep|rain|dive|black|plain
jp_goby|溪吻虾虎鱼|goby|N|worm|0.03|0.2|shallow|sunny|dive|olive|bars
jp_ukigori|浮栖鰕虎鱼|goby|N|shrimp|0.02|0.15|shallow|fog|cruise|sand|spots
jp_yoshinobori|褐吻鰕虎鱼|goby|N|worm|0.02|0.12|shallow|rain|dive|copper|bars
jp_tridentgoby|三叉吻鰕虎鱼|goby|R|shrimp|0.02|0.14|shallow|sunny|dash|blue|bars
jp_loach|泥鳅|loach|N|worm|0.03|0.22|shallow|rain|dive|copper|spots
jp_spinedloach|条纹花鳅|loach|N|worm|0.02|0.15|shallow|fog|dive|sand|stripe
jp_eel|日本鳗鲡|eel|SR|shrimp|0.4|5|deep|rain|dive|olive|plain
jp_gianteel|花鳗鲡|eel|SSR|meat|2|18|deep|fog|dive|copper|spots
jp_amago|红斑马苏鲑|trout|R|lure|0.2|2.4|both|rain|leap|silver|spots
jp_yamame|山女鳟|trout|R|lure|0.15|1.8|shallow|fog|leap|olive|bars
jp_iwana|日本红点鲑|trout|SR|lure|0.3|3.8|deep|fog|leap|black|spots
jp_rainbow|虹鳟|trout|R|lure|0.5|7|both|rain|leap|pink|stripe
jp_seabass|日本真鲈|bass|SR|lure|1|12|deep|rain|leap|silver|plain
jp_blackbream|黑鲷|bream|R|shrimp|0.4|5|both|sunny|dive|black|bars
jp_yellowfinbream|黄鳍鲷|bream|R|shrimp|0.3|3.6|shallow|rain|dive|gold|plain
jp_redseabream|真鲷|bream|SR|shrimp|1|10|deep|sunny|dive|red|spots
jp_mullet|鲻鱼|minnow|N|worm|0.3|3|shallow|sunny|dash|silver|stripe
jp_redeyemullet|赤眼鲻|minnow|R|worm|0.4|4.5|both|rain|dash|olive|stripe
jp_sillago|多鳞鱚|ayu|N|worm|0.08|0.6|shallow|sunny|cruise|sand|plain
jp_halfbeak|日本下鱵|needle|R|shrimp|0.06|0.4|shallow|sunny|dash|teal|stripe
jp_houndfish|圆颌针鱼|needle|SR|lure|0.3|3|shallow|rain|leap|blue|stripe
jp_flounder|牙鲆|flatfish|SR|shrimp|0.7|10|deep|fog|dive|sand|spots
jp_sole|舌鳎|flatfish|R|worm|0.2|2|deep|fog|dive|copper|plain
jp_rockfish|褐菖鲉|grouper|R|shrimp|0.2|2|deep|rain|dive|red|bars
jp_greenling|六线鱼|bass|R|shrimp|0.3|2.5|deep|fog|dive|olive|bars
jp_rockbream|条石鲷|bream|SR|shrimp|1|8|deep|sunny|dash|silver|bars
jp_spottedknifejaw|斑石鲷|bream|SSR|shrimp|2|12|deep|fog|dive|black|spots
jp_jack|日本竹荚鱼|jack|R|lure|0.2|2|both|sunny|dash|blue|plain
jp_yellowtail|日本鰤|tuna|SSR|lure|4|32|deep|rain|dash|gold|stripe
jp_tosa_amberjack|土佐巨魽|jack|SR|lure|8|42|deep|rain|dash|gold|stripe
jp_akame|四万十赤目鱼|bass|SSR|lure|8|45|deep|fog|leap|silver|redfins
jp_kue|九州巨九绘|grouper|SSR|meat|12|78|deep|fog|dive|copper|bars
jp_giant_grouper|太平洋龙趸|grouper|SSR|meat|25|145|deep|rain|dive|black|spots
jp_bluefin_coastal|黑潮蓝鳍金枪鱼|tuna|SSR|lure|45|260|deep|rain|dash|blue|plain`,
  mekong: `
mk_tinfoil|锡箔鲃|carp|N|worm|0.2|1.4|shallow|rain|cruise|silver|redfins
mk_silverbarb|爪哇鲃|carp|N|worm|0.2|2|both|rain|cruise|silver|plain
mk_redcheek|红颊鲃|carp|N|worm|0.2|1.8|shallow|sunny|dash|copper|redfins
mk_goldbarb|金线鲃|bitter|N|worm|0.03|0.3|shallow|sunny|cruise|gold|stripe
mk_rosybarb|玫瑰鲃|bitter|N|worm|0.02|0.2|shallow|rain|cruise|pink|plain
mk_siamcarp|暹罗巨鲤|carp|SSR|worm|10|100|deep|rain|dive|black|plain
mk_jullien|朱氏鲃|carp|SSR|shrimp|5|40|deep|fog|dive|gold|plain
mk_mudcarp|线纹鲮|carp|R|worm|0.2|2.5|both|rain|dash|silver|stripe
mk_bonybarb|细鳞鲴|minnow|N|worm|0.1|0.8|shallow|sunny|cruise|silver|plain
mk_blackshark|黑鲮|carp|R|worm|0.5|6|deep|fog|dive|black|plain
mk_redfinshark|红鳍野鲮|minnow|R|worm|0.1|1|shallow|sunny|dash|black|redfins
mk_bala|黑鳍袋唇鱼|minnow|R|worm|0.2|1.5|both|rain|dash|silver|plain
mk_hampala|大鳞结鱼|bass|SR|lure|0.8|8|deep|rain|dash|copper|bars
mk_masher|泰国结鱼|carp|SR|lure|1|15|deep|rain|dash|gold|plain
mk_mrigal|麦瑞加拉鲮|carp|R|worm|0.5|8|deep|fog|dive|olive|plain
mk_sutchi|巴沙鱼|catfish|R|shrimp|1|18|deep|rain|dive|silver|stripe
mk_dogcat|巨暹罗鲶|catfish|SSR|meat|8|100|deep|rain|dive|black|plain
mk_stripedcat|条纹鲶|catfish|R|shrimp|0.4|5|deep|fog|dive|silver|stripe
mk_glasscat|玻璃鲶|catfish|N|worm|0.02|0.12|shallow|fog|cruise|silver|plain
mk_bagrid|黄尾鲶|catfish|R|shrimp|0.4|5|deep|rain|dive|gold|plain
mk_walkingcat|胡鲶|catfish|N|meat|0.3|3|shallow|rain|dive|black|plain
mk_wallago|叉尾鲶|catfish|SR|meat|3|55|deep|fog|dive|silver|plain
mk_spottedcat|斑点鳠|catfish|SR|shrimp|1|20|deep|rain|dive|copper|spots
mk_iridescent|长丝鲶|catfish|SR|shrimp|1|25|deep|fog|dive|teal|plain
mk_snakehead|条纹鳢|pike|R|frog|0.5|6|shallow|sunny|dash|olive|stripe
mk_giantsnakehead|小盾鳢|pike|SR|frog|2|20|both|rain|dash|black|stripe
mk_bluesnakehead|黑斑鳢|pike|R|frog|0.3|4|shallow|fog|dash|blue|spots
mk_peacocksnakehead|眼斑鳢|pike|SR|frog|0.5|6|shallow|rain|dash|copper|eye
mk_knifefish|眼斑弓背鱼|knife|SR|meat|1|10|deep|fog|dive|silver|eye
mk_bronzeknife|驼背弓背鱼|knife|R|shrimp|0.3|3|shallow|fog|cruise|copper|plain
mk_giantgourami|丝足鲈|gourami|SR|worm|1|9|shallow|sunny|dive|olive|plain
mk_snakeskingourami|蛇皮毛足鲈|gourami|N|worm|0.1|0.8|shallow|rain|cruise|olive|bars
mk_kissinggourami|吻鲈|gourami|R|worm|0.1|1|shallow|sunny|cruise|pink|plain
mk_climbingperch|攀鲈|perch|N|worm|0.1|0.8|shallow|rain|dash|olive|spots
mk_spiny|大刺鳅|loach|SR|shrimp|0.5|4|deep|fog|dive|copper|spots
mk_fireeel|红尾刺鳅|loach|SR|shrimp|0.3|3|deep|fog|dive|black|stripe
mk_peacockeel|眼斑刺鳅|loach|R|worm|0.1|1|shallow|fog|dive|gold|eye
mk_tigerloach|虎纹沙鳅|loach|N|worm|0.05|0.5|shallow|rain|dive|gold|bars
mk_bluebotia|蓝体沙鳅|loach|R|shrimp|0.08|0.7|deep|rain|dive|blue|redfins
mk_archer|射水鱼|bream|R|shrimp|0.1|0.8|shallow|sunny|dash|silver|bars
mk_scat|金鼓鱼|bream|R|shrimp|0.1|1.2|shallow|sunny|cruise|gold|spots
mk_barramundi|尖吻鲈|bass|SSR|lure|3|45|deep|rain|leap|silver|plain
mk_freshstingray|巨型淡水魟|ray|SSR|shrimp|20|250|deep|fog|dive|copper|plain
mk_marblegoby|云斑尖塘鳢|goby|R|shrimp|0.3|4|deep|fog|dive|black|spots
mk_giant_barramundi|湄公巨盲曹|bass|SR|lure|6|48|deep|rain|leap|silver|plain
mk_goonch|恒河巨魾|catfish|SSR|meat|22|135|deep|fog|dive|copper|bars
mk_giant_carp_king|湄公千年巨青鱼|carp|SSR|worm|30|160|deep|fog|dive|black|plain
mk_river_shark|湄公河口公牛鲨|shark|SSR|meat|40|210|deep|rain|dash|silver|plain
mk_giant_stingray|湄公巨型黄貂鱼|ray|SSR|meat|80|360|deep|rain|dive|sand|spots`,
  amazon: `
am_neontetra|霓虹脂鲤|tetra|N|worm|0.01|0.04|shallow|sunny|cruise|blue|stripe
am_cardinal|宝莲灯鱼|tetra|N|worm|0.01|0.05|shallow|fog|cruise|red|stripe
am_rummynose|红鼻剪刀鱼|tetra|N|worm|0.01|0.06|shallow|rain|dash|silver|bars
am_blackneon|黑霓虹脂鲤|tetra|N|worm|0.01|0.05|shallow|fog|cruise|black|stripe
am_glowlight|红灯管鱼|tetra|N|worm|0.01|0.05|shallow|sunny|cruise|gold|stripe
am_lemon|柠檬脂鲤|tetra|N|worm|0.01|0.07|shallow|sunny|cruise|gold|plain
am_serpae|红裙鱼|tetra|N|worm|0.02|0.08|shallow|rain|dash|red|plain
am_blackskirt|黑裙鱼|tetra|N|worm|0.02|0.1|shallow|fog|cruise|black|bars
am_silverdollar|银元鱼|discus|R|worm|0.1|0.8|shallow|sunny|cruise|silver|plain
am_pacu|黑鳍巨脂鲤|discus|SR|worm|3|35|deep|rain|dive|black|plain
am_redpacu|红腹巨脂鲤|discus|SR|worm|2|25|deep|rain|dive|red|plain
am_blackpiranha|黑食人鱼|piranha|SR|meat|0.5|4|deep|fog|dash|black|plain
am_silverarowana|银龙鱼|arowana|SR|frog|1|7|shallow|rain|leap|silver|plain
am_blackarowana|黑龙鱼|arowana|SSR|frog|1|8|deep|fog|leap|black|stripe
am_peacockbass|眼斑丽鱼|bass|SR|frog|1|10|shallow|sunny|leap|gold|eye
am_butterflybass|蝴蝶孔雀鲈|bass|R|frog|0.5|5|shallow|sunny|leap|olive|bars
am_oscar|眼斑星丽鱼|gourami|R|meat|0.3|2|shallow|fog|dash|black|eye
am_discus|七彩神仙鱼|discus|R|worm|0.1|0.6|shallow|sunny|cruise|teal|bars
am_heckeldiscus|黑格尔盘丽鱼|discus|SR|shrimp|0.1|0.7|shallow|fog|cruise|red|bars
am_uaru|三角丽鱼|discus|R|worm|0.2|1|shallow|rain|cruise|sand|eye
am_pikecichlid|矛丽鱼|pike|R|frog|0.2|2|shallow|fog|dash|olive|stripe
am_ram|拉氏小噬土丽鱼|gourami|N|worm|0.02|0.12|shallow|sunny|cruise|blue|spots
am_cockatoo|凤尾短鲷|gourami|R|shrimp|0.02|0.15|shallow|sunny|dash|gold|bars
am_earthfish|红头地食鱼|gourami|R|worm|0.2|1.5|shallow|rain|dive|copper|bars
am_cory|青铜鼠鱼|catfish|N|worm|0.02|0.2|shallow|fog|dive|copper|plain
am_pandacory|熊猫鼠鱼|catfish|N|worm|0.02|0.1|shallow|fog|dive|silver|bars
am_sterba|珍珠鼠鱼|catfish|R|worm|0.02|0.15|shallow|rain|dive|black|spots
am_pleco|豹纹翼甲鲶|catfish|R|worm|0.3|3|deep|fog|dive|copper|spots
am_zebrapleco|斑马异型鱼|catfish|SR|shrimp|0.03|0.3|deep|sunny|dive|silver|bars
am_tigershovel|虎纹鸭嘴鲶|catfish|SR|meat|2|35|deep|rain|dive|silver|bars
am_gildedcat|镀金鲶|catfish|SSR|meat|10|80|deep|storm|dive|gold|plain
am_piraiba|短须巨鲶|catfish|SSR|meat|20|150|deep|storm|dive|silver|plain
am_sorubim|条纹鸭嘴鲶|catfish|R|shrimp|0.5|8|deep|rain|dive|olive|stripe
am_raphael|条纹多拉鲶|catfish|R|worm|0.2|2|deep|fog|dive|black|stripe
am_blackghost|黑魔鬼刀鱼|knife|R|shrimp|0.2|1.4|deep|fog|cruise|black|plain
am_brownknife|棕背刀鱼|knife|R|shrimp|0.3|2|deep|rain|dive|copper|bars
am_payara|暴牙鱼|pike|SSR|lure|2|16|deep|rain|leap|silver|plain
am_wolffish|霍氏狼鱼|pike|SR|frog|2|25|deep|storm|dash|black|spots
am_bicuda|尖嘴魣脂鲤|needle|SR|lure|1|7|shallow|sunny|leap|silver|stripe
am_hatchetfish|银斧鱼|hatchet|N|worm|0.01|0.08|shallow|sunny|leap|silver|plain
am_headstander|条纹头朝下鱼|minnow|R|worm|0.2|1|shallow|rain|cruise|gold|bars
am_motoro|眼斑淡水魟|ray|SSR|shrimp|2|20|deep|fog|dive|copper|eye
am_lungfish|美洲肺鱼|eel|SR|meat|2|15|deep|rain|dive|olive|spots
am_giant_payara|亚马逊巨吸血鬼鱼|snapper|SSR|lure|8|32|deep|sunny|leap|silver|plain
am_giant_tambaqui|亚马逊巨黑食人鲳|piranha|SR|worm|8|42|deep|rain|dive|black|redfins
am_jau|亚马逊巨黄鲶|catfish|SSR|meat|25|120|deep|fog|dive|gold|spots
am_black_caiman_gar|秘境巨型装甲雀鳝|dragon|SSR|frog|35|165|deep|rain|leap|olive|spots
am_piraiba_titan|亚马逊巨型皮莱巴|catfish|SSR|meat|50|260|deep|rain|dive|silver|plain`,
  lochness: `
ln_atlanticsalmon|大西洋鲑|salmon|SR|lure|2|25|deep|rain|leap|silver|spots
ln_arcticchar|北极红点鲑|trout|SR|lure|0.5|8|deep|fog|leap|red|spots
ln_brooktrout|美洲红点鲑|trout|R|lure|0.3|4|both|rain|leap|olive|spots
ln_rainbow|钢头鳟|trout|SR|lure|1|12|both|rain|leap|pink|stripe
ln_browntrout|褐鳟|trout|R|lure|0.3|8|both|fog|leap|gold|spots
ln_grayling|欧洲茴鱼|salmon|R|worm|0.3|3|shallow|rain|dash|silver|spots
ln_whitefish|白鲑|salmon|R|worm|0.3|4|deep|fog|cruise|silver|plain
ln_vendace|欧洲小白鲑|minnow|R|worm|0.1|0.6|deep|fog|cruise|silver|plain
ln_roach|拟鲤|carp|N|worm|0.1|2|shallow|sunny|cruise|silver|redfins
ln_rudd|红眼鱼|carp|N|worm|0.1|1.8|shallow|sunny|cruise|gold|redfins
ln_dace|欧洲雅罗鱼|minnow|N|worm|0.1|0.8|shallow|rain|dash|silver|plain
ln_chub|欧洲圆腹雅罗鱼|carp|R|frog|0.5|5|both|rain|dash|olive|plain
ln_bream|欧洲鳊|bream|R|worm|0.5|6|deep|fog|dive|copper|plain
ln_silverbream|白鳊|bream|N|worm|0.1|1.2|shallow|fog|cruise|silver|plain
ln_tench|丁鱥|carp|R|worm|0.5|5|deep|fog|dive|olive|plain
ln_gudgeon|欧洲鮈|goby|N|worm|0.02|0.2|shallow|sunny|dive|sand|spots
ln_minnow|欧洲鱥|minnow|N|worm|0.02|0.12|shallow|sunny|dash|olive|stripe
ln_stoneloach|条鳅|loach|N|worm|0.02|0.15|shallow|rain|dive|sand|spots
ln_stickleback|三刺鱼|goby|N|worm|0.01|0.1|shallow|sunny|dash|red|plain
ln_bullhead|欧洲杜父鱼|goby|N|worm|0.03|0.25|shallow|fog|dive|black|spots
ln_eel|欧洲鳗鲡|eel|SR|shrimp|0.4|6|deep|rain|dive|olive|plain
ln_ruffe|梅花鲈|perch|N|worm|0.05|0.5|shallow|fog|dive|sand|spots
ln_zander|梭鲈|bass|SR|lure|1|12|deep|fog|dash|olive|bars
ln_smelt|欧洲胡瓜鱼|silver|N|shrimp|0.05|0.4|shallow|sunny|cruise|silver|plain
ln_flounder|欧洲川鲽|flatfish|R|worm|0.2|3|deep|fog|dive|sand|spots
ln_plaice|欧洲鲽|flatfish|R|shrimp|0.3|5|deep|sunny|dive|copper|spots
ln_turbot|大菱鲆|flatfish|SR|shrimp|1|15|deep|rain|dive|black|spots
ln_halibut|大西洋庸鲽|flatfish|SSR|meat|10|180|deep|storm|dive|olive|plain
ln_cod|大西洋鳕|cod|SR|shrimp|2|35|deep|rain|dive|olive|spots
ln_haddock|黑线鳕|cod|R|shrimp|0.5|6|deep|fog|dive|silver|stripe
ln_whiting|牙鳕|cod|N|shrimp|0.3|2.5|both|rain|cruise|silver|plain
ln_pollack|青鳕|cod|SR|lure|1|12|deep|rain|dash|gold|plain
ln_coalfish|绿青鳕|cod|SR|lure|1|15|deep|storm|dash|black|stripe
ln_ling|长鳕|cod|SR|meat|2|30|deep|fog|dive|copper|plain
ln_herring|大西洋鲱|sardine|N|shrimp|0.1|0.8|both|sunny|dash|silver|plain
ln_mackerel|大西洋鲭|tuna|R|lure|0.3|2|shallow|sunny|dash|blue|bars
ln_wrasse|斑点隆头鱼|wrasse|R|shrimp|0.3|3|shallow|sunny|dive|copper|spots
ln_cuckoowrasse|杜鹃隆头鱼|wrasse|R|shrimp|0.1|1|shallow|sunny|dash|blue|stripe
ln_seabass|欧洲海鲈|bass|SR|lure|1|10|both|rain|leap|silver|plain
ln_conger|康吉鳗|eel|SSR|meat|5|65|deep|fog|dive|black|plain
ln_spurdog|白斑角鲨|shark|SR|meat|2|15|deep|rain|dash|black|spots
ln_porbeagle|鼠鲨|shark|SSR|meat|20|200|deep|storm|dash|blue|plain
ln_skate|蓝鳐|ray|SSR|shrimp|10|120|deep|fog|dive|blue|spots
ln_monkfish|鮟鱇|angler|SR|shrimp|2|30|deep|fog|dive|copper|spots
ln_giant_conger|古堡深渊巨康吉鳗|eel|SR|meat|12|68|deep|fog|dive|black|plain
ln_wels_giant|欧洲万年六须巨鲶|catfish|SSR|meat|45|240|deep|rain|dive|black|spots
ln_atlantic_halibut|北大西洋巨庸鲽|flatfish|SSR|meat|40|250|deep|storm|dive|copper|spots
ln_greenland_shark|冰海巨睡鲨|shark|SSR|meat|90|450|deep|storm|dive|olive|spots
ln_basking_shark|苏格兰巨姥鲨|shark|SSR|shrimp|120|580|deep|fog|cruise|black|plain`,
  hawaii: `
hi_yellowtang|黄色高鳍刺尾鱼|tang|N|worm|0.1|0.8|shallow|sunny|cruise|gold|plain
hi_kole|金环栉齿刺尾鱼|tang|N|worm|0.1|0.7|shallow|sunny|cruise|copper|stripe
hi_convicttang|条纹刺尾鱼|tang|N|worm|0.1|1|shallow|sunny|dash|silver|bars
hi_achilles|阿基里斯刺尾鱼|tang|R|worm|0.1|1|shallow|sunny|dash|black|eye
hi_orangespine|橙棘鼻鱼|tang|R|worm|0.3|2|shallow|sunny|dash|olive|plain
hi_unicorn|单角鼻鱼|tang|SR|worm|0.5|4|both|rain|dash|teal|plain
hi_raccoon|浣熊蝴蝶鱼|butterfly|N|shrimp|0.08|0.5|shallow|sunny|cruise|gold|bars
hi_threadfin|丝鳍蝴蝶鱼|butterfly|R|shrimp|0.08|0.6|shallow|sunny|cruise|silver|stripe
hi_longnose|长吻蝴蝶鱼|butterfly|R|shrimp|0.08|0.5|shallow|sunny|cruise|gold|plain
hi_pyramid|金字塔蝴蝶鱼|butterfly|R|shrimp|0.08|0.6|shallow|rain|cruise|gold|bars
hi_potter|波特刺尻鱼|gourami|R|shrimp|0.08|0.5|shallow|sunny|cruise|copper|bars
hi_maskedangel|蒙面神仙鱼|gourami|SSR|shrimp|0.1|0.8|deep|fog|cruise|silver|plain
hi_rectrigger|斜带锉鳞鲀|trigger|N|shrimp|0.2|1|shallow|sunny|dash|sand|bars
hi_pinktail|粉尾锉鳞鲀|trigger|R|shrimp|0.3|2|shallow|sunny|dash|black|redfins
hi_blacktrigger|黑鳞鲀|trigger|R|shrimp|0.5|3|both|rain|dash|black|plain
hi_bluefin|蓝鳍鲹|jack|SR|lure|1|12|both|sunny|dash|blue|spots
hi_pompano|卵形鲳鲹|jack|R|lure|0.5|6|shallow|rain|dash|silver|plain
hi_rainbowrunner|纺锤鰤|tuna|SR|lure|1|15|deep|sunny|dash|teal|stripe
hi_amberjack|高体鰤|tuna|SSR|lure|5|65|deep|storm|dash|copper|stripe
hi_skipjack|鲣鱼|tuna|R|lure|1|12|deep|sunny|dash|blue|stripe
hi_bigeye|大眼金枪鱼|tuna|SSR|lure|15|160|deep|storm|dash|black|plain
hi_albacore|长鳍金枪鱼|tuna|SR|lure|4|35|deep|rain|dash|silver|plain
hi_wahoo|刺鲅|barracuda|SSR|lure|5|65|deep|rain|dash|blue|bars
hi_spearfish|短吻枪鱼|marlin|SR|lure|5|35|deep|sunny|leap|silver|stripe
hi_stripedmarlin|条纹枪鱼|marlin|SSR|lure|25|160|deep|storm|leap|blue|bars
hi_sailfish|雨伞旗鱼|sailfish|SSR|lure|15|80|deep|rain|leap|blue|spots
hi_onaga|长尾红笛鲷|snapper|SR|shrimp|1|10|deep|fog|dive|red|plain
hi_opakapaka|紫红笛鲷|snapper|R|shrimp|0.5|6|deep|rain|dive|pink|plain
hi_uku|灰笛鲷|snapper|SR|shrimp|1|15|deep|rain|dive|silver|plain
hi_taape|四线笛鲷|snapper|N|shrimp|0.1|1.5|shallow|sunny|cruise|gold|stripe
hi_squirrel|红松球鱼|perch|N|shrimp|0.1|1|shallow|fog|dash|red|stripe
hi_goatfish|黄带羊鱼|goby|N|worm|0.1|1.5|shallow|sunny|dive|gold|stripe
hi_hogfish|夏威夷狐鲷|wrasse|R|shrimp|0.3|3|shallow|rain|dash|red|bars
hi_saddlewrasse|鞍斑隆头鱼|wrasse|N|shrimp|0.1|1|shallow|sunny|dash|teal|bars
hi_christmaswrasse|圣诞隆头鱼|wrasse|R|shrimp|0.1|1|shallow|sunny|dash|red|stripe
hi_moorish|镰鱼|butterfly|SR|shrimp|0.1|0.8|shallow|sunny|cruise|silver|bars
hi_greenmoray|黄缘裸胸鳝|eel|SR|meat|1|12|deep|fog|dive|olive|spots
hi_zebramoray|斑马裸胸鳝|eel|SR|shrimp|0.8|8|deep|fog|dive|black|bars
hi_frogfish|康氏躄鱼|angler|SR|shrimp|0.1|2|shallow|fog|dive|gold|spots
hi_whitetip|白鳍礁鲨|shark|SR|meat|8|50|deep|fog|dash|olive|plain
hi_hammerhead|路氏双髻鲨|hammer|SSR|meat|25|250|deep|storm|dash|silver|plain
hi_eagleray|斑点鹰魟|ray|SSR|shrimp|10|120|deep|sunny|leap|black|spots
hw_goliath_grouper|礁盘歌利亚巨石斑|grouper|SSR|meat|60|340|deep|rain|dive|gold|bars
hw_swordfish_giant|大洋巨箭鱼|marlin|SSR|lure|80|460|deep|rain|leap|blue|plain
hw_black_marlin|太平洋巨黑枪鱼|marlin|SSR|lure|110|620|deep|storm|leap|black|stripe
hw_tiger_shark|夏威夷巨虎鲨|shark|SSR|meat|120|680|deep|storm|dash|copper|bars
hw_giant_manta|太平洋巨型魔鬼鱼|ray|SSR|shrimp|150|720|deep|sunny|cruise|black|plain`,
  capetown: `
ct_sardine|南非沙丁鱼|sardine|N|shrimp|0.08|0.4|shallow|sunny|dash|blue|spots
ct_anchovy|南非鳀鱼|silver|N|shrimp|0.02|0.15|shallow|sunny|cruise|silver|stripe
ct_mullet|南非鲻鱼|minnow|N|worm|0.3|3|shallow|sunny|dash|silver|stripe
ct_strepie|条纹丽鲷|bream|N|worm|0.1|1|shallow|sunny|cruise|gold|stripe
ct_steenbras|白石首鲷|bream|SR|shrimp|1|20|deep|rain|dive|silver|bars
ct_redsteenbras|红石首鲷|bream|SSR|shrimp|5|55|deep|storm|dive|red|plain
ct_galjoen|南非白鱼|bream|R|shrimp|0.5|5|shallow|storm|dash|black|bars
ct_blacktail|黑尾双带鲷|bream|N|shrimp|0.2|2.5|shallow|sunny|cruise|silver|bars
ct_zebra|斑马海鲷|bream|R|shrimp|0.3|4|shallow|rain|dive|silver|bars
ct_stumpnose|白钝头鲷|bream|R|shrimp|0.5|6|shallow|sunny|dive|silver|plain
ct_redroman|红罗马鲷|bream|R|shrimp|0.4|5|deep|rain|dive|red|bars
ct_hottentot|南非黑鲷|bream|N|worm|0.3|3|shallow|fog|dive|black|plain
ct_santer|红点笛鲷|snapper|R|shrimp|0.5|6|deep|rain|dive|pink|spots
ct_dageraad|曙光海鲷|bream|SR|shrimp|1|12|deep|sunny|dive|copper|spots
ct_dentex|蓝点裸颊鲷|bream|SR|shrimp|1|15|deep|fog|dive|silver|spots
ct_carpenter|银红鲷|snapper|R|shrimp|0.3|4|deep|rain|dive|pink|plain
ct_kob|南非犬牙石首鱼|bass|SSR|meat|5|60|deep|storm|dive|silver|plain
ct_geelbek|黄口石首鱼|bass|SR|shrimp|2|18|deep|rain|dash|gold|plain
ct_shad|蓝鱼|bass|R|lure|0.5|8|both|rain|leap|blue|plain
ct_leerfish|大西洋鲳鲹|jack|SR|lure|2|30|both|sunny|dash|silver|plain
ct_yellowtail|南非黄尾鰤|tuna|SR|lure|3|40|deep|rain|dash|gold|stripe
ct_snoek|南非蛇鲭|barracuda|R|lure|1|8|both|fog|dash|silver|plain
ct_bonito|大西洋狐鲣|tuna|R|lure|1|10|deep|sunny|dash|blue|stripe
ct_yellowfintuna|大西洋黄鳍金枪鱼|tuna|SSR|lure|15|180|deep|storm|dash|gold|plain
ct_southernbluefin|南方蓝鳍金枪鱼|tuna|SSR|lure|25|250|deep|storm|dash|blue|plain
ct_longfintuna|南大西洋长鳍金枪鱼|tuna|SR|lure|5|45|deep|rain|dash|silver|plain
ct_swordfish|剑鱼|marlin|SSR|lure|20|300|deep|fog|leap|black|plain
ct_capehake|浅水无须鳕|cod|N|shrimp|0.5|8|deep|fog|dive|silver|plain
ct_deephake|深水无须鳕|cod|R|shrimp|1|12|deep|fog|dive|black|plain
ct_kingklip|南非鼬鳚|cod|SR|shrimp|2|20|deep|fog|dive|copper|spots
ct_gurnard|开普鲂鮄|goby|N|shrimp|0.3|3|deep|sunny|dive|red|bars
ct_johndory|海鲂|discus|SR|shrimp|0.5|6|deep|fog|dive|gold|eye
ct_monksol|南非鳎|flatfish|R|worm|0.3|3|deep|fog|dive|sand|spots
ct_puffer|黑斑叉鼻鲀|puffer|R|shrimp|0.3|3|shallow|sunny|cruise|gold|spots
ct_sevengill|扁头哈那鲨|shark|SSR|meat|20|160|deep|fog|dive|copper|spots
ct_bronzewhaler|短尾真鲨|shark|SSR|meat|20|220|deep|storm|dash|copper|plain
ct_mako|尖吻鲭鲨|shark|SSR|meat|25|280|deep|storm|leap|blue|plain
ct_blueshark|大青鲨|shark|SR|meat|15|150|deep|rain|dash|blue|plain
ct_pajamashark|条纹斑竹鲨|shark|R|shrimp|1|8|deep|fog|dive|sand|stripe
ct_leopardshark|豹纹猫鲨|shark|R|shrimp|1|10|deep|fog|dive|copper|spots
ct_guitarfish|许氏犁头鳐|guitarfish|SR|shrimp|5|40|deep|sunny|dive|sand|plain
ct_diamondray|钻石魟|ray|SSR|shrimp|15|150|deep|storm|dive|black|plain
ct_southern_bluefin|南方巨蓝鳍金枪鱼|tuna|SSR|lure|65|320|deep|rain|dash|blue|stripe
ct_great_hammerhead|开普敦巨双髻鲨|hammer|SSR|meat|90|480|deep|storm|dash|olive|plain
ct_colossal_squid|南极巨酸浆鱿|squid|SSR|shrimp|95|495|deep|storm|dive|red|plain
ct_giant_mola|南大洋巨翻车鱼|mola|SSR|shrimp|140|780|deep|fog|cruise|silver|spots
ct_whale_shark|好望角巨鲸鲨|shark|SSR|shrimp|180|850|deep|sunny|cruise|blue|spots`,
  ryugu: `
rg_lantern|灯笼鱼|minnow|N|shrimp|0.02|0.2|deep|fog|cruise|blue|lights
rg_bristlemouth|钻光鱼|minnow|N|shrimp|0.01|0.1|deep|fog|cruise|black|lights
rg_hatchet|银斧光鱼|hatchet|N|shrimp|0.02|0.3|deep|fog|cruise|silver|lights
rg_viperfish|蝰鱼|dragon|SR|meat|0.1|1.5|deep|storm|dash|silver|lights
rg_blackdragon|黑巨口鱼|dragon|SR|meat|0.1|2|deep|fog|dash|black|lights
rg_loosejaw|宽咽巨口鱼|dragon|SSR|meat|0.2|3|deep|storm|dash|red|lights
rg_fangtooth|尖牙鱼|angler|SR|meat|0.1|1|deep|fog|dash|black|spots
rg_sloane|长牙叉齿鱼|dragon|SR|lure|0.1|1.5|deep|storm|dash|blue|lights
rg_blackangler|黑角鮟鱇|angler|SR|shrimp|0.2|4|deep|fog|dive|black|lights
rg_fanfin|扇鳍鮟鱇|angler|SSR|lure|0.3|5|deep|storm|dive|red|lights
rg_whipnose|鞭冠鮟鱇|angler|SSR|lure|0.2|4|deep|fog|dive|copper|lights
rg_seatoad|深海蟾鱼|angler|R|shrimp|0.3|3|deep|fog|dive|pink|spots
rg_batfish|红唇蝙蝠鱼|ray|R|shrimp|0.1|1|deep|sunny|dive|sand|spots
rg_grenadier|鼠尾鳕|grenadier|R|shrimp|0.3|5|deep|fog|dive|black|plain
rg_bluehake|蓝鳕|cod|R|shrimp|0.5|8|deep|rain|dive|blue|plain
rg_sablefish|裸盖鱼|cod|SR|shrimp|1|12|deep|fog|dive|black|plain
rg_orangeroughy|橙鲷|bream|SR|shrimp|0.5|6|deep|storm|dive|red|plain
rg_alfonsino|红金眼鲷|bream|R|shrimp|0.3|4|deep|fog|dive|red|plain
rg_barreleye|大鳍后肛鱼|goby|SSR|shrimp|0.05|0.5|deep|fog|cruise|olive|lights
rg_triplewart|三棘深海鮟鱇|angler|SSR|lure|0.3|5|deep|storm|dive|black|spots
rg_lancet|帆蜥鱼|sailfish|SR|meat|2|12|deep|rain|dash|silver|bars
rg_snakeeel|鹈鹕鳗|eel|SSR|meat|0.5|6|deep|fog|dive|black|lights
rg_snipeeel|细线鳗|eel|R|shrimp|0.1|1|deep|fog|dash|silver|plain
rg_cusk|深海鼬鳚|cod|R|shrimp|0.2|5|deep|fog|dive|pink|plain
rg_snailfish|深渊狮子鱼|goby|R|shrimp|0.1|1.5|deep|fog|cruise|pink|plain
rg_icefish|南极冰鱼|goby|R|shrimp|0.2|2|deep|rain|cruise|silver|plain
rg_toothfish|南极犬牙鱼|cod|SSR|meat|10|100|deep|storm|dive|black|spots
rg_opah|月鱼|discus|SSR|lure|8|120|deep|sunny|dive|red|spots
rg_ribbon|地中海粗鳍鱼|ribbon|SR|lure|1|12|deep|rain|cruise|silver|plain
rg_dealfish|北大西洋粗鳍鱼|ribbon|SR|shrimp|1|10|deep|fog|cruise|silver|redfins
rg_louvar|大眼鲷鲹|discus|SSR|lure|10|100|deep|sunny|dash|pink|plain
rg_escolar|异鳞蛇鲭|barracuda|SR|meat|3|30|deep|storm|dash|black|plain
rg_oilfish|棘鳞蛇鲭|barracuda|SR|meat|4|45|deep|rain|dash|copper|plain
rg_goblin|欧氏尖吻鲨|goblin|SSR|meat|15|180|deep|fog|dive|pink|plain
rg_frilled|皱鳃鲨|eel|SSR|meat|2|20|deep|storm|dive|black|plain
rg_sixgill|灰六鳃鲨|shark|SSR|meat|40|500|deep|storm|dive|black|plain
rg_cookiecutter|雪茄达摩鲨|shark|R|meat|0.1|1|deep|fog|dash|copper|lights
rg_lanternshark|绒鲨|shark|R|shrimp|0.2|2|deep|fog|cruise|black|lights
rg_chimaera|银鲛|chimaera|SR|shrimp|0.5|8|deep|rain|dive|silver|spots
rg_longnose|长吻银鲛|chimaera|SSR|shrimp|1|15|deep|fog|dive|pink|plain
rg_tripod|三脚架鱼|tripod|SR|shrimp|0.1|1|deep|fog|dive|black|plain
rg_pinecone|松球鱼|bream|R|shrimp|0.1|1|shallow|sunny|cruise|gold|lights
rg_mandarinfish|花斑连鳍鱼|wrasse|R|frog|0.1|1.2|shallow|sunny|dash|teal|bars
rg_golden_dragon_carp|龙门化龙金锦鲤|carp|SSR|lure|45|240|deep|sunny|leap|gold|redfins
rg_leviathan_oar|龙宫太古巨皇带鱼|oarfish|SSR|lure|110|520|deep|fog|leap|silver|redfins
rg_abyss_kraken|龙宫深海巨妖乌贼|squid|SSR|shrimp|160|760|deep|storm|dive|red|spots
rg_jade_manta|龙宫翡翠巨蝠鲼|ray|SSR|shrimp|180|820|deep|fog|cruise|teal|spots
rg_megalodon|深渊巨齿鲨残影|shark|SSR|meat|220|980|deep|storm|dash|black|stripe`
};

const FISH_ART_FAMILIES = {
  minnow: {source:"minnow",height:1}, ayu:{source:"ayu",height:1}, silver:{source:"sardine",height:.65},
  bitter:{source:"bitter",height:1}, crucian:{source:"crucian",height:1}, carp:{source:"crucian",height:.85},
  trout:{source:"trout",height:1}, salmon:{source:"huchen",height:.95}, catfish:{source:"yellow",height:1},
  goby:{source:"perch",height:.7}, loach:{source:"eleceel",height:.58}, eel:{source:"eleceel",height:1},
  bass:{source:"pike",height:1.45}, pike:{source:"pike",height:1}, bream:{source:"goldfish_boss",height:1},
  grouper:{source:"perch",height:1.2}, perch:{source:"perch",height:1}, jack:{source:"gt",height:.9},
  tuna:{source:"tuna",height:1}, needle:{source:"barracuda",height:.55}, barracuda:{source:"barracuda",height:1},
  knife:{source:"plate_knife",height:1}, arowana:{source:"arowana",height:1}, gourami:{source:"parrotfish",height:1.2},
  tetra:{source:"minnow",height:1.35}, piranha:{source:"piranha",height:1}, discus:{source:"piranha",height:1.5},
  wrasse:{source:"parrotfish",height:1}, tang:{source:"plate_tang",height:1}, butterfly:{source:"plate_butterfly",height:1},
  trigger:{source:"parrotfish",height:1.1}, snapper:{source:"dorado",height:1.15}, cod:{source:"huchen",height:1.15},
  shark:{source:"greatwhite",height:1}, marlin:{source:"marlin",height:1}, sailfish:{source:"marlin",height:1.35},
  ribbon:{source:"hairtail",height:1}, grenadier:{source:"hairtail",height:.8}, dragon:{source:"gar",height:1},
  puffer:{source:"puffer",height:1}, goblin:{source:"sawshark",height:1}, sardine:{source:"sardine",height:1},
  // Historical specimen plates; cropped mouth/tail landmarks are embedded in ART_BUNDLE.rigs.
  ray:{source:"plate_ray",height:1},flatfish:{source:"plate_flatfish",height:1},
  angler:{source:"plate_angler",height:1},hatchet:{source:"plate_hatchet",height:1},
  hammer:{source:"plate_hammer",height:1},guitarfish:{source:"plate_guitarfish",height:1},
  chimaera:{source:"plate_chimaera",height:1},tripod:{source:"plate_tripod",height:1},
  mola:{source:"mola",height:1},squid:{source:"kraken",height:1},oarfish:{source:"oarfish",height:1}
};

for (const [loc, rows] of Object.entries(SPECIES_CATALOG)) {
  for (const row of rows.trim().split("\n")) {
    const [id,name,family,rarity,prefBait,lo,hi,water,weather,motion,palette,markings] = row.split("|");
    const area = LOCATIONS.findIndex(l => l.id === loc);
    FISHES.push({ id,name,loc,rarity,prefBait,wMin:Number(lo),wMax:Number(hi),
      base: Math.round(({N:13,R:46,SR:128,SSR:350}[rarity]) * (1+area*.24)),
      emoji:"🐟",water,weather,motion,
      art:{family,palette,markings},
      noTailSnag:["ray","guitarfish","tripod"].includes(family),
      flavor:`${FISH_DEPTH[water].name}活动；${WEATHERS[weather].name}时更容易遇见，咬钩后擅长${FISH_MOTION[motion].label}。`,
    });
  }
}

// Existing specimens retain their IDs, art, records, letters and motion.
for (const fish of FISHES) {
  if (!fish.water) fish.water = fish.boss || fish.wMax > 10 ? "deep" : "both";
  if (!fish.weather) fish.weather = fish.boss
    ? (LOCATIONS.find(l=>l.id===fish.loc).weathers.includes("storm") ? "storm" : "rain")
    : fish.rarity === "N" ? "sunny" : "rain";
}

function fishCollectionCount(save, loc) {
  return locFishAll(loc).filter(f => save.fish[f.id]?.n > 0).length;
}
const COLLECTION_STEPS = [10,25,40,50,55];
function collectionReward(loc, target) {
  return Math.round(({10:100,25:300,40:700,50:1500,55:2500}[target] || 0) * (1+LOCATIONS.findIndex(l=>l.id===loc)*.5));
}
function collectionMilestoneKey(loc,target) { return loc+":"+target; }
