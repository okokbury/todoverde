import { useState } from 'react'
import { sb } from '../supabase'
import { ambiente, useQuery } from '../lib'
import { Erro } from './comum'

// field: [key, label, type, options | reference table]
const SECOES = {
  espacos: {
    titulo: 'Espaços', ordem: 'nome', mostra: (x) => [x.nome, [rotTipo[x.tipo], x.luz_modelo].filter(Boolean).join(' · ')],
    campos: [['nome', 'Nome', 'text'], ['tipo', 'Tipo', 'select', [['externo', 'Externo (outdoor)'], ['tenda', 'Tenda'], ['sala', 'Sala']]],
      ['luz_modelo', 'Luz', 'text', null, 'Sol'], ['luz_w', 'Potência da luz (W)', 'number'],
      ['largura_cm', 'Largura (cm)', 'number'], ['profundidade_cm', 'Profundidade (cm)', 'number']],
  },
  geneticas: {
    titulo: 'Genéticas', ordem: 'nome',
    mostra: (x) => [x.nome, [x.banco, x.tipo === 'auto' ? 'automática' : 'fotoperíodo', x.flor_dias_min && `flor ${x.flor_dias_min}${x.flor_dias_max ? `–${x.flor_dias_max}` : ''} dias`].filter(Boolean).join(' · ')],
    campos: [['nome', 'Nome', 'text'], ['banco', 'Banco', 'text'], ['tipo', 'Tipo', 'select', [['foto', 'Fotoperíodo'], ['auto', 'Automática']]],
      ['flor_dias_min', 'Flora mín. (dias)', 'number'], ['flor_dias_max', 'Flora máx. (dias)', 'number'], ['notas', 'Notas', 'text']],
  },
  ciclos: {
    titulo: 'Ciclos', ordem: 'inicio', mostra: (x) => [x.nome, [x.espacos?.nome, x.substrato, x.fim ? 'encerrado' : 'ativo'].filter(Boolean).join(' · ')],
    select: '*, espacos(nome)',
    campos: [['nome', 'Nome', 'text'], ['espaco_id', 'Espaço', 'ref', 'espacos'], ['substrato', 'Substrato', 'text', null, 'Solo vivo'],
      ['inicio', 'Início', 'date'], ['fim', 'Fim (deixe vazio se ativo)', 'date']],
  },
}
const rotTipo = { externo: 'Externo', tenda: 'Tenda', sala: 'Sala' }

export default function Mais({ secao }) {
  const [amb, setAmb] = useState(ambiente())
  if (SECOES[secao]) return <Cadastro key={secao} nome={secao} {...SECOES[secao]} />
  const mudaAmb = (v) => { localStorage.setItem('ambiente', v); setAmb(v) }
  return (
    <>
      <h1>Mais</h1>
      <div className="grade">
        {Object.entries(SECOES).map(([k, s]) => <a key={k} href={`#/mais/${k}`} className="cartao linha"><span>{s.titulo}</span><span className="sec">›</span></a>)}
      </div>
      <h2>Dicas para cultivo</h2>
      <div className="chips">
        {[['outdoor', 'Outdoor (sol)'], ['indoor', 'Indoor (luz artificial)']].map(([k, n]) =>
          <button key={k} className={`chip ${amb === k ? 'on' : ''}`} aria-pressed={amb === k} onClick={() => mudaAmb(k)}>{n}</button>)}
      </div>
      <h2>Em breve</h2>
      <p className="sec">Chat IA, extrações, calculadoras, calendário, ambiente, IPM e histórico de ciclos chegam nas próximas fases.</p>
      <button className="btn sec2 cheio" style={{ marginTop: 24 }} onClick={() => sb.auth.signOut()}>Sair</button>
    </>
  )
}

function Cadastro({ nome, titulo, ordem, mostra, campos, select = '*' }) {
  const lista = useQuery(() => sb.from(nome).select(select).order(ordem), [nome])
  const refs = useQuery(async () => {
    const tabs = campos.filter((c) => c[2] === 'ref').map((c) => c[3])
    const r = await Promise.all(tabs.map((t) => sb.from(t).select('id, nome').order('nome')))
    return { data: Object.fromEntries(tabs.map((t, i) => [t, r[i].data || []])), error: null }
  }, [nome])
  const inicial = () => Object.fromEntries(campos.map(([k, , t, o, padrao]) => [k, padrao ?? (t === 'select' ? o[0][0] : '')]))
  const [v, setV] = useState(inicial)
  const [erro, setErro] = useState(null)

  async function salvar(e) {
    e.preventDefault()
    const linha = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x]))
    if (nome === 'ciclos' && !linha.inicio) delete linha.inicio // db default: today
    const { error } = await sb.from(nome).insert(linha)
    if (error) return setErro(error)
    setErro(null); setV(inicial()); lista.recarregar()
  }
  async function excluir(x) {
    if (!confirm(`Excluir "${x.nome}"?${nome === 'ciclos' ? ' As plantas desse ciclo também serão excluídas.' : ''}`)) return
    const { error } = await sb.from(nome).delete().eq('id', x.id)
    if (error) setErro(error); else lista.recarregar()
  }

  return (
    <>
      <a href="#/mais" className="sec">← Mais</a>
      <h1 style={{ marginTop: 12 }}>{titulo}</h1>
      <div className="duas">
        <div className="grade" style={{ gridTemplateColumns: '1fr' }}>
          <Erro e={lista.error} />
          {lista.data && !lista.data.length && <p className="sec">Nada cadastrado ainda.</p>}
          {lista.data?.map((x) => {
            const [a, b] = mostra(x)
            return <div key={x.id} className="cartao linha"><div><h3>{a}</h3><div className="sec">{b}</div></div>
              <button className="link" style={{ color: 'var(--txt2)' }} onClick={() => excluir(x)}>Excluir</button></div>
          })}
        </div>
        <form className="cartao" onSubmit={salvar}>
          <h3>Adicionar</h3>
          <div className="campos">
            {campos.map(([k, rot, t, o]) => (
              <div key={k} style={k === 'nome' || k === 'notas' ? { gridColumn: '1 / -1' } : null}>
                <label htmlFor={k}>{rot}</label>
                {t === 'select' ? <select id={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })}>{o.map(([val, n]) => <option key={val} value={val}>{n}</option>)}</select>
                  : t === 'ref' ? <select id={k} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })}><option value="">Nenhum</option>
                    {refs.data?.[o]?.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select>
                    : <input id={k} type={t} required={k === 'nome'} inputMode={t === 'number' ? 'decimal' : undefined} min={t === 'number' ? 0 : undefined}
                      value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
              </div>
            ))}
          </div>
          <Erro e={erro} />
          <button className="btn cheio" style={{ marginTop: 16 }}>Adicionar</button>
        </form>
      </div>
    </>
  )
}
