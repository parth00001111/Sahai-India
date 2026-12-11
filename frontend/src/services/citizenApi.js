import apiClient, { apiErrorMessage } from './apiClient.js'

async function getData(path, fallback) {
  try {
    const { data } = await apiClient.get(path)
    return data.data || []
  } catch (error) {
    throw new Error(apiErrorMessage(error, fallback), { cause: error })
  }
}

export const getVerifiedOrganisations = () => getData(
  '/organizations/public',
  'Unable to load verified organisations.',
)

export const getPublicServices = () => getData(
  '/organizations/services/public',
  'Unable to load available services.',
)
