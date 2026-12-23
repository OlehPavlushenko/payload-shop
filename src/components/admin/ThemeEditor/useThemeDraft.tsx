// The theme editor's state: the draft and what was saved, the preview frame (CSS posted on every change and on its
// «ready»), the device width and scale, readable-colour warnings (lib/theme contrast), «Зберегти» (site-theme, then
// the header's logo / favicon) and the leave-page warning while unsaved. Below 768 px the preview starts as «Телефон»
// (a scaled-down desktop can't be read on a phone) until a device is picked. Uses next/navigation, lib/theme.
'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { contrast, isHex, presetOf, themeAttrs, themeCss, type ThemeChoice } from '@/lib/theme'
import { BASE_FONTS, FONT_CHOICES, presetColor, type ColorRole } from '@/themes/presets'

import '@/components/admin/ThemePresets/index.scss'

import { type Draft, LOOK_KEYS, type Props, DEVICES, type Device, fontLabel } from './editorParts'

const NARROW = '(max-width: 767px)'
const isNarrow = () => window.matchMedia(NARROW).matches
function subscribeNarrow(onChange: () => void) {
  const mq = window.matchMedia(NARROW)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function useThemeDraft({ initial, logo: logo0, favicon: favicon0, pages }: Props) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [pics, setPics] = useState({ logo: logo0, favicon: favicon0 })
  const [savedPics, setSavedPics] = useState({ logo: logo0, favicon: favicon0 })
  const [page, setPage] = useState(pages[0].path)
  // The picked device; until then the screen's width decides
  const [picked, setDevice] = useState<Device | null>(null)
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow, () => false)
  const device: Device = picked ?? (narrow ? 'phone' : 'desktop')
  const [status, setStatus] = useState<{ tone: 'ok' | 'error' | 'busy'; text: string } | null>(null)
  const [frameKey, setFrameKey] = useState(0)
  // The tab lives in the address only (?tab=pages = the page builder): the menu's «Конструктор сторінок» and «Тема й
  // логотип» lead to this same screen and mark themselves by it, and a reload keeps it. A copy in state stayed on the
  // old tab after a click in the menu (2026-12-23). Next passes replaceState on to useSearchParams.
  const mode: 'look' | 'pages' = useSearchParams().get('tab') === 'pages' ? 'pages' : 'look'
  const setMode = useCallback((next: 'look' | 'pages') => {
    const url = new URL(location.href)
    if (next === 'pages') url.searchParams.set('tab', 'pages')
    else url.searchParams.delete('tab')
    history.replaceState(null, '', url)
  }, [])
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
  // The page builder's frame: the first document after /next/preview could be the page's prerendered copy (another
  // theme, header and bar — UX audit 2026-12-16, «Теракота» until the first edit), while every later render is the
  // draft-mode one. So on its first «ready» the frame is asked to render again (router.refresh, the same call an edit
  // makes), once per loaded address.
  const refreshed = useRef<string | null>(null)
  useEffect(() => {
    send()
    const onMessage = (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.type !== 'theme-preview-ready'
      )
        return
      send()
      if (mode === 'pages' && builderSrc && refreshed.current !== builderSrc) {
        refreshed.current = builderSrc
        postToFrame({ type: 'theme-preview-refresh' })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [send, mode, builderSrc, postToFrame])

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

  return {
    box,
    builderSrc,
    device,
    dirty,
    draft,
    fontSelect,
    frame,
    frameKey,
    mode,
    own,
    page,
    pics,
    postToFrame,
    preset,
    save,
    saved,
    savedPics,
    scale,
    send,
    set,
    setBuilderSrc,
    setDevice,
    setDraft,
    setMode,
    setPage,
    setPics,
    setStatus,
    stage,
    status,
    warnings,
    width,
  }
}
