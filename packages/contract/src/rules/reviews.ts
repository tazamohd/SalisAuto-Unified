/** Customer reviews (BOARD-029): which are low, what to ask and answer, and
 *  which subject keeps coming up. Pure: no I/O and no clock. */

/** A review with this many stars or fewer is a low one. */
export const LOW_REVIEW_MAX = 3

/** The longest message in a customer's thread; an answer to a review is one. */
export const PORTAL_MESSAGE_MAX = 2000

/** What the page's totals look back over; its heading says «90 days». */
export const REVIEW_SUMMARY_DAYS = 90

/** The notice a customer gets in their app once a finished visit is paid. */
export function rateVisitMessage(language: 'en' | 'ar', jobCode: string): { title: string; body: string } {
  return language === 'ar'
    ? { title: 'كيف كانت زيارتك؟', body: `قيّم خدمة مركبتك (أمر العمل ${jobCode}) من صفحة الفواتير.` }
    : { title: 'How was your visit?', body: `Rate the work on your vehicle (job ${jobCode}) from the Invoices page.` }
}

/** The first draft of an answer, for staff to send or rewrite. */
export function suggestedReviewReply(rating: number, customerName: string | null, language: 'en' | 'ar'): string {
  const first = (customerName ?? '').trim().split(/\s+/)[0] ?? ''
  if (language === 'ar') {
    return rating <= LOW_REVIEW_MAX
      ? `${first ? `نعتذر يا ${first}` : 'نعتذر لك'}، سيتواصل معك مدير الفرع اليوم لمراجعة ما حدث.`
      : `شكراً${first ? ` ${first}` : ' لك'}! سعدنا بخدمتك ونراك في الزيارة القادمة.`
  }
  return rating <= LOW_REVIEW_MAX
    ? `We are sorry${first ? `, ${first}` : ''}. The branch manager will contact you today to go over what happened.`
    : `Thank you${first ? `, ${first}` : ''}! It was a pleasure to serve you, and we look forward to your next visit.`
}

export const REVIEW_TOPICS = ['waiting', 'price', 'communication', 'quality', 'cleanliness'] as const
export type ReviewTopic = (typeof REVIEW_TOPICS)[number]

/** The beginnings of the words that name each subject; one that ends in `$` is
 *  the whole word («عطل» is a fault, «عطلة» a holiday). Arabic ones are written
 *  the way `wordsOf` leaves them: no vowel marks, and one form of alef, yeh and
 *  teh marbuta. */
const TOPIC_WORDS: Readonly<Record<ReviewTopic, readonly string[]>> = {
  waiting: ['انتظ', 'منتظر', 'ننتظر', 'تاخر', 'تاخير', 'متاخر', 'بطي', 'wait', 'delay', 'late$', 'slow'],
  price: ['سعر', 'اسعار', 'غالي', 'تكلف', 'مبلغ', 'فاتور', 'price', 'pricing', 'pricey', 'expensive', 'cost', 'overcharg', 'invoice', 'bill'],
  communication: ['تواصل', 'يتواصل', 'اتصل', 'اتصال', 'يتصل', 'communicat', 'call', 'inform', 'respon', 'contact'],
  quality: ['جوده', 'اصلاح', 'تصليح', 'خلل', 'عطل$', 'quality', 'repair', 'workmanship', 'fault', 'broke'],
  cleanliness: ['نظاف', 'نظيف', 'وسخ', 'متسخ', 'غبار', 'clean', 'dirt', 'dust', 'stain'],
}

const names = (word: string, start: string): boolean =>
  start.endsWith('$') ? word === start.slice(0, -1) : word.startsWith(start)

/** The words of a comment, each also without the letters Arabic joins to its
 *  front («والانتظار» is also «انتظار»). */
function wordsOf(text: string): string[] {
  const plain = text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
  return plain
    .split(/[^\p{L}]+/u)
    .filter(Boolean)
    .flatMap((word) => {
      const bare = word.replace(/^[وف]?(?:لل|[بكل]?ال)/, '')
      const joined = word.replace(/^[وف]/, '')
      return [word, bare, joined, joined.replace(/^[بل]/, '')]
    })
}

/** How many reviews below five stars are read, how few are too few to say
 *  anything, and how often a subject has to come up. */
export const REVIEW_TOPIC_SAMPLE = 10
export const REVIEW_TOPIC_MIN_REVIEWS = 5
export const REVIEW_TOPIC_MIN_MENTIONS = 3

export interface ReviewTopicCount {
  topic: ReviewTopic
  /** Reviews that name it, each counted once. */
  mentions: number
  /** Reviews read. */
  of: number
}

/** The subject most of these comments name, or null when there are too few
 *  comments or no subject comes up often enough. It counts words and nothing
 *  else: whether the customer praised or complained is not judged. */
export function topReviewTopic(comments: readonly string[]): ReviewTopicCount | null {
  if (comments.length < REVIEW_TOPIC_MIN_REVIEWS) return null
  const spoken = comments.map(wordsOf)
  const counts = REVIEW_TOPICS.map((topic) => ({
    topic,
    mentions: spoken.filter((words) =>
      words.some((word) => TOPIC_WORDS[topic].some((start) => names(word, start))),
    ).length,
    of: comments.length,
  }))
  const top = counts.reduce((best, next) => (next.mentions > best.mentions ? next : best))
  return top.mentions >= REVIEW_TOPIC_MIN_MENTIONS ? top : null
}
