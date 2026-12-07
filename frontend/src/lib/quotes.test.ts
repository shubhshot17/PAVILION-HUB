import { describe, expect, it } from 'vitest'
import { CRICKET_QUOTES, pickQuote } from './quotes'

describe('cricket quotes', () => {
  it('has between 10 and 15 quotes, each with text and an author', () => {
    expect(CRICKET_QUOTES.length).toBeGreaterThanOrEqual(10)
    expect(CRICKET_QUOTES.length).toBeLessThanOrEqual(15)
    for (const quote of CRICKET_QUOTES) {
      expect(quote.text.trim().length).toBeGreaterThan(0)
      expect(quote.author.trim().length).toBeGreaterThan(0)
    }
  })

  it('picks a quote from the list', () => {
    expect(CRICKET_QUOTES).toContainEqual(pickQuote())
  })
})
