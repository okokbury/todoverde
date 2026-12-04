import { sb } from '../supabase'
import { fase, diasDesde, useFotoUrls, useQuery } from '../lib'

// active (or filtered) plants with their latest photo path
export function usePlantas(filtroFase) {
  return useQuery(async () => {
    let q = sb.from('plantas').select('*, geneticas(nome), ciclos(nome)').order('created_at')
    q = filtroFase ? q.eq('fase', filtroFase) : q.neq('fase', 'finalizada')
    const { data, error } = await q
    if (error) return { data: null, error }
    const { data: fotos } = await sb.from('fotos').select('planta_id, caminho').order('created_at', { ascending: false }).limit(300)
    const ultima = {}
    for (const f of fotos || []) ultima[f.planta_id] ??= f.caminho
    return { data: data.map((p) => ({ ...p, foto: ultima[p.id] })), error: null }
  }, [filtroFase])
}

export function ListaPlantas({ plantas }) {
  const urls = useFotoUrls(plantas.map((p) => p.foto).filter(Boolean))
  return (
    <div className="grade">
      {plantas.map((p) => {
        const f = fase(p.fase)
        return (
          <a key={p.id} href={`#/planta/${p.id}`} className="cartao planta">
            {urls[p.foto] ? <img className="thumb" src={urls[p.foto]} alt="" /> : <div className="thumb">🌱</div>}
            <div style={{ minWidth: 0 }}>
              <h3>{p.apelido}</h3>
              <div className="sec">{p.geneticas?.nome || 'Genética não informada'}</div>
              <div className="sec num" style={{ color: 'var(--verde)' }}>
                {f.nome} · dia {diasDesde(p[f.campo]) ?? '–'} · {diasDesde(p.data_germinacao)} dias no total
              </div>
            </div>
          </a>
        )
      })}
    </div>
  )
}

export const Erro = ({ e }) => e ? <p className="erro">Erro: {e.message}</p> : null

// removes storage files no longer referenced by any foto row (paths are shared across plants)
export async function limparFotos(caminhos) {
  if (!caminhos.length) return
  const { data } = await sb.from('fotos').select('caminho').in('caminho', caminhos)
  const usados = new Set((data || []).map((f) => f.caminho))
  const soltos = caminhos.filter((c) => !usados.has(c))
  if (soltos.length) await sb.storage.from('fotos').remove(soltos)
}
