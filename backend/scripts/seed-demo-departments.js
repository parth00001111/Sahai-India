import { createHash, randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import sharp from 'sharp'
import prisma from '../PrismaClient.js'
import { verifyComplaintPhoto } from '../src/services/complaintPhoto.js'
import { routeComplaint } from '../src/services/complaintRoutingService.js'
import { createComplaintSchema } from '../src/validation/citizenValidation.js'

const departments = [
  ['sanitation', 'Sanitation', 'sanitation', 'Overflowing waste bins', 'Both bins by the market entrance are full. Please arrange collection and clean the pavement.'],
  ['roads', 'Roads', 'roads', 'Pothole near the crossing', 'The left lane has a deep pothole at the pedestrian crossing. Please inspect and repair the surface.'],
  ['water', 'Water supply', 'water', 'Leaking public water tap', 'Water has been running from the public tap since morning. The valve needs repair.'],
  ['electricity', 'Electricity', 'electricity', 'Street lights out', 'Three street lights along the walkway stay dark after sunset. Please inspect the circuit.'],
  ['healthcare', 'Healthcare', 'healthcare', 'Clinic handwashing station needs repair', 'The basin at the clinic entrance has a broken tap. Please restore the handwashing facility.'],
  ['food', 'Food support', 'food', 'Ration collection point closed', 'Residents arrived during the posted opening hours and found the counter closed. Please confirm the next distribution time.'],
  ['shelter', 'Shelter', 'shelter', 'Shelter entrance ramp obstructed', 'Stored furniture blocks wheelchair access to the night shelter. Please clear the entrance.'],
  ['disaster', 'Disaster relief', 'disaster', 'Evacuation route sign damaged', 'The evacuation arrow at the assembly area is unreadable. Please install a replacement sign.'],
  ['safety', 'Public safety', 'publicsafety', 'Loose pedestrian barrier', 'The barrier beside the footpath rocks when touched. Please secure the posts.'],
  ['other', 'General civic issues', 'civic', 'Damaged public notice board', 'The cover at the community notice board is broken. Please replace it so public notices stay dry.'],
]
const location = { city: 'New Delhi', district: 'New Delhi', state: 'Delhi', pincode: '110001', postOffice: 'New Delhi G.P.O.', lat: 28.63, lng: 77.22 }
function demoId(key) {
  const h = createHash('sha256').update('sahai/demo-departments/v1/' + key).digest('hex')
  return [h.slice(0,8), h.slice(8,12), '4'+h.slice(13,16), 'a'+h.slice(17,20), h.slice(20,32)].join('-')
}

async function seed() {
  const password = process.env.DEMO_DEPARTMENT_PASSWORD
  if (!password) throw new Error('Set DEMO_DEPARTMENT_PASSWORD for the demo accounts.')
  const hash = await bcrypt.hash(password, 10)
  const reporterPassword = await bcrypt.hash(randomUUID(), 10)
  const reporterId = demoId('citizen')
  const prepared = []
  for (const [category, focus, slug, subject, description] of departments) {
    const email = slug+'department@gmail.com'
    const name = 'Demo '+focus+' Department'
    const title = '[Demo] '+subject
    const address = 'Demo community centre, Connaught Place, New Delhi'
    const input = createComplaintSchema.parse({ ...location, title, description, category, severity: 'medium', address, publishTitle: true })
    const illustration = Buffer.from('<svg width="640" height="240"><rect width="640" height="240" fill="#152a48"/><g font-family="sans-serif" fill="white" x="20"><text x="24" y="88" font-size="28">DEMO EVIDENCE</text><text x="24" y="144" font-size="20">'+subject+'</text></g></svg>')
    const buffer = await sharp(illustration).withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 37/1 48/1', GPSLongitudeRef: 'E', GPSLongitude: '77/1 13/1 12/1' } }).jpeg().toBuffer()
    const proof = await verifyComplaintPhoto({ buffer }, location)
    prepared.push({ input, proof, name, email, focus, slug })
  }
  await prisma.$transaction(async db => {
    await db.user.upsert({ where: { id: reporterId }, update: {}, create: { id: reporterId, email: 'demo-reporter@sahai.invalid', password: reporterPassword } })
    for (const { input, proof, name, email, focus, slug } of prepared) {
      const { title, address, description, category, severity } = input
      const userId = demoId(slug+'/admin'), orgId = demoId(slug+'/org')
      // Upsert by fixture ID. An email collision with an existing user rolls back the batch.
      await db.user.upsert({ where: { id: userId }, update: { password: hash }, create: { id: userId, email, password: hash, userType: 'org_staff' } })
      await db.organization.upsert({ where: { id: orgId }, update: {}, create: {
        id: orgId, name, type: 'govt', legalStructure: 'govt_body', verificationStatus: 'verified',
        registrationNumber: 'SAHAI-DEMO-'+slug.toUpperCase(), yearEstablished: 2020, description: 'Fictional department for Sahai demonstrations.',
        contactName: 'Demo '+focus+' Coordinator', designation: 'Department coordinator', email,
        address, ...location, locationVerifiedAt: new Date(), focusAreas: [focus], serviceAreas: 'Connaught Place, New Delhi',
      } })
      await db.orgMember.upsert({ where: { orgId_userId: { orgId, userId } }, update: {}, create: { orgId, userId, role: 'admin' } })
      const id = demoId(slug+'/complaint')
      await db.report.upsert({ where: { id }, update: {}, create: { id, reference: 'DEMO-'+slug.toUpperCase(), userId: reporterId,
        title, publicTitle: title, rawText: description, address, category, severity, ...location, locationVerifiedAt: new Date(),
        jurisdiction: routeComplaint(category, location).jurisdiction, targetOrgId: orgId, routedDepartment: name, proof: { create: proof },
      } })
    }
  }, { timeout: 120000 })
  console.log('Seeded 10 demo departments and 10 complaints in PIN 110001.')
}
try { await seed() } catch (error) { console.error(error.message); process.exitCode = 1 } finally { await prisma.$disconnect() }
