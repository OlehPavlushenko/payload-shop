// The theme editor itself (client part of ./index.tsx): controls on the left — preset cards (ThemePresets
// PresetCards), accent, colours by role (themes/presets COLOR_ROLES), fonts, corner radius, paper grain, logo and
// favicon, links to the menu / footer forms — and the storefront in a frame on the right. Every change is turned into CSS by lib/theme themeCss and
// posted into the frame (components/ThemePreview listens there), so the owner sees it before saving. Warns when text
// colours read badly (lib/theme contrast). «Зберегти» = POST /api/globals/site-theme (+ /api/globals/header for
// the logo / favicon, uploaded into Media first). The second tab «Сторінки» is the page builder (./PageBuilder): it
// drives the same frame (a page's draft) and the theme draft keeps applying there. Styles in ./index.scss.
// Parts: useThemeDraft (state, preview, save), editorParts (shapes, ColorRow, PictureRow).
'use client'

import React from 'react'

import { PresetCards } from '@/components/admin/ThemePresets'
import { PageBuilder } from './PageBuilder'
import { COLOR_ROLES, RADII, presetColor, type RadiusKey } from '@/themes/presets'

import '@/components/admin/ThemePresets/index.scss'

import {
  LOOK_KEYS,
  type Props,
  CONTENT_LINKS,
  DEVICES,
  type Device,
  ColorRow,
  PictureRow,
} from './editorParts'
import { Segment } from './editorParts'
import { useThemeDraft } from './useThemeDraft'

export type { Picture } from './editorParts'

export function Editor({ initial, logo, favicon, pages, builder }: Props) {
  const {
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
  } = useThemeDraft({ initial, logo, favicon, pages, builder })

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
                  className="theme-editor__segment theme-editor__segment--stack"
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
                <Segment
                  label="Форма кнопок"
                  onPick={(v) => set({ buttons: v })}
                  options={
                    [
                      [null, 'Кнопки як кути'],
                      ['pill', 'Округлі'],
                      ['square', 'Прямі'],
                    ] as const
                  }
                  shape
                  value={draft.buttons}
                />
                <Segment
                  label="Папірна текстура фону"
                  onPick={(v) => set({ grain: v })}
                  options={
                    [
                      [null, 'Текстура як у наборі'],
                      ['on', 'Папір'],
                      ['off', 'Рівний фон'],
                    ] as const
                  }
                  value={draft.grain}
                />
              </section>

              <section className="theme-editor__section">
                <h2>Макет</h2>
                <p className="theme-editor__hint">
                  Шапка, картка товару в каталозі, сторінка товару (на телефоні — в одну колонку) і
                  підвал.
                </p>
                <Segment
                  label="Шапка"
                  onPick={(v) => set({ headerLayout: v })}
                  options={
                    [
                      [null, 'Логотип ліворуч'],
                      ['centered', 'Логотип по центру'],
                    ] as const
                  }
                  value={draft.headerLayout}
                />
                <Segment
                  label="Картка товару"
                  onPick={(v) => set({ cardStyle: v })}
                  options={
                    [
                      [null, 'Картка без рамки'],
                      ['framed', 'У рамці'],
                      ['centered', 'Текст по центру'],
                    ] as const
                  }
                  value={draft.cardStyle}
                />
                <Segment
                  label="Сторінка товару"
                  onPick={(v) => set({ productLayout: v })}
                  options={
                    [
                      [null, 'Фото ліворуч'],
                      ['reverse', 'Фото праворуч'],
                      ['even', 'Рівні колонки'],
                    ] as const
                  }
                  value={draft.productLayout}
                />
                <Segment
                  label="Підвал"
                  onPick={(v) => set({ footerStyle: v })}
                  options={
                    [
                      [null, 'Світлий підвал'],
                      ['dark', 'Темний підвал'],
                    ] as const
                  }
                  value={draft.footerStyle}
                />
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
