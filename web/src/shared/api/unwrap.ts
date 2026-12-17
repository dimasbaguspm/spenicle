import { apiError } from './error'

type APIResult = {
  data?: unknown
  error?: unknown
  response: Response
}

/** Turn one `openapi-fetch` result into its data, or the typed error every screen branches on. */
export async function unwrap<Data>(call: Promise<APIResult>): Promise<Data> {
  const { data, error, response } = await call

  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Data
}
