/**
 * النصوص التحفيزية القرآنية والنبوية والآثار المعروضة في لوحة الطالب.
 */

export type MotivationalQuoteType = 'ayah' | 'hadith' | 'athar' | 'poem';

export interface MotivationalQuote {
  id: number;
  type: MotivationalQuoteType;
  intro?: string;
  text: string;
  footnote?: string;
  source: string;
}

export const MOTIVATIONAL_QUOTE_LABELS: Record<MotivationalQuoteType, string> = {
  ayah: 'آية كريمة',
  hadith: 'حديث شريف',
  athar: 'أثر',
  poem: 'بيت شعر',
};

export const MOTIVATIONAL_QUOTES: readonly MotivationalQuote[] = [
  {
    id: 1,
    type: 'ayah',
    text: 'وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ',
    source: 'النجم: 39',
  },
  {
    id: 2,
    type: 'ayah',
    text: 'فَاصْبِرْ ۖ إِنَّ الْعَاقِبَةَ لِلْمُتَّقِينَ',
    source: 'هود: 49',
  },
  {
    id: 3,
    type: 'ayah',
    text: 'فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ',
    source: 'هود: 115',
  },
  {
    id: 4,
    type: 'ayah',
    text: 'وَيَوْمَئِذٍ يَفْرَحُ الْمُؤْمِنُونَ',
    source: 'الروم: 4',
  },
  {
    id: 5,
    type: 'ayah',
    text: 'إِن يَعْلَمِ اللَّهُ فِي قُلُوبِكُمْ خَيْرًا يُؤْتِكُمْ خَيْرًا مِّمَّا أُخِذَ مِنكُمْ',
    source: 'الأنفال: 70',
  },
  {
    id: 6,
    type: 'poem',
    text: 'عالِجْ فؤادَكَ بالكتابِ فإنّما ‖ طِبُّ القلوبِ تلاوةُ القرآنِ',
    source: '',
  },
  {
    id: 7,
    type: 'hadith',
    intro: 'قال رسول الله ﷺ:',
    text: '«خيرُكم مَن تعلَّمَ القرآنَ وعلَّمَه»',
    footnote: 'قال أبو عبد الرحمن السُّلَمي -وكان يُقرئ أربعين سنة-: «وذاك الذي أقعدني مقعدي هذا».',
    source: 'رواه البخاري',
  },
  {
    id: 8,
    type: 'hadith',
    intro: 'بشّر النبيُّ ﷺ قارئَ القرآن فقال:',
    text: '«مَن قرأ حرفًا من كتاب الله فله به حسنةٌ، والحسنةُ بعشرِ أمثالها، لا أقول (الم) حرفٌ، ولكن أَلِفٌ حرفٌ، ولامٌ حرفٌ، وميمٌ حرفٌ»',
    source: 'رواه الترمذي',
  },
  {
    id: 9,
    type: 'hadith',
    intro: 'قال رسول الله ﷺ:',
    text: '«الماهرُ بالقرآنِ مع السَّفَرةِ الكرامِ البرَرةِ، والذي يقرؤه ويتتعتعُ فيه وهو عليه شاقٌّ له أجرانِ»',
    source: 'متفق عليه',
  },
  {
    id: 10,
    type: 'hadith',
    intro: 'قال النبي ﷺ:',
    text: '«يُقالُ لصاحبِ القرآنِ: اقرأْ وارتقِ ورتِّلْ كما كنتَ ترتِّلُ في الدنيا، فإنَّ منزلتَك عندَ آخرِ آيةٍ تقرؤها»',
    source: 'رواه أبو داود والترمذي',
  },
  {
    id: 11,
    type: 'athar',
    text: '«بئسَ صاحبُ القرآنِ أنا إذا أُتِيَ الإسلامُ مِن قِبَلي!»',
    source: 'سالم مولى أبي حذيفة رضي الله عنه يوم اليمامة',
  },
];
