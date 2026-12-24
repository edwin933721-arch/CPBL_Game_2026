/*
 * CPBL 2026 rosters
 * ------------------------------------------------------------------
 * Compiled from public web sources (Dec 2026). Ratings (40-99) are
 * ESTIMATES based on reputation - not official data. Edit freely!
 *
 * Hitter:  [中文名, English name, POS, Bats(R/L/S), CON, POW, EYE, SPD, FLD, ARM]
 * Pitcher: [中文名, English name, ROLE(SP/RP/CL), Throws(R/L), Velo(km/h), CTRL, STAM, "PITCHES"]
 *   Pitch codes: FF 4-seam, SI sinker, FC cutter, SL slider, CU curve, CH changeup, FS splitter
 *   e.g. "FF80 SL72" = 4-seam rated 80, slider rated 72
 * Lineup must contain one each of C,1B,2B,3B,SS,LF,CF,RF,DH (batting order = array order).
 */
window.CPBL_TEAMS = [
  {
    id: 'brothers', name: '中信兄弟', en: 'CTBC Brothers', short: '兄弟', abbr: 'CTBC',
    color: '#F2C200', color2: '#151515', text: '#151515', city: '台中',
    lineup: [
      ['岳政華', 'Yueh Cheng-Hua', 'CF', 'L', 72, 45, 60, 85, 78, 66],
      ['江坤宇', 'Chiang Kun-Yu', 'SS', 'R', 78, 50, 68, 70, 92, 80],
      ['王威晨', 'Wang Wei-Chen', '3B', 'L', 76, 52, 66, 68, 80, 72],
      ['許基宏', 'Hsu Chi-Hung', '1B', 'L', 66, 85, 62, 35, 65, 60],
      ['陳俊秀', 'Chen Chun-Hsiu', 'DH', 'R', 74, 72, 70, 40, 55, 55],
      ['詹子賢', 'Chan Tzu-Hsien', 'LF', 'R', 70, 76, 55, 50, 62, 68],
      ['張志豪', 'Chang Chih-Hao', 'RF', 'R', 64, 74, 50, 60, 70, 75],
      ['岳東華', 'Yueh Tung-Hua', '2B', 'L', 66, 48, 58, 72, 74, 66],
      ['高宇杰', 'Kao Yu-Chieh', 'C', 'R', 60, 55, 55, 35, 80, 82],
    ],
    bench: [
      ['曾頌恩', 'Tseng Sung-En', 'OF', 'R', 66, 50, 55, 75, 72, 70],
      ['宋晟睿', 'Sung Cheng-Jui', 'OF', 'L', 64, 55, 52, 68, 68, 66],
      ['黃韋盛', 'Huang Wei-Sheng', 'IF', 'R', 62, 50, 52, 66, 72, 70],
    ],
    sp: [
      ['德保拉', 'José De Paula', 'SP', 'L', 150, 68, 92, 'FF80 CH82 SL70 CU60'],
      ['勝騎士', 'Mario Sánchez', 'SP', 'R', 152, 62, 88, 'FF78 SL76 CH62'],
      ['菲力士', 'Felix Peña', 'SP', 'R', 149, 65, 86, 'SI74 SL72 CH66 FF70'],
      ['羅戈', 'Nivaldo Rodríguez', 'SP', 'L', 146, 70, 85, 'FF72 CU70 CH74'],
      ['鄭凱文', 'Cheng Kai-Wen', 'SP', 'R', 143, 74, 80, 'FF66 SL70 FS72 CU60'],
    ],
    rp: [
      ['鄭浩均', 'Cheng Hao-Chun', 'CL', 'R', 150, 66, 25, 'FF82 SL74 FS70'],
      ['呂彥青', 'Lu Yen-Ching', 'RP', 'L', 147, 62, 30, 'FF74 SL72 CU64'],
      ['黃恩賜', 'Huang En-Tzu', 'RP', 'R', 150, 58, 30, 'FF76 SL70'],
      ['吳俊偉', 'Wu Chun-Wei', 'RP', 'R', 146, 66, 35, 'SI72 SL68 CH60'],
      ['謝榮豪', 'Hsieh Jung-Hao', 'RP', 'R', 149, 60, 30, 'FF74 FS70'],
    ],
  },
  {
    id: 'lions', name: '統一7-ELEVEn獅', en: 'Uni-President Lions', short: '統一獅', abbr: 'UNI',
    color: '#F37021', color2: '#0F4D3A', text: '#ffffff', city: '台南',
    lineup: [
      ['陳傑憲', 'Chen Chieh-Hsien', 'RF', 'L', 90, 50, 80, 75, 82, 70],
      ['邱智呈', 'Chiu Chih-Cheng', 'CF', 'L', 70, 55, 58, 72, 75, 68],
      ['蘇智傑', 'Su Chih-Chieh', 'LF', 'L', 74, 78, 62, 60, 66, 65],
      ['潘傑楷', 'Pan Chieh-Kai', '3B', 'L', 78, 62, 66, 45, 72, 72],
      ['林子豪', 'Lin Tzu-Hao', '1B', 'R', 66, 66, 54, 45, 64, 62],
      ['田子杰', 'Tien Tzu-Chieh', 'DH', 'L', 66, 60, 56, 60, 60, 60],
      ['陳重羽', 'Chen Chung-Yu', 'C', 'R', 64, 58, 56, 40, 76, 78],
      ['林祖傑', 'Lin Tsu-Chieh', '2B', 'R', 70, 52, 58, 72, 78, 70],
      ['陳聖平', 'Chen Sheng-Ping', 'SS', 'R', 64, 45, 55, 68, 80, 76],
    ],
    bench: [
      ['林佳緯', 'Lin Chia-Wei', 'OF', 'L', 62, 50, 54, 70, 70, 66],
      ['張翔', 'Chang Hsiang', 'C', 'R', 56, 50, 50, 40, 72, 74],
      ['朱迦恩', 'Chu Chia-En', 'OF', 'R', 60, 56, 50, 66, 68, 68],
    ],
    sp: [
      ['布雷克', 'Brock Dykxhoorn', 'SP', 'R', 147, 76, 95, 'SI80 SL72 CU70 CH64'],
      ['獅帝芬', 'Jackson Stephens', 'SP', 'R', 148, 68, 88, 'FF72 SL74 CU68 CH62'],
      ['喬登', 'Jordan Balazovic', 'SP', 'R', 151, 62, 85, 'FF76 SL72 CU66'],
      ['郭俊麟', 'Kuo Chun-Lin', 'SP', 'R', 145, 66, 80, 'FF66 FS78 SL64'],
      ['江少慶', 'Chiang Shao-Ching', 'SP', 'R', 150, 58, 78, 'FF74 SL70 CH62'],
    ],
    rp: [
      ['陳韻文', 'Chen Yun-Wen', 'CL', 'R', 148, 70, 25, 'FF76 SL74 FS68'],
      ['劉軒荅', 'Liu Hsuan-Ta', 'RP', 'R', 147, 60, 30, 'FF72 SL70'],
      ['林詔恩', 'Lin Chao-En', 'RP', 'L', 142, 66, 40, 'FF64 CU68 CH66'],
      ['胡智爲', 'Hu Chih-Wei', 'RP', 'R', 145, 68, 50, 'FF66 SL68 CH70 CU60'],
    ],
  },
  {
    id: 'monkeys', name: '樂天桃猿', en: 'Rakuten Monkeys', short: '樂天', abbr: 'RKM',
    color: '#8E1B3A', color2: '#C9A04A', text: '#ffffff', city: '桃園',
    lineup: [
      ['陳晨威', 'Chen Chen-Wei', 'CF', 'L', 76, 55, 60, 88, 80, 72],
      ['林子偉', 'Lin Tzu-Wei', 'SS', 'L', 72, 62, 62, 74, 76, 74],
      ['林立', 'Lin Li', 'RF', 'R', 84, 70, 66, 72, 80, 80],
      ['梁家榮', 'Liang Chia-Jung', '3B', 'R', 80, 60, 70, 50, 78, 74],
      ['威克', 'Adam Walker', 'DH', 'R', 60, 84, 48, 50, 50, 60],
      ['廖健富', 'Liao Chien-Fu', 'C', 'L', 68, 70, 58, 40, 70, 72],
      ['馬傑森', 'Ma Chieh-Sen', '1B', 'R', 66, 60, 56, 55, 66, 64],
      ['成晉', 'Cheng Chin', 'LF', 'R', 66, 62, 56, 62, 66, 68],
      ['林承飛', 'Lin Cheng-Fei', '2B', 'L', 64, 50, 56, 70, 76, 70],
    ],
    bench: [
      ['林泓育', 'Lin Hung-Yu', 'C', 'R', 66, 70, 64, 25, 62, 66],
      ['宋嘉翔', 'Sung Chia-Hsiang', 'C', 'R', 56, 45, 52, 45, 84, 84],
      ['林智平', 'Lin Chih-Ping', 'IF', 'R', 64, 40, 60, 66, 72, 66],
    ],
    sp: [
      ['威能帝', 'Pedro Fernández', 'SP', 'R', 152, 64, 90, 'FF76 SL74 CH70'],
      ['魔爾曼', 'Kyle Marman', 'SP', 'L', 147, 66, 85, 'FF70 SL70 CH72'],
      ['艾菩樂', 'Tyler Eppler', 'SP', 'R', 150, 66, 86, 'FF72 SL70 CU68 CH64'],
      ['陳冠宇', 'Chen Kuan-Yu', 'SP', 'L', 142, 72, 80, 'FF64 SL70 CH74 CU64'],
      ['賴胤豪', 'Lai Yin-Hao', 'SP', 'R', 145, 62, 78, 'FF66 SL66 FS68'],
    ],
    rp: [
      ['曾家輝', 'Tseng Chia-Hui', 'CL', 'R', 149, 60, 25, 'FF74 SL70'],
      ['王志煊', 'Wang Chih-Hsuan', 'RP', 'L', 145, 64, 30, 'FF70 SL68'],
      ['邱駿威', 'Chiu Chun-Wei', 'RP', 'R', 148, 60, 30, 'FF72 FS68'],
      ['莊昕諺', 'Chuang Hsin-Yen', 'RP', 'R', 146, 62, 30, 'FF68 SL68'],
      ['蘇俊璋', 'Su Chun-Chang', 'RP', 'R', 144, 66, 35, 'SI68 CH66'],
    ],
  },
  {
    id: 'guardians', name: '富邦悍將', en: 'Fubon Guardians', short: '富邦', abbr: 'FBG',
    color: '#1F4E9E', color2: '#0A1F44', text: '#ffffff', city: '新莊',
    lineup: [
      ['申皓瑋', 'Shen Hao-Wei', 'CF', 'L', 70, 50, 60, 82, 78, 70],
      ['王勝偉', 'Wang Sheng-Wei', '2B', 'R', 68, 40, 64, 74, 82, 72],
      ['張育成', 'Yu Chang', '3B', 'R', 72, 80, 68, 55, 76, 80],
      ['范國宸', 'Fan Kuo-Chen', '1B', 'R', 76, 76, 64, 45, 82, 70],
      ['林澤彬', 'Lin Tse-Pin', 'DH', 'R', 66, 64, 58, 50, 60, 62],
      ['戴培峰', 'Dai Pei-Feng', 'C', 'R', 64, 66, 56, 35, 74, 76],
      ['王正棠', 'Wang Cheng-Tang', 'RF', 'L', 70, 56, 58, 66, 70, 68],
      ['陳真', 'Chen Chen', 'LF', 'L', 64, 52, 56, 70, 70, 68],
      ['葉子霆', 'Yeh Tzu-Ting', 'SS', 'R', 64, 45, 52, 70, 80, 78],
    ],
    bench: [
      ['張進德', 'Chang Chin-Te', 'C', 'R', 60, 55, 55, 35, 76, 76],
      ['高國麟', 'Kao Kuo-Lin', 'IF', 'R', 60, 58, 52, 50, 66, 66],
      ['王苡丞', 'Wang Yi-Cheng', 'IF', 'R', 58, 45, 52, 62, 70, 68],
    ],
    sp: [
      ['魔力藍', 'Shawn Morimando', 'SP', 'L', 146, 70, 90, 'FF70 SL72 CH74 CU62'],
      ['威戈神', 'Aaron Wilkerson', 'SP', 'R', 145, 72, 86, 'FF70 CU70 CH72'],
      ['鈴木駿輔', 'Shunsuke Suzuki', 'SP', 'R', 148, 66, 82, 'FF72 FS74 SL66'],
      ['泰威', 'Tyler Ivey', 'SP', 'R', 150, 62, 82, 'FF72 CU74 SL68'],
      ['張奕', 'Chang Yi', 'SP', 'R', 148, 62, 80, 'FF70 FS72 SL64'],
    ],
    rp: [
      ['江國豪', 'Chiang Kuo-Hao', 'CL', 'R', 148, 60, 30, 'FF72 SL70'],
      ['陳仕朋', 'Chen Shih-Peng', 'RP', 'L', 140, 72, 40, 'SI66 SL68 CH64'],
      ['黃保羅', 'Huang Pao-Lo', 'RP', 'R', 148, 60, 30, 'FF72 SL66'],
      ['李吳永勤', 'Li-Wu Yung-Chin', 'RP', 'R', 146, 62, 30, 'FF68 CU66'],
      ['賴鴻誠', 'Lai Hung-Cheng', 'RP', 'R', 150, 56, 30, 'FF74 SL66'],
    ],
  },
  {
    id: 'dragons', name: '味全龍', en: 'Wei Chuan Dragons', short: '味全', abbr: 'WCD',
    color: '#D0112B', color2: '#5A0A14', text: '#ffffff', city: '台北',
    lineup: [
      ['郭天信', 'Kuo Tien-Hsin', 'CF', 'L', 74, 40, 60, 90, 82, 70],
      ['李凱威', 'Li Kai-Wei', '2B', 'L', 72, 48, 64, 68, 86, 72],
      ['朱育賢', 'Chu Yu-Hsien', '1B', 'L', 70, 80, 60, 35, 62, 60],
      ['吉力吉撈·鞏冠', 'Giljegiljaw Kungkuan', 'DH', 'R', 66, 90, 54, 40, 55, 60],
      ['劉基鴻', 'Liu Chi-Hung', '3B', 'R', 74, 66, 60, 55, 74, 74],
      ['陳子豪', 'Chen Tzu-Hao', 'LF', 'R', 68, 70, 56, 55, 64, 68],
      ['林孝程', 'Lin Hsiao-Cheng', 'RF', 'L', 66, 50, 56, 76, 72, 68],
      ['張政禹', 'Chang Cheng-Yu', 'SS', 'R', 64, 48, 54, 66, 82, 78],
      ['林辰勳', 'Lin Chen-Hsun', 'C', 'R', 58, 50, 52, 40, 74, 76],
    ],
    bench: [
      ['劉俊緯', 'Liu Chun-Wei', 'IF', 'R', 62, 48, 54, 64, 74, 70],
      ['張祐銘', 'Chang Yu-Ming', 'OF', 'L', 62, 52, 54, 70, 70, 66],
    ],
    sp: [
      ['蔣銲', 'John Gant', 'SP', 'R', 150, 70, 92, 'FF74 CH76 SL70 CU66'],
      ['梅賽鍶', 'Cristopher Mercedes', 'SP', 'L', 146, 70, 88, 'FF70 SL72 CH70'],
      ['伍鐸', 'Bryan Woodall', 'SP', 'R', 146, 74, 90, 'SI74 SL72 CH70'],
      ['鋼龍', 'Drew Gagnon', 'SP', 'R', 148, 68, 86, 'FF72 SL70 CU66 CH64'],
      ['陳冠偉', 'Chen Kuan-Wei', 'SP', 'R', 145, 64, 76, 'FF68 SL66 FS66'],
    ],
    rp: [
      ['林凱威', 'Lin Kai-Wei', 'CL', 'R', 152, 58, 25, 'FF80 SL72'],
      ['曹祐齊', 'Tsao Yu-Chi', 'RP', 'R', 147, 62, 30, 'FF72 SL68'],
      ['郭郁政', 'Kuo Yu-Cheng', 'RP', 'R', 148, 60, 30, 'FF72 FS66'],
      ['陳禹勳', 'Chen Yu-Hsun', 'RP', 'R', 145, 70, 30, 'FF66 SL72 SI66'],
    ],
  },
  {
    id: 'hawks', name: '台鋼雄鷹', en: 'TSG Hawks', short: '台鋼', abbr: 'TSG',
    color: '#0E6B54', color2: '#C99A2E', text: '#ffffff', city: '高雄',
    lineup: [
      ['曾子祐', 'Tseng Tzu-Yu', 'SS', 'R', 70, 55, 58, 75, 78, 76],
      ['陳文杰', 'Chen Wen-Chieh', 'CF', 'L', 70, 48, 60, 82, 84, 72],
      ['王柏融', 'Wang Po-Jung', 'LF', 'L', 80, 72, 72, 50, 62, 64],
      ['魔鷹', 'Steven Moya', '1B', 'L', 64, 90, 48, 40, 55, 66],
      ['吳念庭', 'Wu Nien-Ting', '2B', 'L', 72, 60, 66, 60, 74, 70],
      ['王博玄', 'Wang Po-Hsuan', '3B', 'R', 66, 58, 56, 55, 72, 72],
      ['郭阜林', 'Kuo Fu-Lin', 'DH', 'L', 66, 62, 58, 40, 55, 60],
      ['藍寅倫', 'Lan Yin-Lun', 'RF', 'R', 64, 56, 54, 72, 72, 70],
      ['張肇元', 'Chang Chao-Yuan', 'C', 'R', 58, 52, 52, 40, 72, 74],
    ],
    bench: [
      ['劉時豪', 'Liu Shih-Hao', 'C', 'R', 56, 50, 50, 40, 72, 74],
      ['杜家明', 'Tu Chia-Ming', 'IF', 'R', 60, 50, 52, 60, 70, 68],
      ['葉保弟', 'Yeh Pao-Ti', 'OF', 'L', 60, 52, 52, 72, 70, 66],
    ],
    sp: [
      ['後勁', 'Bradin Hagens', 'SP', 'R', 150, 68, 90, 'FF72 CU72 CH70 SL66'],
      ['艾速特', 'Eric Stout', 'SP', 'L', 146, 66, 82, 'FF70 SL72 CH64'],
      ['坎南', 'David Buchanan', 'SP', 'R', 145, 72, 88, 'SI72 CH70 CU66 SL64'],
      ['黃子鵬', 'Huang Tzu-Peng', 'SP', 'R', 135, 76, 80, 'SI72 SL74 CH66'],
      ['陳柏清', 'Chen Po-Ching', 'SP', 'L', 142, 64, 76, 'FF66 SL68 CH64'],
    ],
    rp: [
      ['王躍霖', 'Wang Yao-Lin', 'CL', 'R', 150, 58, 25, 'FF76 SL70'],
      ['王維中', 'Wang Wei-Chung', 'RP', 'L', 148, 60, 35, 'FF72 SL70 CH62'],
      ['施子謙', 'Shih Tzu-Chien', 'RP', 'R', 147, 64, 30, 'FF70 SL66'],
      ['黃群', 'Huang Chun', 'RP', 'R', 146, 62, 30, 'FF70 FS66'],
    ],
  },
];
if (typeof module !== 'undefined') module.exports = window.CPBL_TEAMS;
