import { useState } from 'react'
import { sb } from '../supabase'
import { FASES, fase, dicas, hoje, ir, useQuery } from '../lib'
import { usePlantas, ListaPlantas, Erro } from './comum'

export default function Plantas({ fase: filtro }) {
  const { data: plantas, error, recarregar } = usePlantas(filtro)
  const nova = new URLSearchParams(location.hash.split('?')[1]).get('nova')
  const [aberto, setAberto] = useState(!!nova)
  const f = filtro && fase(filtro)

  return (
    <>
      <div className="linha"><h1>{f ? `Área de ${f.nome.toLowerCase()}` : 'Plantas'}</h1>
        <button className="btn" onClick={() => setAberto(true)}>Nova planta</button></div>
      <div className="abas" role="tablist">
        <a className={`chip ${!filtro ? 'on' : ''}`} href="#/plantas">Ativas</a>
        {FASES.map((x) => <a key={x.id} className={`chip ${filtro === x.id ? 'on' : ''}`} href={`#/plantas?fase=${x.id}`}>{x.nome}</a>)}
      </div>
      <div className={f && dicas(filtro).length ? 'duas' : ''}>
        <div>
          <Erro e={error} />
          {plantas && !plantas.length && <p className="vazio">Nenhuma planta {f ? `em ${f.nome.toLowerCase()}` : 'ativa'}.</p>}
          {plantas && <ListaPlantas plantas={plantas} />}
        </div>
        {f && dicas(filtro).length > 0 && (
          <div className="cartao dicas" style={{ marginTop: 0 }}>
            <h3>Dicas de {f.nome.toLowerCase()}</h3>
            <ul>{dicas(filtro).map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
        )}
      </div>
      {aberto && <NovaPlanta fechar={(ok) => { setAberto(false); if (nova) ir('#/plantas'); if (ok) recarregar() }} />}
    </>
  )
}

function NovaPlanta({ fechar }) {
  const opcoes = useQuery(async () => {
    const [c, g] = await Promise.all([
      sb.from('ciclos').select('id, nome').is('fim', null).order('inicio', { ascending: false }),
      sb.from('geneticas').select('id, nome').order('nome'),
    ])
    return { data: { ciclos: c.data || [], geneticas: g.data || [] }, error: c.error || g.error }
  })
  const [v, setV] = useState({ apelido: '', ciclo_id: '', genetica_id: '', origem: 'semente', vaso_l: '', data_germinacao: hoje(), fase: 'germinacao', inicio_fase: hoje() })
  const [erro, setErro] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    const linha = {
      apelido: v.apelido.trim(), origem: v.origem, fase: v.fase, data_germinacao: v.data_germinacao,
      ciclo_id: v.ciclo_id || null, genetica_id: v.genetica_id || null, vaso_l: v.vaso_l || null,
    }
    if (v.fase !== 'germinacao') linha[fase(v.fase).campo] = v.inicio_fase
    const { error } = await sb.from('plantas').insert(linha)
    setSalvando(false)
    if (error) setErro(error); else fechar(true)
  }

  const o = opcoes.data
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div>
        <h2 style={{ marginTop: 0 }}>Nova planta</h2>
        <form onSubmit={salvar}>
          <label htmlFor="ap">Nome ou apelido</label>
          <input id="ap" required value={v.apelido} onChange={set('apelido')} placeholder="Ex.: Gorilla #1" />
          <div className="campos">
            <div><label htmlFor="ci">Ciclo</label>
              <select id="ci" value={v.ciclo_id} onChange={set('ciclo_id')}><option value="">Sem ciclo</option>
                {o?.ciclos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
            <div><label htmlFor="ge">Genética</label>
              <select id="ge" value={v.genetica_id} onChange={set('genetica_id')}><option value="">Não informada</option>
                {o?.geneticas.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</select></div>
            <div><label htmlFor="or">Origem</label>
              <select id="or" value={v.origem} onChange={set('origem')}>
                <option value="semente">Semente</option><option value="clone">Clone</option><option value="mae">Planta mãe</option></select></div>
            <div><label htmlFor="va">Vaso (L)</label>
              <input id="va" type="number" inputMode="decimal" min="0" step="any" value={v.vaso_l} onChange={set('vaso_l')} placeholder="Ex.: 20" /></div>
            <div><label htmlFor="dg">Início (germinação)</label>
              <input id="dg" type="date" required value={v.data_germinacao} onChange={set('data_germinacao')} /></div>
            <div><label htmlFor="fa">Fase atual</label>
              <select id="fa" value={v.fase} onChange={set('fase')}>
                {FASES.slice(0, 5).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></div>
          </div>
          {v.fase !== 'germinacao' && <>
            <label htmlFor="if">Início da fase atual</label>
            <input id="if" type="date" required value={v.inicio_fase} onChange={set('inicio_fase')} />
          </>}
          <p className="sec" style={{ marginTop: 12 }}>Ciclos e genéticas são cadastrados em Mais.</p>
          <Erro e={erro || opcoes.error} />
          <div className="campos" style={{ marginTop: 12 }}>
            <button type="button" className="btn sec2" onClick={() => fechar()}>Cancelar</button>
            <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Criar planta'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
