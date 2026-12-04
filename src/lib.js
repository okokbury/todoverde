import { useEffect, useState } from 'react'
import { sb } from './supabase'

export const FASES = [
  { id: 'germinacao', nome: 'Germinação', campo: 'data_germinacao' },
  { id: 'vegetacao', nome: 'Vegetação', campo: 'data_vegetacao' },
  { id: 'floracao', nome: 'Floração', campo: 'data_floracao' },
  { id: 'secagem', nome: 'Secagem', campo: 'data_colheita' },
  { id: 'cura', nome: 'Cura', campo: 'data_cura' },
  { id: 'finalizada', nome: 'Finalizada', campo: 'data_fim' },
]
export const fase = (id) => FASES.find((f) => f.id === id)
export const proximaFase = (id) => FASES[FASES.findIndex((f) => f.id === id) + 1]

// tips per phase: `todos` always, plus `indoor` or `outdoor` by the chosen environment
export const DICAS = {
  germinacao: {
    todos: ['Não encharque: regas pequenas ao redor da muda.'],
    outdoor: ['Proteja a muda de sol forte e chuva nos primeiros dias e acostume ao sol direto aos poucos.'],
    indoor: ['Umidade alta (70–80%) e 22–26 °C.', 'Luz suave: PPFD de 100–300 µmol/m²/s.'],
  },
  vegetacao: {
    todos: [
      'Regue quando o vaso ficar leve; no solo vivo, mantenha úmido sem encharcar.',
      'Topping e LST até cerca de 2 semanas antes da floração começar.',
    ],
    outdoor: [
      'Quanto mais sol direto, melhor: busque 6 horas ou mais por dia.',
      'Genéticas foto vegetam com dias longos (primavera e verão) e florescem quando os dias encurtam, depois do fim do verão.',
      'Cobertura morta (mulch) no solo vivo segura umidade e protege a vida do solo.',
      'Água com cloro: deixe descansar antes de regar o solo vivo.',
    ],
    indoor: [
      'Fotoperíodo 18/6 (ou 20/4).',
      'PPFD de 300–600 µmol/m²/s, DLI de ~20–40 mol/m²/dia.',
      'VPD de 0,8–1,2 kPa (ex.: 25 °C com 60–70% de UR).',
    ],
  },
  floracao: {
    todos: [
      'Desfolha leve / lollipop por volta do dia 21 de flor ajuda o ar a circular.',
      'Colha pelos tricomas (maioria leitosa, alguns âmbar), não só pelos pistilos.',
    ],
    outdoor: [
      'Chuva e orvalho em buds densos são o maior risco de botrytis: uma cobertura contra chuva ajuda muito.',
      'Procure lagartas dentro dos buds; Bt (Bacillus thuringiensis) é o controle biológico mais usado.',
      'Luz artificial à noite perto da planta (poste, lâmpada) pode atrapalhar a floração.',
    ],
    indoor: [
      '12/12 com escuro total: vazamentos de luz aumentam o risco de hermafroditismo.',
      'PPFD de 600–900 µmol/m²/s (mais só com CO₂ e ambiente bem controlado).',
      'VPD de 1,0–1,5 kPa; UR de 40–50% nas semanas finais.',
    ],
  },
  secagem: {
    todos: [
      'Método 60/60: ~18 °C e ~60% de UR, no escuro.',
      'Ar circulando no ambiente, sem vento direto nas flores.',
      'De 7 a 14 dias, até o galho fino estalar ao dobrar (stem snap).',
      'A perda típica é de 70–80% do peso úmido.',
    ],
  },
  cura: {
    todos: [
      'Potes com 58–65% de UR interna; use um higrômetro dentro do pote.',
      'Abra os potes (burp) 1–2x ao dia na primeira semana, depois espace.',
      'Mínimo de 2–4 semanas; aroma e suavidade seguem melhorando depois disso.',
    ],
  },
  finalizada: { todos: [] },
}
export const AMBIENTE_PADRAO = 'outdoor'
export const ambiente = () => localStorage.getItem('ambiente') || AMBIENTE_PADRAO
export const dicas = (f) => [...(DICAS[f]?.todos || []), ...(DICAS[f]?.[ambiente()] || [])]

export const ACOES = ['Regou', 'Nutriu', 'Podou', 'Treinou', 'Desfolhou', 'Transplantou', 'IPM', 'Observação']

export const hoje = () => new Date().toLocaleDateString('sv') // YYYY-MM-DD local

// whole days between a YYYY-MM-DD date and today, local time
export function diasDesde(data) {
  if (!data) return null
  const [y, m, d] = data.slice(0, 10).split('-').map(Number)
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return Math.round((t - new Date(y, m - 1, d)) / 864e5)
}

export const dataBR = (iso) => new Date(iso.length === 10 ? iso + 'T12:00' : iso)
  .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

// Re-encodes the photo: smaller upload and no EXIF (GPS) metadata.
export async function comprimir(file, max = 1600) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, err) => c.toBlob((b) => (b ? ok(b) : err(new Error('Falha ao processar foto'))), 'image/jpeg', 0.85))
}

// signed URLs for private photos, keyed by storage path
export function useFotoUrls(caminhos) {
  const [urls, setUrls] = useState({})
  const key = caminhos.join('|')
  useEffect(() => {
    if (!caminhos.length) return
    sb.storage.from('fotos').createSignedUrls(caminhos, 3600).then(({ data }) => {
      setUrls(Object.fromEntries((data || []).filter((u) => u.signedUrl).map((u) => [u.path, u.signedUrl])))
    })
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return urls
}

export function useQuery(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const [n, setN] = useState(0)
  useEffect(() => {
    let vivo = true
    setState((s) => ({ ...s, loading: true }))
    fn().then(({ data, error }) => vivo && setState({ data, error, loading: false }))
    return () => { vivo = false }
  }, [...deps, n]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, recarregar: () => setN((x) => x + 1) }
}

export const ir = (h) => { location.hash = h }
