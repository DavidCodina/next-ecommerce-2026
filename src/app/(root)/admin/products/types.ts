//  A file the user has chosen but that has NOT been uploaded yet.
export type PendingFile = {
  id: string
  file: File
  previewUrl: string
}
