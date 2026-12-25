// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): «Переїзд» reading old shops' exports (lib/migration/read.server) —
// WooCommerce's product CSV (a variable product with variations → one product with options), Prom's table export
// (Ukrainian headers, repeated characteristic columns, «ID_групи_різновидів», «+ / -» availability) and Horoshop's
// («Батьківський артикул»), and a YML feed with group_id. No database.
import { describe, expect, it } from 'vitest'

import { readCatalogue } from '@/lib/migration/read.server'
import { webliumText } from '@/lib/migration/readWeblium.server'

const csv = (rows: string[][]) =>
  Buffer.from(rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n'))

describe('WooCommerce CSV', () => {
  it('a variable product and its variations become one product with options', async () => {
    const file = csv([
      [
        'ID',
        'Type',
        'SKU',
        'Name',
        'Published',
        'Short description',
        'Description',
        'Sale price',
        'Regular price',
        'Categories',
        'Images',
        'Parent',
        'Stock',
        'In stock?',
        'Brands',
        'Attribute 1 name',
        'Attribute 1 value(s)',
      ],
      [
        '10',
        'simple',
        'T-1',
        'Чай зелений',
        '1',
        '',
        '<p>Смачний</p>',
        '',
        '120',
        'Напої > Чай',
        'https://a.ua/1.jpg, https://a.ua/2.jpg',
        '',
        '7',
        '1',
        'Greenfield',
        '',
        '',
      ],
      [
        '20',
        'variable',
        'K-1',
        'Кава',
        '1',
        '',
        'Арабіка',
        '',
        '',
        'Напої > Кава',
        'https://a.ua/k.jpg',
        '',
        '',
        '1',
        '',
        'Вага',
        '250 г, 1 кг',
      ],
      [
        '21',
        'variation',
        'K-1-250',
        'Кава - 250 г',
        '1',
        '',
        '',
        '199',
        '249',
        '',
        '',
        'id:20',
        '5',
        '1',
        '',
        'Вага',
        '250 г',
      ],
      [
        '22',
        'variation',
        'K-1-1000',
        'Кава - 1 кг',
        '1',
        '',
        '',
        '',
        '699',
        '',
        '',
        'id:20',
        '0',
        '0',
        '',
        'Вага',
        '1 кг',
      ],
    ])
    const c = await readCatalogue(file, 'wc-product-export.csv')
    // The whole catalogue pinned (written before lib/migration/read.server was split)
    expect(c).toMatchSnapshot()
    expect(c.kind).toBe('woocommerce')
    expect(c.products).toHaveLength(2)
    const tea = c.products.find((p) => p.title === 'Чай зелений')!
    expect(tea).toMatchObject({
      sku: 'T-1',
      price: 12000,
      stock: 7,
      vendor: 'Greenfield',
      categoryPath: ['Напої', 'Чай'],
    })
    expect(tea.pictures).toEqual(['https://a.ua/1.jpg', 'https://a.ua/2.jpg'])
    const coffee = c.products.find((p) => p.title === 'Кава')!
    expect(coffee.options).toEqual([{ name: 'Вага', values: ['250 г', '1 кг'] }])
    expect(coffee.variants.map((v) => [v.values, v.price, v.oldPrice, v.stock])).toEqual([
      [['250 г'], 19900, 24900, 5],
      [['1 кг'], 69900, null, 0],
    ])
    expect(coffee.description).toBe('Арабіка')
  })
})

describe('Prom table export', () => {
  it('reads Ukrainian headers, characteristics and variant groups', async () => {
    const head = [
      'Код_товару',
      'Назва_позиції',
      'Опис',
      'Ціна',
      'Валюта',
      'Посилання_зображення',
      'Наявність',
      'Кількість',
      'Назва_групи',
      'Виробник',
      'Ідентифікатор_товару',
      'ID_групи_різновидів',
      'Продукт_на_сайті',
      'Назва_Характеристики',
      'Одиниця_виміру_Характеристики',
      'Значення_Характеристики',
      'Назва_Характеристики',
      'Одиниця_виміру_Характеристики',
      'Значення_Характеристики',
    ]
    const file = Buffer.from(
      '﻿' +
        [
          head,
          [
            'S-1',
            'Футболка червона S',
            'Бавовна',
            '350',
            'UAH',
            'https://img.ua/r.jpg',
            '+',
            '',
            'Одяг',
            'Brand',
            '1001',
            '77',
            'https://shop.prom.ua/p1001-futbolka.html',
            'Колір',
            '',
            'Червоний',
            'Розмір',
            '',
            'S',
          ],
          [
            'S-2',
            'Футболка червона M',
            'Бавовна',
            '350',
            'UAH',
            'https://img.ua/r.jpg',
            '-',
            '',
            'Одяг',
            'Brand',
            '1002',
            '77',
            'https://shop.prom.ua/p1002-futbolka.html',
            'Колір',
            '',
            'Червоний',
            'Розмір',
            '',
            'M',
          ],
          [
            'C-1',
            'Чашка',
            '',
            '1 200,50',
            'UAH',
            'https://img.ua/c.jpg https://img.ua/c2.jpg',
            '+',
            '3',
            'Посуд',
            '',
            '2001',
            '',
            'https://shop.prom.ua/p2001-chashka.html',
            'Обʼєм',
            'мл',
            '300',
            '',
            '',
            '',
          ],
        ]
          .map((r) => r.join(';'))
          .join('\r\n'),
    )
    const c = await readCatalogue(file, 'export-products.csv')
    // The whole catalogue pinned (written before lib/migration/read.server was split)
    expect(c).toMatchSnapshot()
    expect(c.kind).toBe('prom')
    const shirt = c.products.find((p) => p.variants.length)!
    expect(shirt.title).toBe('Футболка червона')
    expect(shirt.options).toEqual([{ name: 'Розмір', values: ['S', 'M'] }])
    expect(shirt.params).toEqual([{ name: 'Колір', value: 'Червоний', unit: undefined }])
    expect(shirt.variants.map((v) => v.stock)).toEqual([100, 0])
    expect(shirt.urls).toHaveLength(2)
    const cup = c.products.find((p) => p.title === 'Чашка')!
    expect(cup).toMatchObject({ price: 120050, stock: 3, categoryPath: ['Посуд'] })
    expect(cup.params).toEqual([{ name: 'Обʼєм', value: '300', unit: 'мл' }])
    expect(cup.pictures).toHaveLength(2)
  })
})

describe('Horoshop export', () => {
  it('groups rows by the parent SKU', async () => {
    const file = Buffer.from(
      [
        'Артикул;Назва (UA);Ціна;Стара ціна;Розділ;Фото;Бренд;Наявність;Батьківський артикул',
        'H-1;Крем 50 мл;300;400;Догляд > Обличчя;https://h.ua/1.jpg;Nivea;В наявності;H',
        'H-2;Крем 100 мл;500;;Догляд > Обличчя;https://h.ua/2.jpg;Nivea;Немає в наявності;H',
      ].join('\n'),
    )
    const c = await readCatalogue(file, 'horoshop.csv')
    // The whole catalogue pinned (written before lib/migration/read.server was split)
    expect(c).toMatchSnapshot()
    expect(c.kind).toBe('horoshop')
    expect(c.products).toHaveLength(1)
    const p = c.products[0]
    expect(p.title).toBe('Крем')
    expect(p.options).toEqual([{ name: 'Варіант', values: ['50 мл', '100 мл'] }])
    expect(p.variants.map((v) => [v.price, v.oldPrice, v.stock])).toEqual([
      [30000, 40000, 100],
      [50000, null, 0],
    ])
    expect(p.categoryPath).toEqual(['Догляд', 'Обличчя'])
  })
})

describe('YML feed', () => {
  it('offers with group_id are variants; the category tree is kept', async () => {
    const yml = `<?xml version="1.0" encoding="UTF-8"?><yml_catalog><shop><name>Old</name><currencies><currency id="UAH" rate="1"/></currencies>
      <categories><category id="1">Косметика</category><category id="2" parentId="1">Креми</category></categories>
      <offers>
        <offer id="a1" group_id="g1" available="true"><name>Крем 50 мл</name><price>300</price><categoryId>2</categoryId><picture>https://x.ua/1.jpg</picture><param name="Обʼєм">50 мл</param><param name="Тип шкіри">Суха</param><url>https://old.ua/krem-50</url></offer>
        <offer id="a2" group_id="g1" available="false"><name>Крем 100 мл</name><price>500</price><oldprice>600</oldprice><categoryId>2</categoryId><param name="Обʼєм">100 мл</param><param name="Тип шкіри">Суха</param></offer>
      </offers></shop></yml_catalog>`
    const c = await readCatalogue(Buffer.from(yml), 'feed.xml')
    // The whole catalogue pinned (written before lib/migration/read.server was split)
    expect(c).toMatchSnapshot()
    expect(c.kind).toBe('yml')
    expect(c.categories).toEqual([
      { key: '1', title: 'Косметика', parentKey: null, url: null },
      { key: '2', title: 'Креми', parentKey: '1', url: null },
    ])
    const p = c.products[0]
    expect(p.options).toEqual([{ name: 'Обʼєм', values: ['50 мл', '100 мл'] }])
    expect(p.params).toEqual([{ name: 'Тип шкіри', value: 'Суха', unit: undefined }])
    expect(p.variants.map((v) => [v.price, v.oldPrice, v.stock])).toEqual([
      [30000, null, 100],
      [50000, 60000, 0],
    ])
  })
})

describe('Weblium CSV', () => {
  const head = [
    '❌ID',
    '❌Variant',
    'Name (en)',
    'Description (en)',
    'SEO Title (en)',
    'SEO Description (en)',
    'Visibility',
    'Availability Status',
    'Track Inventory',
    'Inventory Saldo',
    'SKU',
    'Old Price',
    'Sale Price',
    'Categories',
    'Images',
    '❌URL',
    'Option',
  ]
  const line = (s: string) =>
    `<span style="display:block" class="w-text-block ">\n<span class="w-text-content">${s}</span>\n</span>\n<br />\n`
  const bold = (s: string) => `<span style="font-weight:bold">${s}</span>`
  const row = (over: Record<string, string>) =>
    head.map(
      (h) =>
        ({
          Visibility: 'yes',
          'Availability Status': 'in_stock',
          'Track Inventory': 'no',
          'Old Price': '420',
          Categories: 'Фіджети, клікери, декор',
          ...over,
        })[h.replace('❌', '').replace(' (en)', '')] ?? '',
    )

  it('reads prices, the address, photos, SEO and the text', async () => {
    const c = await readCatalogue(
      csv([
        head,
        row({
          ID: 'banana-3d',
          Variant: '305',
          Name: 'Банан',
          'Sale Price': '360',
          SKU: '049',
          'SEO Title': 'Банан 3D',
          Images:
            '[noname|gallery](http://s.example/a/original)\n[noname|gallery](http://s.example/b/original)',
          URL: 'https://x.ua/shop/banana-3d?variant=305',
          Description:
            line(`${bold('Банан')} із шкіркою`) +
            line(`${bold('✨ У комплекті')}:`) +
            line('* шкірка') +
            line('* банан') +
            line(bold('Характеристики')) +
            line('Матеріал: PLA-пластик.'),
        }),
      ]),
      'x.csv',
    )
    expect(c.kind).toBe('weblium')
    expect(c.products).toHaveLength(1)
    expect(c.products[0]).toMatchObject({
      slug: 'banana-3d',
      price: 36000,
      oldPrice: 42000,
      stock: 100,
      sku: '049',
      hidden: false,
      seo: { title: 'Банан 3D' },
      categoryPath: ['Фіджети, клікери, декор'],
      pictures: ['https://s.example/a/original', 'https://s.example/b/original'],
      params: [{ name: 'Матеріал', value: 'PLA-пластик' }],
      description:
        '<p><strong>Банан</strong> із шкіркою</p><h3>У комплекті</h3><ul><li>шкірка</li><li>банан</li></ul>',
    })
  })

  it('groups variants, moves their shared SKU to the product and warns about one SKU on two products', async () => {
    const c = await readCatalogue(
      csv([
        head,
        row({
          ID: 'a',
          Variant: '1',
          Name: 'Нічник «Олень у горах»',
          SKU: '029',
          Option: 'Живлення: USB (5 В, шнур)',
        }),
        row({
          ID: 'a',
          Variant: '2',
          Name: 'Нічник «Олень у горах»',
          SKU: '029',
          Option: 'Живлення: розетка',
          'Old Price': '900',
        }),
        row({
          ID: 'b',
          Variant: '3',
          Name: 'Інший',
          SKU: '029',
          'Availability Status': 'out_of_stock',
          Visibility: 'no',
        }),
      ]),
      'x.csv',
    )
    const [a, b] = c.products
    expect(a).toMatchObject({ title: 'Нічник «Олень у горах»', sku: '029', price: 42000 })
    expect(a.options).toEqual([{ name: 'Живлення', values: ['USB (5 В, шнур)', 'Розетка'] }])
    expect(a.variants.map((v) => [v.price, v.sku])).toEqual([
      [42000, null],
      [90000, null],
    ])
    expect(b).toMatchObject({ slug: 'b', stock: 0, hidden: true })
    expect(c.warnings[0]).toContain('029')
  })
})

describe('Weblium text outside the usual blocks', () => {
  it('keeps headings, tags with attributes and loose text', () => {
    const { html } = webliumText(
      '<h2>Заголовок</h2><p class="x">Опис</p>Без тега<ul class="a"><li>Раз</li></ul>',
    )
    expect(html).toBe('<h3>Заголовок</h3><p>Опис</p><p>Без тега</p><ul><li>Раз</li></ul>')
  })
})

describe('Variants that differ only by an option', () => {
  it('Horoshop: one title stays whole, one SKU on every variant is the product’s', async () => {
    const file = csv([
      ['Артикул', 'Родительский артикул', 'Название', 'Цена', 'Цвет', 'Наличие'],
      ['T-1', 'T', 'Футболка біла', '500', 'Чорний', 'В наличии'],
      ['T-1', 'T', 'Футболка біла', '500', 'Синій', 'В наличии'],
    ])
    const { products } = await readCatalogue(file, 'horoshop.csv')
    expect(products.map((p) => p.title)).toEqual(['Футболка біла'])
    expect(products[0].sku).toBe('T-1')
  })
})
