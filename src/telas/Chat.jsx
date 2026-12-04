import { useEffect, useRef, useState } from 'react'
import { sb } from '../supabase'
import { comprimir, dataBR, ir, useFotoUrls, useQuery } from '../lib'
import { Erro } from './comum'

// Gemini free quota resets at midnight Pacific = 08:00 UTC (PST)
function inicioCota() {
  const d = new Date(); d.setUTCHours(8, 0, 0, 0)
  if (Date.now() < d) d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString()
}

export default function Chat({ conversaId, plantaId }) {
  const conversas = useQuery(() => sb.from('conversas_ia').select('id, titulo, created_at, plantas(apelido)').order('created_at', { ascending: false }).limit(50), [conversaId])
  const lista = (
    <div>
      <div className="linha"><h1>Chat IA</h1>{conversaId && <a className="btn sec2" href="#/chat">Nova</a>}</div>
      <Erro e={conversas.error} />
      <div className="grade" style={{ gridTemplateColumns: '1fr' }}>
        {conversas.data?.map((c) => (
          <a key={c.id} href={`#/chat/${c.id}`} className="cartao" style={c.id === conversaId ? { borderColor: 'var(--verde)' } : null}>
            <h3>{c.titulo}</h3>
            <div className="sec">{c.plantas?.apelido || 'Geral'} · {dataBR(c.created_at)}</div>
          </a>
        ))}
      </div>
    </div>
  )
  return (
    <div className="chat-layout">
      <aside className={conversaId ? 'so-desk-bloco' : ''}>{lista}</aside>
      <section>
        {conversaId && <a href="#/chat" className="sec so-mobile">← Conversas</a>}
        <Conversa key={conversaId || 'nova'} conversaId={conversaId} plantaId={plantaId} />
      </section>
    </div>
  )
}

