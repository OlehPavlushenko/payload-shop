// Cards sent in short form (components/SearchPanel/query trimCard: «Підібрали для вас», search, articles, promo) keep
// the colour swatches under the price: the first photo of every option, and only two plain photos. Vitest.
import { describe, expect, it } from 'vitest'

import { defaultChoice, optionPhotos } from '@/components/product/variantPhotos'
import { trimCard } from '@/components/SearchPanel/query'
import { optionText } from '@/lib/swatch'

const photo = (id: number, option?: number) => ({
  id: String(id),
  image: { id, url: `/m/${id}.jpg`, alt: 'x', thumbnailURL: `/m/${id}-t.jpg`, filesize: 1 },
  ...(option
    ? { variantOption: { id: option, label: `Колір ${option}`, swatch: '#000', variantType: 7 } }
    : {}),
})

describe('trimCard', () => {
  it('keeps a photo of every colour', () => {
    const p = {
      enableVariants: true,
      gallery: [photo(1), photo(2, 10), photo(3, 10), photo(4, 11), photo(5), photo(6, 12)],
    }
    const card = trimCard(p as never)
    expect(card.gallery.map((g) => g.image.id)).toEqual([1, 2, 4, 6])
    expect(optionPhotos(card.gallery as never)).toEqual(optionPhotos(p.gallery as never))
    expect(optionPhotos(card.gallery as never)[0].typeId).toBe(7)
    expect(card.gallery[0].image).not.toHaveProperty('filesize')
  })
  it('a product without variants keeps two photos', () => {
    const card = trimCard({ gallery: [photo(1), photo(2), photo(3, 10)] } as never)
    expect(card.gallery.map((g) => g.image.id)).toEqual([1, 2])
  })
})

describe('defaultChoice and optionText', () => {
  it('opens the cheapest variant, on equal prices the first photo’s', () => {
    const v = (id: number, option: number, price: number) => ({
      id,
      options: [option],
      priceInUAH: price,
    })
    const gallery = [photo(1, 11), photo(2, 10)] as never
    const pick = (list: object[]) => [...(list as never[])].sort(defaultChoice(gallery))[0]
    expect(pick([v(1, 10, 500), v(2, 11, 500)])).toMatchObject({ id: 2 })
    expect(pick([v(1, 10, 400), v(2, 11, 500)])).toMatchObject({ id: 1 })
  })
  it('names a part’s colour only', () => {
    expect(optionText('Колір коробки', 'Рожева')).toBe('Колір коробки: рожева')
    expect(optionText('Колір', 'Рожевий')).toBe('Рожевий')
    expect(optionText('Розмір', '250 г')).toBe('250 г')
  })
})
