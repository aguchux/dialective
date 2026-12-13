// The bucket that holds signed VDCL documents (PDF and PNG certificate). See
// vdcl-documents.service.ts for why the default is the shared bucket. Kept in
// its own file so AuthService.deleteUser can purge them without importing the
// documents service.
export const VDCL_DOCUMENTS_BUCKET =
  process.env.SPACES_VDCL_DOCUMENTS_BUCKET ?? 'golojan-do-s3-bucket';
