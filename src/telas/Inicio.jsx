import { FASES, dicas } from '../lib'
import { usePlantas, ListaPlantas, Erro } from './comum'

export default function Inicio() {
  const { data: plantas, error } = usePlantas()
  const hora = new Date().getHours()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <>
      <h1>{saudacao}</h1>
      <Erro e={error} />
      {plantas && !plantas.length && (
        <div className="cartao vazio">
          <p>Nenhuma planta ativa ainda.</p>
          <p className="sec">Cadastre um espaço e uma genética em Mais, depois crie a primeira planta.</p>
          <a className="btn" href="#/plantas?nova=1" style={{ display: 'inline-block', marginTop: 8 }}>Nova planta</a>
        </div>
      )}
      {plantas?.length > 0 && (
        <div className="duas">
          <div>
            <div className="fases">
              {FASES.slice(0, 5).map((f) => (
                <a key={f.id} href={`#/plantas?fase=${f.id}`} className="fase-card">
                  <b className="num">{plantas.filter((p) => p.fase === f.id).length}</b>
                  <span className="sec">{f.nome}</span>
                </a>
              ))}
            </div>
            <h2>Plantas ativas</h2>
            <ListaPlantas plantas={plantas} />
          </div>
          <div>
            <h2>Dica do momento</h2>
            <DicaDaVez plantas={plantas} />
            <a className="btn cheio" href="#/registrar" style={{ display: 'block', textAlign: 'center', marginTop: 16 }}>Registrar o dia</a>
          </div>
        </div>
      )}
    </>
  )
}

// tips for the phase where most active plants are
function DicaDaVez({ plantas }) {
  const conta = {}
  for (const p of plantas) conta[p.fase] = (conta[p.fase] || 0) + 1
  const f = Object.entries(conta).sort((a, b) => b[1] - a[1])[0][0]
  const nome = FASES.find((x) => x.id === f).nome
  return (
    <div className="cartao dicas">
      <h3>{nome}</h3>
      <ul>{dicas(f).map((d) => <li key={d}>{d}</li>)}</ul>
    </div>
  )
}
