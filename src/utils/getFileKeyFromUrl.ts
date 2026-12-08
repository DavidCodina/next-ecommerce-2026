///////////////////////////////////////////////////////////////////////////
//
// Extracts the file key from a URL like https://<appId>.ufs.sh/f/<key>
// Also handles the legacy format https://utfs.io/f/<key>
//
// https://c5jsg49d4r.ufs.sh/f/pjDW7miyLFWsTVuW7KD1ych8jIx0aWXDE6KbQozipGSndA2N
//                             └──────────────── This is the key ──────────────┘
///////////////////////////////////////////////////////////////////////////

export const getFileKeyFromUrl = (url: string): string | null => {
  try {
    const { pathname } = new URL(url)
    const segments = pathname.split('/').filter(Boolean)

    // Expect ['f', '<key>']
    if (segments.length === 2 && segments[0] === 'f') {
      return segments[1]
    }
    return null
  } catch {
    return null
  }
}
