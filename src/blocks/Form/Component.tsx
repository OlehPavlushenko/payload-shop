// Form block: renders a form-builder form, posts the submission, shows confirmation or redirects (react-hook-form, RichText).
// Fields flow in a wrapping row: a field's «width» (%) is its share of the row (two 50% fields side by side, one
// under the other on narrow screens). `bare`: no container and no border (a block that puts the form in its own card).
'use client'
import type { FormFieldBlock, Form as FormType } from '@payloadcms/plugin-form-builder/types'

import { useRouter } from 'next/navigation'
import React, { useCallback, useState } from 'react'
import {
  useForm,
  FormProvider,
  type FieldErrors,
  type FieldValues,
  type UseFormReturn,
} from 'react-hook-form'
import { RichText } from '@/components/RichText'
import { FormError } from '@/components/forms/FormError'
import { Button } from '@/components/ui/button'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

import { buildInitialFormState } from './buildInitialFormState'
import { fields } from './fields'
import { getClientSideURL } from '@/utilities/getURL'
import { DefaultDocumentIDType } from 'payload'

export type Value = unknown

/** What every field component gets (each reads only its own part): the field's settings, the form, react-hook-form. */
type FieldProps = FormFieldBlock &
  UseFormReturn<FieldValues> & { form: FormType; errors: FieldErrors<FieldValues> }

export interface Property {
  [key: string]: Value
}

export interface Data {
  [key: string]: Property | Property[]
}

export type FormBlockType = {
  blockName?: string
  blockType?: 'formBlock'
  enableIntro: boolean
  form: FormType
  introContent?: SerializedEditorState
  /** No container and no border: the form sits inside another block's card */
  bare?: boolean
}

export const FormBlock: React.FC<
  FormBlockType & {
    id?: DefaultDocumentIDType
  }
> = (props) => {
  const {
    enableIntro,
    form: formFromProps,
    form: { id: formID, confirmationMessage, confirmationType, redirect, submitButtonLabel } = {},
    introContent,
    bare,
  } = props

  const formMethods = useForm({
    defaultValues: buildInitialFormState(formFromProps.fields),
  })
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = formMethods

  const [isLoading, setIsLoading] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState<boolean>()
  const [error, setError] = useState<{ message: string; status?: string } | undefined>()
  const router = useRouter()

  const onSubmit = useCallback(
    (data: Data) => {
      let loadingTimerID: ReturnType<typeof setTimeout>
      const submitForm = async () => {
        setError(undefined)

        const dataToSend = Object.entries(data).map(([name, value]) => ({
          field: name,
          value,
        }))

        // delay loading indicator by 1s
        loadingTimerID = setTimeout(() => {
          setIsLoading(true)
        }, 1000)

        try {
          const req = await fetch(`${getClientSideURL()}/api/form-submissions`, {
            body: JSON.stringify({
              form: formID,
              submissionData: dataToSend,
            }),
            headers: {
              'Content-Type': 'application/json',
            },
            method: 'POST',
          })

          const res = await req.json()

          clearTimeout(loadingTimerID)

          if (req.status >= 400) {
            setIsLoading(false)

            setError({
              message: res.errors?.[0]?.message || 'помилка сервера',
              status: res.status,
            })

            return
          }

          setIsLoading(false)
          setHasSubmitted(true)

          if (confirmationType === 'redirect' && redirect) {
            const { url } = redirect

            const redirectUrl = url

            if (redirectUrl) router.push(redirectUrl)
          }
        } catch (err) {
          clearTimeout(loadingTimerID)
          console.warn(err)
          setIsLoading(false)
          setError({
            message: 'немає звʼязку з сервером',
          })
        }
      }

      void submitForm()
    },
    [router, formID, redirect, confirmationType],
  )

  return (
    <div className={bare ? undefined : 'container lg:max-w-3xl'}>
      {enableIntro && introContent && !hasSubmitted && (
        <RichText className="mb-8 lg:mb-12" data={introContent} enableGutter={false} />
      )}
      <div
        className={
          bare
            ? '**:data-[slot=input]:h-11 **:data-[slot=input]:bg-background **:data-[slot=select-trigger]:h-11! **:data-[slot=select-trigger]:bg-background [&_textarea]:bg-background'
            : 'p-4 lg:p-6 border border-border rounded-[0.8rem]'
        }
      >
        <FormProvider {...formMethods}>
          {!isLoading && hasSubmitted && confirmationType === 'message' && (
            <RichText data={confirmationMessage} />
          )}
          {isLoading && !hasSubmitted && !error && <p>Надсилаємо, зачекайте…</p>}
          {error && (
            <FormError
              className="mb-3"
              message={`Не вдалося надіслати: ${(error.message || 'щось пішло не так').replace(/\.$/, '')}. Спробуйте ще раз.`}
            />
          )}
          {!hasSubmitted && (
            <form id={formID} onSubmit={handleSubmit(onSubmit)}>
              <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2.5">
                {formFromProps &&
                  formFromProps.fields &&
                  formFromProps.fields?.map((field, index) => {
                    const Field = fields?.[field.blockType as keyof typeof fields] as
                      React.FC<FieldProps> | undefined

                    if (Field) {
                      return (
                        <div
                          className="min-w-0"
                          key={index}
                          style={{
                            flex: `1 1 calc(${Number((field as { width?: number }).width) || 100}% - 1rem)`,
                            minWidth:
                              (Number((field as { width?: number }).width) || 100) < 100
                                ? 200
                                : undefined,
                          }}
                        >
                          <Field
                            form={formFromProps}
                            {...field}
                            {...formMethods}
                            control={control}
                            errors={errors}
                            register={register}
                          />
                        </div>
                      )
                    }
                    return null
                  })}
              </div>

              <Button
                className={bare ? 'w-full sm:w-auto' : undefined}
                form={formID}
                size={bare ? 'lg' : 'default'}
                type="submit"
                variant="default"
              >
                {submitButtonLabel}
              </Button>
            </form>
          )}
        </FormProvider>
      </div>
    </div>
  )
}
