import apiClient from '../services/apiClient.js'

export default function ComplaintPhotoLink({ report, workspace }) {
  if (!report.proof) return null
  const url = apiClient.getUri({ url: `/${workspace}/complaints/${report.id}/proof` })
  return <a className="mt-2 inline-block text-sm font-bold text-blue-800 underline" href={url} target="_blank" rel="noreferrer">View proof photo</a>
}
