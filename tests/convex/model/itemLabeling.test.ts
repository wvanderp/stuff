import { describe, expect, it } from 'vitest'
import { itemLabelingInput } from '../../../convex/model/itemLabeling'

describe('itemLabelingInput', () => {
  it('passes current item details and every available photo to the labeling flow', () => {
    const input = itemLabelingInput({
      title: '',
      description: 'Label printer',
      keywords: ['office', 'thermal'],
      identifiers: ['ITEM-001'],
      photoUrls: [
        { url: 'https://example.com/front.jpg' },
        { url: null },
        { url: 'https://example.com/back.jpg' },
      ],
    })

    expect(input.photoUrls).toEqual(['https://example.com/front.jpg', 'https://example.com/back.jpg'])
    expect(input.prompt).toContain('- title: (empty)')
    expect(input.prompt).toContain('- description: Label printer')
    expect(input.prompt).toContain('- tags: office, thermal')
    expect(input.prompt).toContain('- identifiers: ITEM-001')
  })
})
