// Step 2 of the checkout, «Доставка»: carrier cards (logo, name, days), the method pills (branch / postomat /
// courier, the ones a carrier doesn't offer greyed; under each name its price — «≈ 75 ₴» from Nova Poshta once a city
// is chosen, «Безкоштовно» when the order ships free, else «за тарифом»; the line is always there, so nothing jumps), the city (from the carrier's directory through ./Lookup, or
// typed) with quick city buttons, then the branch / postomat (directory), Ukrposhta's index or the courier's street,
// house and flat. Switching carriers looks the same city up in the new carrier's directory (GET /next/delivery).
// A city name without its directory id (restored after a reload, or a quick-city lookup that failed) is looked up
// again while the city field isn't being typed in, so the branch field doesn't stay locked under a chosen city.
// A chosen branch / postomat is remembered per carrier, method and city: switching away and back brings it back.
// The branch's address is repeated under its field (a long name is cut in the field on phones).
// Uses lib/checkout/options, ./useCheckoutForm's state, ./ui (Step, Field), ui/input and lucide-react.
'use client'

import { Check } from 'lucide-react'
import React, { useCallback, useEffect, useRef } from 'react'

import { Input } from '@/components/ui/input'
import { CARRIERS, METHODS, methodFor, type Carrier, type Method } from '@/lib/checkout/options'
import { toast } from '@/lib/toast'
import { cn } from '@/utilities/cn'

import { Lookup, type Suggestion } from './Lookup'
import { Field, Step } from './ui'
import type { DeliveryEstimates } from './useDeliveryEstimate'
import type { CheckoutFormState } from './useCheckoutForm'

/** «м. Київ, Київська обл.» → «Київ» (to look the same city up in another carrier's directory). */
const cityCore = (name: string) =>
  name
    .replace(/^(м\.|с\.|смт\.?|сел\.)\s*/i, '')
    .split(',')[0]
    .trim()

type Props = {
  state: Pick<CheckoutFormState, 'form' | 'setForm' | 'set' | 'patch' | 'errors'>
  carriers: Carrier[]
  quickCities: string[]
  /** Nova Poshta's price per method for the chosen city (./useDeliveryEstimate), or null. */
  prices?: DeliveryEstimates | null
  /** The order ships free to a branch / postomat (a goal or a code); a courier is still paid to the carrier. */
  freeShipping?: boolean
}

/** The price line under a method's name. */
const priceLine = (m: Method, prices: DeliveryEstimates | null | undefined, free: boolean) => {
  if (free && m !== 'courier') return 'Безкоштовно'
  const cost = prices?.[m]?.cost
  return cost ? `≈ ${cost} ₴` : 'за тарифом'
}