function Conversa({ conversaId, plantaId }) {
  const conv = useQuery(() => conversaId
    ? sb.from('conversas_ia').select('id, titulo, planta_id, plantas(apelido), mensagens_ia(id, papel, texto, fotos, modelo, created_at)')
      .eq('id', conversaId).order('created_at', { referencedTable: 'mensagens_ia' }).maybeSingle()
    : Promise.resolve({ data: null, error: null }), [conversaId])
  const plantas = useQuery(() => sb.from('plantas').select('id, apelido').neq('fase', 'finalizada').order('created_at'))
  const usadas = useQuery(async () => {
    const r = await sb.from('mensagens_ia').select('id', { count: 'exact', head: true })
      .eq('papel', 'model').eq('modo', 'completo').gte('created_at', inicioCota())
    return { data: r.count, error: r.error }
  }, [conversaId])
  const [sobre, setSobre] = useState(plantaId || '')
  const [modo, setModo] = useState(localStorage.getItem('modo') || 'rapido')
  const [texto, setTexto] = useState('')
  const [fotos, setFotos] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [pendente, setPendente] = useState(null)
  const [erro, setErro] = useState(null)
  const fim = useRef(null)

  const msgs = [...(conv.data?.mensagens_ia || []), ...(pendente ? [pendente] : [])]
  const urls = useFotoUrls(msgs.flatMap((m) => m.fotos || []))
  useEffect(() => { fim.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])

  const mudaModo = (m) => { setModo(m); localStorage.setItem('modo', m) }

  async function enviar(e) {
    e.preventDefault()
    if (!texto.trim()) return
    setEnviando(true); setErro(null)
    try {
      const { data: { user } } = await sb.auth.getUser()
      const caminhos = []
      for (const f of fotos) {
        const caminho = `${user.id}/chat/${crypto.randomUUID()}.jpg`
        const { error } = await sb.storage.from('fotos').upload(caminho, await comprimir(f.file), { contentType: 'image/jpeg' })
        if (error) throw error
        caminhos.push(caminho)
      }
      setPendente({ id: 'p', papel: 'user', texto, fotos: caminhos })
      const { data, error } = await sb.functions.invoke('chat', {
        body: { conversa_id: conversaId, planta_id: conversaId ? undefined : sobre || undefined, texto, fotos: caminhos, modo },
      })
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.erro || error.message)
      setTexto(''); setFotos([]); setPendente(null)
      if (conversaId) { conv.recarregar(); usadas.recarregar() } else ir(`#/chat/${data.conversa_id}`)
    } catch (e) {
      setErro(e); setPendente(null)
    }
    setEnviando(false)
  }

  async function salvarNaPlanta(m) {
    const { error } = await sb.from('registros').insert({ planta_id: conv.data.planta_id, acoes: ['Observação'], nota: `Resposta da IA:\n\n${m.texto}` })
    if (error) setErro(error); else alert('Salvo na linha do tempo da planta.')
  }
  async function excluir() {
    if (!confirm('Excluir esta conversa?')) return
    await sb.from('conversas_ia').delete().eq('id', conversaId)
    ir('#/chat')
  }

  return (
    <div className="cartao" style={{ marginBottom: 16 }}>
      {conv.data ? (
        <div className="linha"><div><h3>{conv.data.titulo}</h3><div className="sec">{conv.data.plantas?.apelido || 'Conversa geral'}</div></div>
          <button className="link" style={{ color: 'var(--txt2)' }} onClick={excluir}>Excluir</button></div>
      ) : (
        <>
          <h3>Nova conversa</h3>
          <label htmlFor="sobre">Sobre</label>
          <select id="sobre" value={sobre} onChange={(e) => setSobre(e.target.value)}>
            <option value="">Geral (sem planta)</option>
            {plantas.data?.map((p) => <option key={p.id} value={p.id}>{p.apelido}</option>)}
          </select>
          <p className="sec" style={{ marginTop: 6 }}>Com uma planta escolhida, a IA recebe a fase, os dias e os registros dos últimos 14 dias.</p>
        </>
      )}

      <div className="msgs">
        {msgs.map((m) => (
          <div key={m.id} className={`msg ${m.papel}`}>
            {m.fotos?.length > 0 && <div className="fotos">{m.fotos.map((f) => urls[f] && <img key={f} src={urls[f]} alt="" />)}</div>}
            {m.papel === 'model' ? <Markdown texto={m.texto} /> : <p style={{ whiteSpace: 'pre-wrap' }}>{m.texto}</p>}
            {m.papel === 'model' && <div className="linha sec" style={{ fontSize: 12 }}><span>{m.modelo}</span>
              {conv.data?.planta_id && <button className="link" onClick={() => salvarNaPlanta(m)}>Salvar na planta</button>}</div>}
          </div>
        ))}
        {enviando && pendente && <div className="msg model sec">Pensando… o modo completo pode levar até um minuto.</div>}
        <div ref={fim} />
      </div>

      <form onSubmit={enviar}>
        <div className="chips" style={{ marginTop: 12 }}>
          <button type="button" className={`chip ${modo === 'rapido' ? 'on' : ''}`} aria-pressed={modo === 'rapido'} onClick={() => mudaModo('rapido')}>Rápido</button>
          <button type="button" className={`chip ${modo === 'completo' ? 'on' : ''}`} aria-pressed={modo === 'completo'} onClick={() => mudaModo('completo')}>Completo</button>
        </div>
        {modo === 'completo' && <p className="sec" style={{ marginTop: 6 }}>Resposta nas 10 seções. Usadas hoje: {usadas.data ?? '…'} de ~20 do plano gratuito.</p>}
        <label htmlFor="msg" className="sr">Mensagem</label>
        <textarea id="msg" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pergunte sobre o cultivo ou descreva o que vê na planta" />
        {fotos.length > 0 && <div className="fotos">{fotos.map((f, i) => <button type="button" key={f.url} style={{ padding: 0, border: 0, background: 'none' }}
          aria-label="Remover foto" onClick={() => setFotos(fotos.filter((_, j) => j !== i))}><img src={f.url} alt="" /></button>)}</div>}
        <Erro e={erro} />
        <div className="linha" style={{ marginTop: 10 }}>
          <label className="btn sec2" style={{ margin: 0, fontSize: 15 }}>
            Foto{fotos.length ? ` (${fotos.length})` : ''}
            <input type="file" accept="image/*" multiple hidden onChange={(e) =>
              setFotos([...fotos, ...[...e.target.files].map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, 4))} />
          </label>
          <button className="btn" disabled={enviando || !texto.trim()}>{enviando ? 'Enviando…' : 'Enviar'}</button>
        </div>
      </form>
    </div>
  )
}

// minimal markdown: headings, lists, bold. Text is never injected as HTML.
function Markdown({ texto }) {
  const negrito = (s) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))
  const blocos = []
  let lista = null
  for (const linha of texto.split('\n')) {
    const h = linha.match(/^#{1,4}\s+(.*)/)
    const li = linha.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/)
    if (li) { (lista ??= []).push(li[1]); continue }
    if (lista) { blocos.push(<ul key={blocos.length}>{lista.map((x, i) => <li key={i}>{negrito(x)}</li>)}</ul>); lista = null }
    if (h) blocos.push(<h4 key={blocos.length}>{negrito(h[1])}</h4>)
    else if (linha.trim()) blocos.push(<p key={blocos.length}>{negrito(linha)}</p>)
  }
  if (lista) blocos.push(<ul key={blocos.length}>{lista.map((x, i) => <li key={i}>{negrito(x)}</li>)}</ul>)
  return <div className="md">{blocos}</div>
}
