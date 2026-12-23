// «Увійти через Google» above the login and sign-up forms, with the «або» line under it (Google's own mark and white
// button, as its rules ask). A plain link: the whole way goes through /next/auth/google. The pages show it only when the
// shop has the keys (lib/googleLogin.server googleLoginOn). Keeps ?redirect=.
import React from 'react'

export function GoogleButton({ label, query = '' }: { label: string; query?: string }) {
  return (
    <div className="mb-6">
      <a
        className="flex h-12 w-full items-center justify-center gap-3 rounded-(--btn-radius) border border-border bg-white px-5 font-semibold text-heading transition-colors hover:bg-muted"
        href={`/next/auth/google${query}`}
        rel="nofollow"
      >
        <svg aria-hidden className="size-5 shrink-0" viewBox="0 0 48 48">
          <path
            d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.8-6.8C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"
            fill="#EA4335"
          />
          <path
            d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"
            fill="#4285F4"
          />
          <path
            d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"
            fill="#FBBC05"
          />
          <path
            d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.1 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"
            fill="#34A853"
          />
        </svg>
        {label}
      </a>
      <p className="mt-6 flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        або
      </p>
    </div>
  )
}
