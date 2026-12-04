import { useEffect, useState } from 'react'
import { sb } from '../supabase'
import { ACOES, comprimir, ir, useQuery } from '../lib'
import { Erro } from './comum'

const CAMPOS = [
  ['volume_l', 'Volume (L)'], ['altura_cm', 'Altura (cm)'], ['ph_entrada', 'pH entrada'], ['ec_entrada', 'EC entrada'],
  ['ph_runoff', 'pH runoff'], ['ec_runoff', 'EC runoff'], ['temp_c', 'Temperatura (°C)'], ['ur', 'Umidade (%)'], ['peso_g', 'Peso (g)'],
]

export default function Registrar({ plantaId }) {
  const plantas = useQuery(() => sb.from('plantas').select('id, apelido, fase').neq('fase', 'finalizada').order('created_at'))
  const [sel, setSel] = useState(plantaId ? [plantaId] : [])
  const [acoes, setAcoes] = useState([])
  const [fotos, setFotos] = useState([])
  const [tipo, setTipo] = useState('geral')
  const [med, setMed] = useState({})
  const [verMed, setVerMed] = useState(false)
  const [nota, setNota] = useState('')
  const [status, setStatus] = useState(null)
  const [erro, setErro] = useState(null)

  useEffect(() => () => fotos.forEach((f) => URL.revokeObjectURL(f.url)), [fotos])
  const alterna = (lista, setLista, x) => setLista(lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x])

  async function salvar() {
    setErro(null)
    try {
      const { data: { user } } = await sb.auth.getUser()
      const caminhos = []
      for (const [i, f] of fotos.entries()) {
        setStatus(`Enviando foto ${i + 1} de ${fotos.length}…`)
        const blob = await comprimir(f.file, tipo === 'geral' ? 1600 : 2400)
        const caminho = `${user.id}/${crypto.randomUUID()}.jpg`
        const { error } = await sb.storage.from('fotos').upload(caminho, blob, { contentType: 'image/jpeg' })
        if (error) throw error
        caminhos.push(caminho)
      }
      setStatus('Salvando…')
      const medidas = Object.fromEntries(Object.entries(med).filter(([, v]) => v !== ''))
      const { data: regs, error } = await sb.from('registros')
        .insert(sel.map((planta_id) => ({ planta_id, acoes, nota: nota.trim() || null, ...medidas }))).select('id, planta_id')
      if (error) throw error
      // one upload, linked to every selected plant
      const linhas = regs.flatMap((r) => caminhos.map((caminho) => ({ planta_id: r.planta_id, registro_id: r.id, caminho, tipo })))
      if (linhas.length) { const { error: e2 } = await sb.from('fotos').insert(linhas); if (e2) throw e2 }
      ir(sel.length === 1 ? `#/planta/${sel[0]}` : '#/')
    } catch (e) {
      setErro(e); setStatus(null)
    }
  }

  const vazio = !acoes.length && !fotos.length && !nota.trim() && !Object.values(med).some((v) => v !== '')
  return (
    <>
      <h1>Registrar</h1>
      <div className="duas">
        <div>
          <label>Plantas</label>
          {plantas.data && !plantas.data.length && <p className="sec">Crie uma planta primeiro em Plantas.</p>}
          <div className="chips">
            {plantas.data?.length > 1 && <button className={`chip ${sel.length === plantas.data.length ? 'on' : ''}`}
              onClick={() => setSel(sel.length === plantas.data.length ? [] : plantas.data.map((p) => p.id))}>Todas</button>}
            {plantas.data?.map((p) => <button key={p.id} className={`chip ${sel.includes(p.id) ? 'on' : ''}`} aria-pressed={sel.includes(p.id)}
              onClick={() => alterna(sel, setSel, p.id)}>{p.apelido}</button>)}
          </div>

          <label>O que foi feito</label>
          <div className="chips">
            {ACOES.map((a) => <button key={a} className={`chip ${acoes.includes(a) ? 'on' : ''}`} aria-pressed={acoes.includes(a)}
              onClick={() => alterna(acoes, setAcoes, a)}>{a}</button>)}
          </div>

          <label htmlFor="fotos">Fotos</label>
          <input id="fotos" type="file" accept="image/*" multiple
            onChange={(e) => setFotos([...fotos, ...[...e.target.files].map((file) => ({ file, url: URL.createObjectURL(file) }))])} />
          {fotos.length > 0 && <>
            <div className="fotos">{fotos.map((f, i) => <button key={f.url} style={{ padding: 0, border: 0, background: 'none' }}
              aria-label="Remover foto" onClick={() => setFotos(fotos.filter((_, j) => j !== i))}><img src={f.url} alt="" /></button>)}</div>
            <p className="sec" style={{ marginTop: 4 }}>Toque numa foto para remover.</p>
            <div className="chips">{[['geral', 'Geral'], ['macro', 'Macro'], ['tricoma', 'Tricomas'], ['praga', 'Praga']].map(([k, n]) =>
              <button key={k} className={`chip ${tipo === k ? 'on' : ''}`} onClick={() => setTipo(k)}>{n}</button>)}</div>
          </>}
        </div>
        <div>
          <button className="link" onClick={() => setVerMed(!verMed)} aria-expanded={verMed}>{verMed ? '− Ocultar medições' : '+ Medições (opcional)'}</button>
          {verMed && <div className="campos">{CAMPOS.map(([k, n]) => <div key={k}><label htmlFor={k}>{n}</label>
            <input id={k} type="number" inputMode="decimal" step="any" value={med[k] ?? ''} onChange={(e) => setMed({ ...med, [k]: e.target.value })} /></div>)}</div>}

          <label htmlFor="nota">Nota</label>
          <textarea id="nota" rows={4} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Como a planta está hoje?" />
          <Erro e={erro} />
          <button className="btn cheio" style={{ marginTop: 16 }} disabled={!sel.length || vazio || !!status} onClick={salvar}>
            {status || 'Salvar registro'}</button>
        </div>
      </div>
    </>
  )
}