export function DeliveryStep({
  state,
  carriers,
  quickCities,
  prices,
  freeShipping = false,
}: Props) {
  const { form, setForm, set, patch, errors } = state

  // Branches chosen before, by carrier | method | city
  const chosen = useRef(new Map<string, { point: string; pointRef: string }>())
  const slot = (carrier: Carrier, method: Method, city: string) =>
    `${carrier}|${method}|${cityCore(city).toLowerCase()}`
  useEffect(() => {
    if (form.pointRef)
      chosen.current.set(slot(form.carrier, form.method, form.city), {
        point: form.point,
        pointRef: form.pointRef,
      })
  }, [form.carrier, form.method, form.city, form.point, form.pointRef])
  /** The branch chosen before for this carrier, method and city (or none). */
  const remembered = (carrier: Carrier, method: Method, city: string) =>
    chosen.current.get(slot(carrier, method, city)) ?? { point: '', pointRef: '' }

  const findCity = useCallback(
    async (carrier: Carrier, name: string): Promise<Suggestion | null> => {
      if (!CARRIERS[carrier].directory) return null
      const core = cityCore(name)
      try {
        const res = await fetch(
          `/next/delivery?carrier=${carrier}&list=cities&q=${encodeURIComponent(core)}`,
        )
        const list = (await res.json()) as Suggestion[]
        return Array.isArray(list)
          ? (list.find((c) => cityCore(c.name).toLowerCase() === core.toLowerCase()) ?? null)
          : null
      } catch {
        return null
      }
    },
    [],
  )

  const chooseCarrier = async (carrier: Carrier) => {
    if (carrier === form.carrier) return
    const city = form.city
    patch({
      carrier,
      method: methodFor(carrier, form.method),
      cityRef: '',
      point: '',
      pointRef: '',
      city: city ? cityCore(city) : '',
    })
    // The same city in the new carrier's directory
    if (city && CARRIERS[carrier].directory) {
      const found = await findCity(carrier, city)
      if (found)
        setForm((f) =>
          f.carrier === carrier
            ? {
                ...f,
                city: found.name,
                cityRef: found.id,
                ...remembered(carrier, f.method, found.name),
              }
            : f,
        )
    }
  }

  // A city without its id: look it up (not while the buyer is typing it — then the list is the way)
  const { carrier: carrierNow, city: cityNow, cityRef: refNow } = form
  useEffect(() => {
    if (!CARRIERS[carrierNow].directory || !cityNow.trim() || refNow) return
    if (document.activeElement?.id === 'co-city') return
    let live = true
    void findCity(carrierNow, cityNow).then((found) => {
      if (live && found)
        setForm((f) =>
          f.carrier === carrierNow && f.city === cityNow && !f.cityRef
            ? { ...f, city: found.name, cityRef: found.id }
            : f,
        )
    })
    return () => {
      live = false
    }
  }, [carrierNow, cityNow, refNow, findCity, setForm])

  const quickCity = async (name: string) => {
    if (!CARRIERS[form.carrier].directory)
      return patch({ city: name, cityRef: '', point: '', pointRef: '' })
    patch({ city: name, cityRef: '', point: '', pointRef: '' })
    const found = await findCity(form.carrier, name)
    if (found) return patch({ city: found.name, cityRef: found.id, point: '', pointRef: '' })
    // The branch field stays closed without the directory: say why
    toast.error('Довідник перевізника не відповідає. Спробуйте ще раз або оберіть іншу доставку.')
  }

  const cityUrl = useCallback(
    (q: string) =>
      CARRIERS[form.carrier].directory
        ? `/next/delivery?carrier=${form.carrier}&list=cities&q=${encodeURIComponent(q)}`
        : null,
    [form.carrier],
  )
  const pointUrl = useCallback(
    (q: string) =>
      form.cityRef
        ? `/next/delivery?carrier=${form.carrier}&list=points&city=${encodeURIComponent(form.cityRef)}&type=${form.method === 'postomat' ? 'postomat' : 'branch'}&q=${encodeURIComponent(q)}`
        : null,
    [form.carrier, form.cityRef, form.method],
  )

  const carrier = CARRIERS[form.carrier]
  const ukrposhta = form.carrier === 'ukrposhta'
  const courier = form.method === 'courier'
  const pointLabel = form.method === 'postomat' ? 'Поштомат' : 'Відділення'

  return (
    <Step n={2} title="Доставка">
      <div
        aria-label="Перевізник"
        className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]"
        role="radiogroup"
      >
        {carriers.map((c) => (
          <label
            className={cn(
              'relative grid cursor-pointer grid-cols-[32px_1fr] items-center gap-x-2 rounded-[14px] border border-border bg-card p-2 min-[380px]:grid-cols-[36px_1fr] min-[380px]:gap-x-2.5 min-[380px]:p-2.5 transition-colors sm:grid-cols-[40px_1fr] sm:gap-x-3 sm:p-3 sm:pr-7 hover:border-primary/50 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
              form.carrier === c &&
                'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]',
            )}
            key={c}
          >
            <input
              checked={form.carrier === c}
              className="sr-only"
              name="carrier"
              onChange={() => chooseCarrier(c)}
              type="radio"
              value={c}
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
            <img
              alt=""
              className="row-span-2 size-8 rounded-[10px] border border-border/70 bg-white object-contain min-[380px]:size-9 sm:size-10"
              height={40}
              src={CARRIERS[c].logo}
              width={40}
            />
            <span className="self-end text-[13px] leading-tight font-semibold whitespace-nowrap text-heading min-[380px]:text-sm">
              {CARRIERS[c].label}
            </span>
            <small className="self-start text-xs text-muted-foreground">{CARRIERS[c].days}</small>
            {form.carrier === c && (
              // Phones: the border shows the choice; the tick needs the room the name takes there
              <span className="absolute top-2 right-2 hidden size-4 items-center sm:flex justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-2.5" strokeWidth={4} />
              </span>
            )}
          </label>
        ))}
      </div>

      <div
        aria-label="Спосіб доставки"
        className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1 sm:flex sm:w-fit sm:max-w-full sm:flex-wrap"
        role="radiogroup"
      >
        {(Object.keys(METHODS) as Method[]).map((m) => {
          const offered = methodFor(form.carrier, m) === m
          return (
            <label
              className={cn(
                'relative flex flex-col items-center rounded-full px-1 py-1.5 text-center text-sm whitespace-nowrap transition-colors sm:px-5 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50',
                form.method === m
                  ? 'bg-card font-semibold text-heading shadow-[0_1px_4px_rgb(0_0_0/0.1)]'
                  : 'text-foreground',
                offered ? 'cursor-pointer' : 'cursor-not-allowed opacity-40',
              )}
              key={m}
              title={offered ? undefined : `${carrier.label}: недоступно`}
            >
              <input
                aria-describedby={`co-method-${m}`}
                aria-label={METHODS[m]}
                checked={form.method === m}
                className="sr-only"
                disabled={!offered}
                name="method"
                onChange={() => patch({ method: m, ...remembered(form.carrier, m, form.city) })}
                type="radio"
                value={m}
              />
              {METHODS[m]}
              <span
                id={`co-method-${m}`}
                className={cn(
                  'text-[11px] tabular-nums sm:text-xs',
                  freeShipping && m !== 'courier' && offered
                    ? 'font-medium text-primary'
                    : 'font-normal text-muted-foreground',
                )}
              >
                {offered ? priceLine(m, form.carrier === 'np' ? prices : null, freeShipping) : '—'}
              </span>
            </label>
          )
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Field error={errors.city} id="co-city" label="Місто *">
            {carrier.directory ? (
              <Lookup
                id="co-city"
                invalid={!!errors.city}
                onChange={(text) => patch({ city: text, cityRef: '', point: '', pointRef: '' })}
                onPick={(s) => patch({ city: s.name, cityRef: s.id, point: '', pointRef: '' })}
                placeholder="Почніть вводити назву"
                url={cityUrl}
                value={form.city}
              />
            ) : (
              <Input
                aria-invalid={!!errors.city || undefined}
                autoComplete="address-level2"
                className="h-12 bg-card"
                id="co-city"
                onChange={(e) => set('city', e.target.value)}
                placeholder="Наприклад, Київ"
                value={form.city}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-1">
            {quickCities.map((c) => (
              <button
                className={cn(
                  'rounded-full border border-border bg-card px-2 py-1.5 text-xs leading-none transition-colors hover:border-primary sm:px-2.5',
                  cityCore(form.city) === c && 'border-primary bg-primary text-primary-foreground',
                )}
                key={c}
                onClick={() => quickCity(c)}
                type="button"
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {!courier &&
          (ukrposhta ? (
            <Field error={errors.zip} id="co-zip" label="Індекс відділення *">
              <Input
                aria-invalid={!!errors.zip || undefined}
                className="h-12 bg-card tabular-nums"
                id="co-zip"
                inputMode="numeric"
                maxLength={5}
                onChange={(e) => set('zip', e.target.value.replace(/\D/g, ''))}
                placeholder="01001"
                value={form.zip}
              />
            </Field>
          ) : (
            <Field
              error={errors.point}
              // The picked branch's address; before that a tip in the same line (nothing moves when the address comes)
              hint={
                form.pointRef && form.point.includes(': ')
                  ? form.point.split(': ').slice(1).join(': ')
                  : 'Введіть номер або вулицю — і оберіть зі списку'
              }
              id="co-point"
              label={`${pointLabel} *`}
            >
              <Lookup
                disabled={!form.cityRef}
                empty={
                  form.method === 'postomat' ? 'Поштоматів не знайдено' : 'Відділень не знайдено'
                }
                id="co-point"
                invalid={!!errors.point}
                minChars={0}
                onChange={(text) => patch({ point: text, pointRef: '' })}
                onPick={(s) => patch({ point: s.name, pointRef: s.id })}
                placeholder={form.cityRef ? 'Номер або вулиця' : 'Спершу оберіть місто'}
                url={pointUrl}
                value={form.pointRef ? form.point.split(': ')[0] : form.point}
              />
            </Field>
          ))}

        {courier && (
          <>
            <Field error={errors.street} id="co-street" label="Вулиця *">
              <Input
                aria-invalid={!!errors.street || undefined}
                autoComplete="address-line1"
                className="h-12 bg-card"
                id="co-street"
                onChange={(e) => set('street', e.target.value)}
                placeholder="вул. Шевченка"
                value={form.street}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4 md:col-start-2">
              <Field error={errors.house} id="co-house" label="Будинок *">
                <Input
                  aria-invalid={!!errors.house || undefined}
                  className="h-12 bg-card"
                  autoComplete="off"
                  id="co-house"
                  inputMode="text"
                  onChange={(e) => set('house', e.target.value)}
                  placeholder="12"
                  value={form.house}
                />
              </Field>
              <Field id="co-apartment" label="Квартира">
                <Input
                  className="h-12 bg-card"
                  autoComplete="address-line2"
                  id="co-apartment"
                  onChange={(e) => set('apartment', e.target.value)}
                  placeholder="5"
                  value={form.apartment}
                />
              </Field>
            </div>
          </>
        )}
      </div>
    </Step>
  )
}
