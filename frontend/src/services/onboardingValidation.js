const requiredTextFields = {
  organisationName: 'Organisation name',
  organisationType: 'Organisation type',
  legalStructure: 'Legal structure',
  registrationNumber: 'Registration number',
  yearEstablished: 'Year established',
  description: 'About the organisation',
  contactName: 'Contact person',
  designation: 'Designation',
  email: 'Official email',
  phone: 'Mobile number',
  address: 'Registered office address',
  serviceAreas: 'Areas served',
}

export function getOnboardingError(form) {
  const missing = Object.entries(requiredTextFields)
    .filter(([key]) => !String(form[key] ?? '').trim())
    .map(([, label]) => label)
  if (missing.length) return `Please fill in: ${missing.join(', ')}.`
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Enter a valid official email address.'
  if (!/^\d{10}$/.test(form.phone)) return 'Enter a valid 10-digit mobile number.'
  if (!/^\d{6}$/.test(form.pincode)) return 'Enter a 6-digit PIN code under Registered office location.'
  if (!form.district || !form.state) return 'Click Check beside the PIN code to load the district, state and post offices.'
  if (!form.postOffice) return 'Select your post office or locality from the PIN code results.'
  if (!form.city.trim()) return 'Enter the city or town for your registered office.'
  if (![form.lat, form.lng].every(value => value != null && String(value).trim() && Number.isFinite(Number(value)))) {
    return 'Select the exact registered office on the map, or choose Use current location while at the office.'
  }
  if (!form.focusAreas.length) return 'Select at least one primary focus area.'
  if (!form.registrationCertificate) return 'Upload the registration certificate.'
  if (!form.panDocument) return 'Upload the organisation PAN document.'
  if (!form.declaration) return 'Confirm the declaration before submitting.'
  return ''
}
