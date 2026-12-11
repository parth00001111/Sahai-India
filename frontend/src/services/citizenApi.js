import apiClient, { apiErrorMessage } from './apiClient.js'

async function request(action, fallback) {
  try {
    const { data } = await action()
    return data.data
  } catch (error) {
    throw new Error(apiErrorMessage(error, fallback), { cause: error })
  }
}

export const getCitizenDashboard = () => request(
  () => apiClient.get('/citizen/dashboard'),
  'Unable to load your citizen dashboard.',
)

export function createCitizenComplaint(complaint, proof) {
  const payload = new FormData()
  for (const [key, value] of Object.entries(complaint)) {
    if (value != null) payload.append(key, value)
  }
  payload.append('proof', proof)
  return request(() => apiClient.post('/citizen/complaints', payload), 'Unable to file your complaint right now.')
}

export const closeCitizenComplaint = (id) => request(
  () => apiClient.patch(`/citizen/complaints/${id}/close`),
  'Unable to close this complaint.',
)
