// The theme editor itself (client part of ./index.tsx): controls on the left — preset cards (ThemePresets
// PresetCards), accent, colours by role (themes/presets COLOR_ROLES), fonts, corner radius, paper grain, logo and
// favicon, links to the menu / footer forms — and the storefront in a frame on the right. Every change is turned into CSS by lib/theme themeCss and
// posted into the frame (components/ThemePreview listens there), so the owner sees it before saving. Warns when text
// colours read badly (lib/theme contrast). «Зберегти» = POST /api/globals/site-theme (+ /api/globals/header for
// the logo / favicon, uploaded into Media first). The second tab «Сторінки» is the page builder (./PageBuilder): it
// drives the same frame (a page's draft) and the theme draft keeps applying there. Styles in ./index.scss.
'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { PresetCards } from '@/components/admin/ThemePresets'
import { PageBuilder, type BuilderData } from './PageBuilder'
import { contrast, isHex, presetOf, themeAttrs, themeCss, type ThemeChoice } from '@/lib/theme'
import {
  BASE_FONTS,
  COLOR_ROLES,
  FONT_CHOICES,
  RADII,
  presetColor,
  type ColorRole,
  type RadiusKey,
} from '@/themes/presets'

import '@/components/admin/ThemePresets/index.scss'

export type Picture = { id: number | string; url: string; name: string }

type Draft = {
  preset: string | null
  accent: string | null
  radius: string | null
  buttons: string | null
  headerLayout: string | null
  cardStyle: string | null
  productLayout: string | null
  footerStyle: string | null
  colors: Record<string, string | null>
  fonts: { heading: string | null; body: string | null; accent: string | null }
  grain: string | null
}

/** The shape and layout choices («Лише набір» clears them with the colours). */
const LOOK_KEYS = ['buttons', 'headerLayout', 'cardStyle', 'productLayout', 'footerStyle'] as const

type Props = {
  initial: Draft
  logo: Picture | null
  favicon: Picture | null
  pages: { path: string; label: string }[]
  builder: BuilderData
}

/** Where the header / footer texts live (the «Шапка й підвал» section) */
const CONTENT_LINKS = [
  { href: '/admin/globals/header', label: 'Меню', text: 'пункти меню й випадаючі списки' },
  {
    href: '/admin/globals/header',
    label: 'Оголошення й біжучий рядок',
    text: 'над шапкою й під меню',
  },
  {
    href: '/admin/globals/search-panel',
    label: 'Пошук на сайті',
    text: 'популярні запити й панель пошуку',
  },
  {
    href: '/admin/globals/footer',
    label: 'Підвал',
    text: 'колонки посилань, контакти, соцмережі, кнопка звʼязку',
  },
]

const DEVICES = {
  desktop: { label: 'Компʼютер', width: 1280 },
  phone: { label: 'Телефон', width: 390 },
} as const
type Device = keyof typeof DEVICES

const fontLabel = (key: string) =>
  FONT_CHOICES.find((f) => f.key === key)?.label.split(' — ')[0] ?? key

/** One colour: the picker, the hex code and «↺» back to the preset's colour (kept in place, hidden when unset). */
function ColorRow({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string
  value: string | null
  fallback: string
  onChange: (v: string | null) => void
}) {
  const [text, setText] = useState(value ?? '')
  // A change from outside (picker, preset, «Скасувати») replaces what was typed
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText(value ?? '')
  }
  const bad = !!text && !isHex(text)
  return (
    <div className="theme-editor__color">
      <input
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        type="color"
        value={value && isHex(value) ? value : fallback}
      />
      <span className="theme-editor__color-name">{label}</span>
      <input
        aria-invalid={bad || undefined}
        className="theme-editor__hex"
        onBlur={() => bad && setText(value ?? '')}
        onChange={(e) => {
          const v = e.target.value.trim()
          setText(v)
          if (!v) onChange(null)
          else if (isHex(v)) onChange(v.toLowerCase())
        }}
        placeholder={fallback}
        spellCheck={false}
        value={text}
      />
      <button
        aria-label={`${label}: як у наборі`}
        className="theme-editor__reset"
        data-hidden={!value || undefined}
        onClick={() => onChange(null)}
        title="Як у наборі"
        type="button"
      >
        ↺
      </button>
    </div>
  )
}

