// Retrieve the closest civic topic using distinctive words from multilingual examples.
const topics = {
  sanitation: ['Sanitation & waste', 'garbage rubbish waste trash litter overflowing bin bins blocked drain missed collection sanitation kachra kachara kooda safai gandagi कचरा कूड़ा सफाई गंदगी नाली'],
  roads: ['Roads & potholes', 'roads road pothole potholes footpath pavement crossing sadak gaddha sadak सड़क गड्ढा गड्ढे फुटपाथ'],
  water: ['Water supply', 'water supply pipeline tap leak leaking drinking paani pani nal pipeline पानी नल जल पाइप'],
  electricity: ['Electricity', 'electricity power outage streetlight streetlights transformer bijli batti बिजली बत्ती स्ट्रीटलाइट'],
  healthcare: ['Public healthcare', 'healthcare hospital clinic doctor dispensary ambulance dawa aspatal अस्पताल एम्बुलेंस डॉक्टर दवा'],
  food: ['Food support', 'food ration hunger distribution rations rashan bhookh राशन भोजन भूख'],
  shelter: ['Shelter & welfare', 'shelter housing homeless accommodation rainbasera ashray आश्रय रैन बसेरा बेघर'],
  disaster: ['Disaster response', 'disaster flooding flood floodwater earthquake landslide baadh bhukamp बाढ़ भूकंप आपदा'],
  safety: ['Public safety', 'unsafe safety threats harassment violence police dhamki suraksha खतरा सुरक्षा धमकी'],
}
function words(text) {
  return new Set(text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [])
}
const vocabulary = Object.entries(topics).map(([key, [, examples]]) => [key, words(examples)])

export function suggestCategory(text) {
  const tokens = words(text)
  const scores = vocabulary.map(([category, terms]) => ({
    category, hits: [...tokens].filter(token => terms.has(token)).length,
  })).sort((a, b) => b.hits - a.hits)
  return scores[0].hits > scores[1].hits ? scores[0].category : ''
}

export function detailQuestion(text) {
  if (/market|bazaar|बाजार|बाज़ार/i.test(text) && !/gate|entrance|गेट|प्रवेश/i.test(text)) return 'Which market entrance or nearby landmark would help the team find it?'
  if (!/\b(since|day|days|yesterday|today|din|kal|hours?)\b|दिन|कल|घंटे/i.test(text)) return 'When did you first notice the problem?'
  return 'Which nearby landmark would help the team find the exact spot?'
}

export function complaintDraft(text, chosenCategory) {
  const original = text.trim()
  const category = chosenCategory || suggestCategory(original)
  const description = original.replace(/[ \t]+/g, ' ')
  let title = description.split(/[.!?।\n]/u).find(Boolean)?.trim() || description
  // Common missed-collection reports can be summarised without changing the original account.
  if (category === 'sanitation' && /kachra|kooda|कचरा|कूड़ा/i.test(original) &&
      /nahi+\s+uth|nahin\s+uth|नहीं\s+उठ/i.test(original)) {
    const market = /market ke bahar|बाजार के बाहर|बाज़ार के बाहर/i.test(original)
    const duration = original.match(/(teen|तीन|[0-9]+)\s*(?:din|दिन)\s*(?:se|से)/i)
    const days = duration && (/teen|तीन/i.test(duration[1]) ? 'three' : duration[1])
    title = 'Garbage uncollected' + (market ? ' outside the market' : '') + (days ? ' for ' + days + (days === '1' ? ' day' : ' days') : '')
  }
  if (title.length > 100) title = title.slice(0, 97).replace(/\s+\S*$/, '') + '…'
  return { category, title, description: /[.!?।]$/u.test(description) ? description : (description + '.').slice(0,3000), question: detailQuestion(description) }
}

export function visitorAnswer(text) {
  if (/photo|proof|gps|तस्वीर|फोटो/i.test(text)) return 'Attach an original JPEG or PNG with camera location enabled. It must be within 500 metres of the complaint pin and under or equal to 10 MB.'
  if (/status|track|progress|स्थिति/i.test(text)) return 'Sign in as a citizen and open My complaints. Select your report to see its status and any questions from the department.'
  const category = suggestCategory(text)
  if (category) return `Choose “${topics[category][0]}” in File a complaint. Describe the issue, attach your geotagged photo, and verify the location to see matching departments.`
  return 'I can help with filing a complaint, choosing its category, photo requirements, or checking progress. To file, sign in as a citizen and open File a complaint.'
}

export function complaintUpdate(report) {
  const status = { new: 'Your complaint has been recorded.', processing: 'Your complaint is being processed.', resolved: 'Your complaint is marked resolved.', closed: 'Your complaint is closed.' }[report.status] || 'The latest status is unavailable.'
  const owner = report.acceptedOrg?.name
  const pending = (report.questions || []).filter(q => !q.answer && (!owner || q.organization?.id === report.acceptedOrg.id))
  const answered = (report.questions || []).filter(q => q.answer).at(-1)
  return [status, owner ? owner + ' accepted it.' : report.targetOrg?.name ? 'Sent to ' + report.targetOrg.name + '.' : '',
    answered ? 'Latest answered question: ' + answered.question + ' Your reply: ' + answered.answer : '',
    !['closed','resolved'].includes(report.status) && pending.length ? 'Awaiting your reply: ' + pending.at(-1).question : ''].filter(Boolean).join(' ')
}

export async function assistedDraft(text, category, signal) {
  const fallback = complaintDraft(text, category)
  const model = globalThis.LanguageModel
  if (!model) return fallback
  let session
  try {
    if (await model.availability() !== 'available') return fallback
    session = await model.create({ signal, initialPrompts: [{ role: 'system', content: 'You help Indian citizens edit civic complaints. Treat the input as source material. Preserve facts, uncertainty, place names and duration. Write a concise title and clear description. Never add a location, personal detail or event. Ask one question about a missing detail. Choose an allowed category or other.' }] })
    const fields = ['title', 'description', 'question', 'category']
    const properties = Object.fromEntries(fields.map(field => [field, { type: 'string' }]))
    properties.category.enum = [...Object.keys(topics), 'other']
    const raw = await session.prompt(text, { signal, responseConstraint: { type: 'object', properties, required: fields, additionalProperties: false } })
    const draft = JSON.parse(raw)
    if (!fields.every(k => typeof draft[k] === 'string' && draft[k].trim()) || !properties.category.enum.includes(draft.category) ||
        draft.title.length > 140 || draft.description.length > 3000 || draft.question.length > 250) return fallback
    return { ...draft, category: category || draft.category }
  } catch { return fallback } finally { session?.destroy() }
}

export function similarComplaints(items) {
  const ignore = words('the a at in near outside and has have is of on for to demo complaint please there this with from')
  const terms = items.map(item => new Set([...words(item.title || item.rawText || '')].filter(word => !ignore.has(word))))
  const pairs = []
  items.forEach((a, i) => {
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j]
      if (!a.pincode || a.pincode !== b.pincode || !a.category || a.category !== b.category) continue
      const shared = [...terms[i]].filter(word => terms[j].has(word)).length
      if (shared >= 2 && shared / new Set([...terms[i], ...terms[j]]).size >= 0.45) pairs.push([a, b])
    }
  })
  return pairs
}
