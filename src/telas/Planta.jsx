import { useState } from 'react'
import { sb } from '../supabase'
import { fase, proximaFase, diasDesde, dataBR, hoje, ir, useFotoUrls, useQuery } from '../lib'
import { Erro, limparFotos } from './comum'

const MEDIDAS = [
  ['volume_l', 'Volume', 'L'], ['ph_entrada', 'pH entrada', ''], ['ec_entrada', 'EC entrada', ''],
  ['ph_runoff', 'pH runoff', ''], ['ec_runoff', 'EC runoff', ''], ['altura_cm', 'Altura', 'cm'],
  ['temp_c', 'Temp', '°C'], ['ur', 'UR', '%'], ['peso_g', 'Peso', 'g'],
]

export default function Planta({ id }) {
  const q = useQuery(() => sb.from('plantas')
    .select('*, geneticas(nome, flor_dias_min, flor_dias_max), ciclos(nome, substrato, espacos(nome, tipo)), registros(*, fotos(caminho))')
    .eq('id', id).order('data', { referencedTable: 'registros', ascending: false }).maybeSingle(), [id])
  const [avancar, setAvancar] = useState(false)
  const p = q.data
  const caminhos = p ? p.registros.flatMap((r) => r.fotos.map((f) => f.caminho)) : []
  const urls = useFotoUrls(caminhos)

  if (q.error) return <Erro e={q.error} />
  if (!p) return q.loading ? null : <p className="vazio">Planta não encontrada.</p>

  const f = fase(p.fase)
  const prox = proximaFase(p.fase)
  const g = p.geneticas
  const diaFlor = p.fase === 'floracao' && diasDesde(p.data_floracao)

  async function excluirRegistro(r) {
    if (!confirm('Excluir este registro e as fotos dele?')) return
    await sb.from('registros').delete().eq('id', r.id)
    await limparFotos(r.fotos.map((x) => x.caminho))
    q.recarregar()
  }
  async function excluirPlanta() {
    if (!confirm(`Excluir ${p.apelido} com todo o histórico? Isso não pode ser desfeito.`)) return
    await sb.from('plantas').delete().eq('id', p.id)
    await limparFotos(caminhos)
    ir('#/plantas')
  }

  return (
    <>
      <a href="#/plantas" className="sec">← Plantas</a>
      <div className="duas" style={{ marginTop: 12 }}>
        <div>
          {caminhos[0] && urls[caminhos[0]] ? <img className="capa" src={urls[caminhos[0]]} alt={`Foto mais recente de ${p.apelido}`} />
            : <div className="capa">Sem fotos ainda</div>}
          <h1 style={{ marginTop: 16, marginBottom: 4 }}>{p.apelido}</h1>
          <p className="sec">{g?.nome || 'Genética não informada'}{p.ciclos ? ` · ${p.ciclos.nome}` : ''}</p>
          <p className="num" style={{ color: 'var(--verde)' }}>
            {f.nome} · dia {diasDesde(p[f.campo]) ?? '–'} · {diasDesde(p.data_germinacao)} dias no total
          </p>
          {diaFlor !== false && g?.flor_dias_min && (
            <p className="sec num">Janela de colheita da genética: dia {g.flor_dias_min}{g.flor_dias_max ? `–${g.flor_dias_max}` : ''} de flor
              {diaFlor < g.flor_dias_min ? ` (faltam ~${g.flor_dias_min - diaFlor} dias)` : ' (já na janela: confira os tricomas)'}</p>
          )}
          <div className="medidas">
            {p.vaso_l && <span>Vaso <b>{p.vaso_l} L</b></span>}
            <span>Origem <b>{{ semente: 'semente', clone: 'clone', mae: 'planta mãe' }[p.origem]}</b></span>
            {p.ciclos?.substrato && <span>Substrato <b>{p.ciclos.substrato}</b></span>}
            {p.ciclos?.espacos && <span>Espaço <b>{p.ciclos.espacos.nome}</b></span>}
            {p.peso_umido_g && <span>Úmido <b>{p.peso_umido_g} g</b></span>}
            {p.peso_trim_g && <span>Trim <b>{p.peso_trim_g} g</b></span>}
            {p.peso_seco_g && <span>Seco <b>{p.peso_seco_g} g</b></span>}
          </div>
          <div className="campos" style={{ marginTop: 16, gap: 10 }}>
            <a className="btn" href={`#/registrar?planta=${p.id}`} style={{ textAlign: 'center' }}>Registrar</a>
            <a className="btn sec2" href={`#/chat?planta=${p.id}`} style={{ textAlign: 'center' }}>Perguntar à IA</a>
            {prox && <button className="btn sec2" onClick={() => setAvancar(true)}>Avançar para {prox.nome.toLowerCase()}</button>}
          </div>
        </div>
        <div>
          <h2>Linha do tempo</h2>
          {!p.registros.length && <p className="sec">Nenhum registro ainda.</p>}
          <div className="grade" style={{ gridTemplateColumns: '1fr' }}>
            {p.registros.map((r) => (
              <div key={r.id} className="cartao">
                <div className="linha"><b className="num">{dataBR(r.data)}</b>
                  <button className="link" style={{ color: 'var(--txt2)', padding: 0 }} onClick={() => excluirRegistro(r)} aria-label="Excluir registro">Excluir</button></div>
                {r.acoes.length > 0 && <div className="chips" style={{ marginTop: 6 }}>{r.acoes.map((a) => <span key={a} className="chip peq">{a}</span>)}</div>}
                <div className="medidas">{MEDIDAS.filter(([k]) => r[k] != null).map(([k, n, u]) => <span key={k}>{n} <b>{r[k]}{u && ` ${u}`}</b></span>)}</div>
                {r.nota && <p style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{r.nota}</p>}
                {r.fotos.length > 0 && <div className="fotos">{r.fotos.map((x) => urls[x.caminho] &&
                  <a key={x.caminho} href={urls[x.caminho]} target="_blank" rel="noreferrer"><img src={urls[x.caminho]} alt="" loading="lazy" /></a>)}</div>}
              </div>
            ))}
          </div>
          <button className="btn perigo cheio" style={{ marginTop: 24 }} onClick={excluirPlanta}>Excluir planta</button>
        </div>
      </div>
      {avancar && <Avancar p={p} prox={prox} fechar={(ok) => { setAvancar(false); if (ok) q.recarregar() }} />}
    </>
  )
}

