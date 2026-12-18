import { useMemo, useState } from 'react'
import { ReportContext } from './reportContextValue'

const initialData = {
  reporter: { name: '', age: '', gender: '', status: '', identity: '', campus: 'Telkom University', faculty: '', program: '', whatsapp: '', email: '', birth: '', relationToVictim: '' },
  reporterIsVictim: false,
  victim: { name: '', gender: '', status: '', faculty: '', program: '', contact: '', relation: '', birth: '' },
  parties: [{ id: 'party-1', name: '', gender: '', identity: '', campus: '', faculty: '', program: '', contact: '', relation: '', birth: '' }],
  incidents: [{ id: 'incident-1', dateStart: '', dateEnd: '', time: '', location: '', description: '' }],
  violationTypes: [],
  evidenceLinks: [],
  witnesses: [],
  evidence: { additionalDescription: '', reportedElsewhere: false, reportedTo: '', reportedToIsOther: false, reportedToOther: '', expectation: '', files: [] },
  consent: false,
}

export function ReportProvider({ children }) {
  const [data, setData] = useState(initialData)
  const [step, setStep] = useState(1)
  const value = useMemo(() => ({ data, setData, step, setStep }), [data, step])
  return <ReportContext.Provider value={value}>{children}</ReportContext.Provider>
}
