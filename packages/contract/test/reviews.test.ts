import { describe, expect, it } from 'vitest'
import { rateVisitMessage, suggestedReviewReply, topReviewTopic } from '../src/rules'

const five = (...comments: string[]) => [...comments, ...Array<string>(5 - comments.length).fill('ok')]

describe('topReviewTopic', () => {
  it('counts a review once however often it names the subject, in either language', () => {
    expect(topReviewTopic(five('Wait, wait, waiting', 'التأخير في التسليم', 'فالانتظار طويل'))).toEqual({
      topic: 'waiting', mentions: 3, of: 5,
    })
    expect(topReviewTopic(five('السِّعر أعلى', 'بالأسعار', 'Overcharged'))?.topic).toBe('price')
    expect(topReviewTopic(five('التواصل ضعيف', 'لم يتصل أحد', 'nobody called'))?.topic).toBe('communication')
    expect(topReviewTopic(five('الجودة', 'نفس العطل', 'poor repair'))?.topic).toBe('quality')
    expect(topReviewTopic(five('السيارة وسخة', 'النظافة', 'dirty seats'))?.topic).toBe('cleanliness')
  })

  it('says nothing from too few reviews, too few mentions, or words that only look alike', () => {
    expect(topReviewTopic(['wait', 'wait', 'wait', 'wait'])).toBeNull()
    expect(topReviewTopic(five('wait', 'wait'))).toBeNull()
    expect(topReviewTopic(five('the latest car', 'later', 'latest'))).toBeNull()
    expect(topReviewTopic(five('العطلة', 'عطلة', 'في العطلة'))).toBeNull()
  })
})

describe('the wording', () => {
  it('thanks or apologises by first name, and copes with none', () => {
    expect(suggestedReviewReply(5, 'محمد حسن', 'ar')).toBe('شكراً محمد! سعدنا بخدمتك ونراك في الزيارة القادمة.')
    expect(suggestedReviewReply(4, null, 'ar')).toMatch(/^شكراً لك!/)
    expect(suggestedReviewReply(3, 'Omar Saleh', 'en')).toMatch(/^We are sorry, Omar\./)
    expect(suggestedReviewReply(2, ' ', 'en')).toMatch(/^We are sorry\./)
  })

  it('names the job in the request for a rating', () => {
    expect(rateVisitMessage('ar', 'JC-1').body).toContain('JC-1')
    expect(rateVisitMessage('en', 'JC-1').body).toContain('JC-1')
  })
})
