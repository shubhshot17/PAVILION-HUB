import { describe, expect, it } from 'vitest'
import { csvContent, standingsExportRows } from './exports'

describe('CSV exports', () => {
  it('quotes cells and neutralizes spreadsheet formulas in text', () => {
    expect(csvContent([
      ['Player', 'Team'],
      ['=HYPERLINK("https://example.com")', 'A, "B"'],
    ])).toBe('"Player","Team"\r\n"\'=HYPERLINK(""https://example.com"")","A, ""B"""')
  })

  it('exports every standings metric with a stable header', () => {
    expect(standingsExportRows('Cup', [{
      teamId: 'team-1',
      name: 'Team One',
      shortName: 'ONE',
      color: '#000000',
      played: 4,
      won: 3,
      lost: 1,
      tied: 0,
      noResult: 0,
      points: 6,
      netRunRate: 1.23456,
    }])).toEqual([
      ['Tournament', 'Position', 'Team', 'Played', 'Won', 'Lost', 'Tied', 'No result', 'Points', 'Net run rate'],
      ['Cup', 1, 'Team One', 4, 3, 1, 0, 0, 6, 1.235],
    ])
  })
})