function Avancar({ p, prox, fechar }) {
  const [v, setV] = useState({ data: hoje(), peso_umido_g: '', peso_trim_g: '', peso_seco_g: '' })
  const [erro, setErro] = useState(null)
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })
  const num = (k, rotulo) => <div><label htmlFor={k}>{rotulo}</label>
    <input id={k} type="number" inputMode="decimal" min="0" step="any" value={v[k]} onChange={set(k)} /></div>

  async function salvar(e) {
    e.preventDefault()
    const mud = { fase: prox.id, [prox.campo]: v.data }
    for (const k of ['peso_umido_g', 'peso_trim_g', 'peso_seco_g']) if (v[k] !== '') mud[k] = v[k]
    const { error } = await sb.from('plantas').update(mud).eq('id', p.id)
    if (error) setErro(error); else fechar(true)
  }

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div>
        <h2 style={{ marginTop: 0 }}>{prox.id === 'secagem' ? 'Colheita' : `Avançar para ${prox.nome.toLowerCase()}`}</h2>
        {prox.id === 'floracao' && <p className="sec">Indoor: troque o timer para 12/12. Outdoor: registre quando os primeiros pistilos aparecerem.</p>}
        <form onSubmit={salvar}>
          <label htmlFor="dt">Data</label>
          <input id="dt" type="date" required value={v.data} onChange={set('data')} />
          {prox.id === 'secagem' && <div className="campos">{num('peso_umido_g', 'Peso úmido (g)')}{num('peso_trim_g', 'Trim guardado (g)')}</div>}
          {(prox.id === 'cura' || (prox.id === 'finalizada' && !p.peso_seco_g)) && num('peso_seco_g', 'Peso seco (g)')}
          <Erro e={erro} />
          <div className="campos" style={{ marginTop: 16 }}>
            <button type="button" className="btn sec2" onClick={() => fechar()}>Cancelar</button>
            <button className="btn">Confirmar</button>
          </div>
        </form>
      </div>
    </div>
  )
}
