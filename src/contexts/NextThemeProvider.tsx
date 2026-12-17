'use client'

import { ThemeProvider } from 'next-themes'

/* ========================================================================

======================================================================== */
///////////////////////////////////////////////////////////////////////////
//
// Prevent dark mode FOUC with next-themes:
// https://www.youtube.com/watch?v=7zqI4qMDdg8
// Even docs suggest using suppressHydrationWarning:
// https://github.com/pacocoursey/next-themes?tab=readme-ov-file#with-app
// https://tailwindcss.com/docs/dark-mode
//
// Note: You MIGHT still see a FOUC in dev mode. See docs:
// Why is my page still flashing? In Next.js dev mode, the page may still flash.
// When you build your app in production mode, there will be no flashing.
//
///////////////////////////////////////////////////////////////////////////

export const NextThemeProvider = ({ children }: any) => {
  return (
    <ThemeProvider
      ///////////////////////////////////////////////////////////////////////////
      //
      // Gotcha:
      //
      //   ❌ Encountered a script tag while rendering React component.
      //   Scripts inside React components are never executed when rendering on the client.
      //   Consider using template tag instead (https://developer.mozilla.org/en-US/docs/Web/HTML/Element/template).
      //
      // One place where this might happen is if you've triggered a not-found.tsx, then refresh the browser manually.
      //
      // Why it happens:
      //
      //   ThemeProvider renders an inline <script> to set the theme before the page paints. Normally that script is in the server
      //   HTML, so it runs and React is fine with it. On a refresh, notFound() is thrown during the server render. Depending on
      //   where it's thrown, Next can give up on server-rendering the page and send an <html id="__next_error__"> placeholder
      //   with an empty body. The browser then renders the whole tree itself, including ThemeProvider and its script,
      //   and React 19 warns that scripts rendered on the client never execute.
      //
      //   If you reached the page the first time through a client-side navigation, the server never had to produce that HTML,
      //   which would explain why only the refresh complains.
      //
      // Workaround:
      //
      //   Give the script a non-JavaScript type on the client only:
      //   scriptProps={typeof window === 'undefined' ? undefined : { type: 'application/json' }}
      //
      // What is scriptProps?
      //
      // It's a prop on next-themes' ThemeProvider. Whatever object you pass gets spread onto the inline
      // <script> element the library renders, so you can set attributes on that tag without patching the package.
      // A <script>'s type decides whether it runs. With no type, it's JavaScript. With application/json,
      // the browser treats the contents as inert data. React's development check knows this and only warns
      // about scripts that look executable.
      //
      // You lose nothing on the client, because a script React creates there wouldn't have executed anyway.
      // The change just tells React that you don't expect it to. On a normal page load, the server's copy
      // has already run by the time React hydrates.
      //
      // Note: next-themes isn't really maintained anymore. It's been on v0.4.6 for years.
      // That said, it currently still gets 36 millino weekly downloads! There are other packages available:
      //
      // See here for more info:
      //
      //  https://github.com/pacocoursey/next-themes/issues/397
      //  https://dev.to/wrksz/i-was-tired-of-next-themes-being-abandoned-so-i-built-a-drop-in-replacement-4dbk
      //  https://www.npmjs.com/package/@wrksz/themes
      //
      //   https://github.com/pacocoursey/next-themes/issues/385
      //   https://github.com/pacocoursey/next-themes/issues/387
      //
      // Even if we did nothing, the consensus seems to be that the warning is harmless, and only exists during development.
      // That said, even with no warning, you'll still get FOUC (flash) if the user then decides to refresh the browser.
      // Also, if you're using a UI library like Mantine, you can ultimatel just switch to their solution, rather
      // than continuing with next-themes.
      //
      ///////////////////////////////////////////////////////////////////////////
      scriptProps={
        typeof window === 'undefined'
          ? undefined
          : {
              // Nullify the script (i.e, render it inert).
              // See https://github.com/pacocoursey/next-themes/issues/397
              type: 'application/json'
            }
      }

      attribute={['class', 'data-mantine-color-scheme']}
      defaultTheme='system'
      enableSystem={true}
    >
      {children}
    </ThemeProvider>
  )
}