/** Logo / favicon: the picture, «Завантажити» and «Прибрати». Uploads into Media right away; saved with the theme. */
function PictureRow({
  label,
  hint,
  value,
  onChange,
  accept,
}: {
  label: string
  hint: string
  value: Picture | null
  onChange: (p: Picture | null) => void
  accept: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const upload = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('_payload', JSON.stringify({ alt: label }))
      const r = await fetch('/api/media', { method: 'POST', credentials: 'include', body: form })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.doc) throw new Error(j.errors?.[0]?.message || 'Не вдалося завантажити файл')
      onChange({ id: j.doc.id, url: j.doc.url ?? '', name: j.doc.filename ?? file.name })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="theme-editor__picture">
      <span className="theme-editor__thumb">
        {value?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- an admin thumbnail of any upload, SVG too
          <img alt="" src={value.url} />
        ) : (
          <small>немає</small>
        )}
      </span>
      <div>
        <b>{label}</b>
        <small>{error ?? hint}</small>
        <div className="theme-editor__picture-actions">
          <button
            className="theme-editor__link"
            disabled={busy}
            onClick={() => input.current?.click()}
            type="button"
          >
            {busy ? 'Завантажуємо…' : value ? 'Замінити' : 'Завантажити'}
          </button>
          {value && (
            <button className="theme-editor__link" onClick={() => onChange(null)} type="button">
              Прибрати
            </button>
          )}
        </div>
        <input
          accept={accept}
          hidden
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          ref={input}
          type="file"
        />
      </div>
    </div>
  )
}

export function Editor({ initial, logo: logo0, favicon: favicon0, pages, builder }: Props) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [pics, setPics] = useState({ logo: logo0, favicon: favicon0 })
  const [savedPics, setSavedPics] = useState({ logo: logo0, favicon: favicon0 })
  const [page, setPage] = useState(pages[0].path)
  const [device, setDevice] = useState<Device>('desktop')
  const [status, setStatus] = useState<{ tone: 'ok' | 'error' | 'busy'; text: string } | null>(null)
  const [frameKey, setFrameKey] = useState(0)
  // /admin/theme?tab=pages (the pointer on a page's edit form) opens the page builder
  const params = useSearchParams()
  const [mode, setMode] = useState<'look' | 'pages'>(
    params.get('tab') === 'pages' ? 'pages' : 'look',
  )
  // The page builder's frame address (a page's draft); the look tab uses the page tabs above the frame
  const [builderSrc, setBuilderSrc] = useState<string | null>(null)
  const postToFrame = useCallback(
    (msg: Record<string, unknown>) =>
      frame.current?.contentWindow?.postMessage(msg, location.origin),
    [],
  )
  const frame = useRef<HTMLIFrameElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  const { preset } = presetOf(draft as ThemeChoice)
  const css = useMemo(() => themeCss(draft as ThemeChoice), [draft])
  const attrs = useMemo(() => themeAttrs(draft as ThemeChoice), [draft])
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(saved) ||
    pics.logo?.id !== savedPics.logo?.id ||
    pics.favicon?.id !== savedPics.favicon?.id

  // The frame gets the CSS on every change and after every page load inside it («ready» from ThemePreview)
  const send = useCallback(
    () =>
      frame.current?.contentWindow?.postMessage(
        { type: 'theme-preview', css, attrs },
        location.origin,
      ),
    [css, attrs],
  )
  useEffect(() => {
    send()
    const onMessage = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.type === 'theme-preview-ready'
      )
        send()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [send])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) =>
      setBox({ w: e.contentRect.width, h: e.contentRect.height }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const width = DEVICES[device].width
  const scale = box.w ? Math.min(1, box.w / width) : 1

  const set = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setStatus(null)
  }
  const color = (role: ColorRole | 'accent') => {
    const own = role === 'accent' ? draft.accent : draft.colors[role]
    return own && isHex(own) ? own : presetColor(preset, role)
  }

  // Colour pairs that must stay readable (WCAG: 4.5 for text, 3 for big headings and buttons)
  const warnings = useMemo(() => {
    const out: string[] = []
    const check = (a: string, b: string, min: number, text: string) => {
      const c = contrast(a, b)
      if (c < min) out.push(`${text} (контраст ${c.toFixed(1)} : 1, треба від ${min})`)
    }
    check(color('text'), color('background'), 4.5, 'Текст погано видно на фоні сторінки')
    check(color('text'), color('card'), 4.5, 'Текст погано видно на картках')
    check(color('text'), color('band'), 4.5, 'Текст погано видно на смугах розділів')
    check(color('heading'), color('background'), 3, 'Заголовки зливаються з фоном')
    check(
      color('muted'),
      color('background'),
      4.5,
      'Другорядний текст (ціни зі знижкою, підписи) погано видно',
    )
    check(
      color('accent'),
      color('background'),
      3,
      'Колір акценту (кнопки, посилання) зливається з фоном',
    )
    check('#ffffff', color('cta'), 4.5, 'Білий напис на кнопці оформлення погано видно')
    check('#ffffff', color('ink'), 4.5, 'Білий текст на темних панелях погано видно')
    check(color('sale'), color('background'), 3, 'Колір знижки зливається з фоном')
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft])

  const save = async () => {
    setStatus({ tone: 'busy', text: 'Зберігаємо…' })
    try {
      const r = await fetch('/api/globals/site-theme', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.errors?.[0]?.message || 'Не вдалося зберегти тему')
      if (pics.logo?.id !== savedPics.logo?.id || pics.favicon?.id !== savedPics.favicon?.id) {
        const h = await fetch('/api/globals/header', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ logo: pics.logo?.id ?? null, favicon: pics.favicon?.id ?? null }),
        })
        const hj = await h.json().catch(() => ({}))
        if (!h.ok) throw new Error(hj.errors?.[0]?.message || 'Тему збережено, а логотип — ні')
        setSavedPics(pics)
        setFrameKey((k) => k + 1) // the logo is drawn by the server: load the page again
      }
      setSaved(draft)
      setStatus({ tone: 'ok', text: 'Збережено — покупці вже бачать нову тему' })
      router.refresh()
    } catch (e) {
      setStatus({ tone: 'error', text: (e as Error).message })
    }
  }

  const fontSelect = (role: 'heading' | 'body' | 'accent', label: string) => {
    const base = (preset.fonts ?? BASE_FONTS)[role === 'body' ? 'sans' : role]
    return (
      <label className="theme-editor__field">
        <span>{label}</span>
        <select
          onChange={(e) => set({ fonts: { ...draft.fonts, [role]: e.target.value || null } })}
          value={draft.fonts[role] ?? ''}
        >
          <option value="">Як у наборі ({fontLabel(base)})</option>
          {FONT_CHOICES.filter((f) => f.roles.includes(role)).map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const own = !!(
    draft.accent ||
    draft.radius ||
    draft.grain ||
    LOOK_KEYS.some((k) => draft[k]) ||
    Object.values(draft.colors).some(Boolean) ||
    Object.values(draft.fonts).some(Boolean)
  )

  // The page builder sets its own address once its list is in (nothing loads in the frame before that)
  const src = mode === 'pages' ? (builderSrc ?? 'about:blank') : `${page}?theme-preview=1`

  return (
    <div className="theme-editor__layout">
      <div className="theme-editor__panel">
        <div
          className="theme-editor__mode theme-editor__segment"
          role="tablist"
          aria-label="Що редагуємо"
        >
          <button
            aria-selected={mode === 'look'}
            onClick={() => setMode('look')}
            role="tab"
            type="button"
          >
            Вигляд
          </button>
          <button
            aria-selected={mode === 'pages'}
            onClick={() => setMode('pages')}
            role="tab"
            type="button"
          >
            Сторінки
          </button>
        </div>
        {mode === 'pages' ? (
          <PageBuilder data={builder} post={postToFrame} preview={setBuilderSrc} />
        ) : (
          <>
            <div className="theme-editor__scroll">
              <section className="theme-editor__section">
                <h2>Набір</h2>
                <p className="theme-editor__hint">
                  Вибір набору скидає свої кольори — їх можна задати знову нижче.
                </p>
                <PresetCards
                  onChange={(key) => set({ preset: key, accent: null, colors: {} })}
                  value={draft.preset}
                />
              </section>

              <section className="theme-editor__section">
                <h2>Кольори</h2>
                <ColorRow
                  fallback={presetColor(preset, 'accent')}
                  label="Акцент: кнопки й посилання"
                  onChange={(v) => set({ accent: v })}
                  value={draft.accent}
                />
                {COLOR_ROLES.map((r) => (
                  <ColorRow
                    fallback={presetColor(preset, r.key)}
                    key={r.key}
                    label={r.label}
                    onChange={(v) => set({ colors: { ...draft.colors, [r.key]: v } })}
                    value={draft.colors[r.key] ?? null}
                  />
                ))}
                <div aria-live="polite" className="theme-editor__warnings">
                  {warnings.length ? (
                    <ul>
                      {warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>Усі написи добре читаються.</p>
                  )}
                </div>
              </section>

              <section className="theme-editor__section">
                <h2>Шрифти</h2>
                {fontSelect('heading', 'Заголовки')}
                {fontSelect('body', 'Текст')}
                {fontSelect('accent', 'Акцентні слова (*слово* у заголовках)')}
              </section>

              <section className="theme-editor__section">
                <h2>Кути, кнопки й фон</h2>
                <div
                  className="theme-editor__segment"
                  role="radiogroup"
                  aria-label="Заокруглення кутів"
                >
                  <button
                    aria-checked={!draft.radius}
                    onClick={() => set({ radius: null })}
                    role="radio"
                    type="button"
                  >
                    Як у наборі
                  </button>
                  {(Object.keys(RADII) as RadiusKey[]).map((k) => (
                    <button
                      aria-checked={draft.radius === k}
                      key={k}
                      onClick={() => set({ radius: k })}
                      role="radio"
                      type="button"
                    >
                      <i style={{ borderRadius: RADII[k].value }} />
                      {RADII[k].label}
                    </button>
                  ))}
                </div>
                <div className="theme-editor__segment" role="radiogroup" aria-label="Форма кнопок">
                  {(
                    [
                      [null, 'Кнопки як кути'],
                      ['pill', 'Округлі'],
                      ['square', 'Прямі'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.buttons === v}
                      key={l}
                      onClick={() => set({ buttons: v })}
                      role="radio"
                      type="button"
                    >
                      <i data-shape={v ?? 'radius'} />
                      {l}
                    </button>
                  ))}
                </div>
                <div
                  className="theme-editor__segment"
                  role="radiogroup"
                  aria-label="Папірна текстура фону"
                >
                  {(
                    [
                      [null, 'Текстура як у наборі'],
                      ['on', 'Папір'],
                      ['off', 'Рівний фон'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.grain === v}
                      key={l}
                      onClick={() => set({ grain: v })}
                      role="radio"
                      type="button"
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </section>

              <section className="theme-editor__section">
                <h2>Макет</h2>
                <p className="theme-editor__hint">
                  Шапка, картка товару в каталозі, сторінка товару (на телефоні — в одну колонку) і
                  підвал.
                </p>
                <div className="theme-editor__segment" role="radiogroup" aria-label="Шапка">
                  {(
                    [
                      [null, 'Логотип ліворуч'],
                      ['centered', 'Логотип по центру'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.headerLayout === v}
                      key={l}
                      onClick={() => set({ headerLayout: v })}
                      role="radio"
                      type="button"
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div className="theme-editor__segment" role="radiogroup" aria-label="Картка товару">
                  {(
                    [
                      [null, 'Картка без рамки'],
                      ['framed', 'У рамці'],
                      ['centered', 'Текст по центру'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.cardStyle === v}
                      key={l}
                      onClick={() => set({ cardStyle: v })}
                      role="radio"
                      type="button"
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div
                  className="theme-editor__segment"
                  role="radiogroup"
                  aria-label="Сторінка товару"
                >
                  {(
                    [
                      [null, 'Фото ліворуч'],
                      ['reverse', 'Фото праворуч'],
                      ['even', 'Рівні колонки'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.productLayout === v}
                      key={l}
                      onClick={() => set({ productLayout: v })}
                      role="radio"
                      type="button"
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <div className="theme-editor__segment" role="radiogroup" aria-label="Підвал">
                  {(
                    [
                      [null, 'Світлий підвал'],
                      ['dark', 'Темний підвал'],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      aria-checked={draft.footerStyle === v}
                      key={l}
                      onClick={() => set({ footerStyle: v })}
                      role="radio"
                      type="button"
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </section>

              <section className="theme-editor__section">
                <h2>Логотип та іконка</h2>
                <PictureRow
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  hint="PNG або SVG з прозорим фоном. Без логотипу — назва магазину."
                  label="Логотип"
                  onChange={(p) => setPics((s) => ({ ...s, logo: p }))}
                  value={pics.logo}
                />
                <PictureRow
                  accept="image/png,image/svg+xml"
                  hint="Квадратна PNG або SVG від 512×512: вкладка браузера, закладки."
                  label="Іконка сайту"
                  onChange={(p) => setPics((s) => ({ ...s, favicon: p }))}
                  value={pics.favicon}
                />
              </section>

              {/* Menus, announcements and the footer are content, edited in their own forms (admin pass 2026-12-14) */}
              <section className="theme-editor__section">
                <h2>Шапка й підвал</h2>
                <p className="theme-editor__hint">
                  Тексти й посилання редагуються окремо; зміни видно тут після збереження.
                </p>
                <ul className="theme-editor__links">
                  {CONTENT_LINKS.map((l) => (
                    <li key={l.label}>
                      <a href={l.href}>{l.label} →</a>
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="theme-editor__bar">
              <span
                className="theme-editor__status"
                data-tone={status?.tone ?? (dirty ? 'dirty' : undefined)}
              >
                {status?.text ?? (dirty ? 'Є незбережені зміни' : 'Усе збережено')}
              </span>
              <div>
                {own && (
                  <button
                    className="theme-editor__link"
                    onClick={() =>
                      set({
                        accent: null,
                        radius: null,
                        grain: null,
                        ...Object.fromEntries(LOOK_KEYS.map((k) => [k, null])),
                        colors: {},
                        fonts: { heading: null, body: null, accent: null },
                      })
                    }
                    type="button"
                  >
                    Лише набір
                  </button>
                )}
                <button
                  className="theme-editor__btn"
                  disabled={!dirty || status?.tone === 'busy'}
                  onClick={() => {
                    setDraft(saved)
                    setPics(savedPics)
                    setStatus(null)
                  }}
                  type="button"
                >
                  Скасувати
                </button>
                <button
                  className="theme-editor__btn theme-editor__btn--main"
                  disabled={!dirty || status?.tone === 'busy'}
                  onClick={save}
                  type="button"
                >
                  Зберегти
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="theme-editor__preview">
        <div className="theme-editor__toolbar">
          <div
            className="theme-editor__segment"
            role="tablist"
            aria-label="Сторінка"
            hidden={mode === 'pages'}
          >
            {pages.map((p) => (
              <button
                aria-selected={page === p.path}
                key={p.path}
                onClick={() => setPage(p.path)}
                role="tab"
                type="button"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="theme-editor__segment" role="radiogroup" aria-label="Пристрій">
            {(Object.keys(DEVICES) as Device[]).map((d) => (
              <button
                aria-checked={device === d}
                key={d}
                onClick={() => setDevice(d)}
                role="radio"
                type="button"
              >
                {DEVICES[d].label}
              </button>
            ))}
          </div>
        </div>
        <div className="theme-editor__stage" ref={stage}>
          {box.w > 0 && (
            <div className="theme-editor__device" style={{ width: width * scale, height: box.h }}>
              <iframe
                key={`${src}:${frameKey}`}
                onLoad={send}
                ref={frame}
                src={src}
                style={{ width, height: box.h / scale, transform: `scale(${scale})` }}
                title="Попередній перегляд сайту"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
