import { useEffect, useState } from 'react'
import { sb } from './supabase'
import Login from './telas/Login'
import Inicio from './telas/Inicio'
import Plantas from './telas/Plantas'
import Planta from './telas/Planta'
import Registrar from './telas/Registrar'
import Mais from './telas/Mais'

const I = {
  inicio: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  plantas: <path d="M12 21V11m0 0C12 6 8 3 4 3c0 5 3 8 8 8zm0 0c0-5 4-8 8-8 0 5-3 8-8 8z" />,
  mais: <path d="M12 5v14M5 12h14" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
}
const Icone = ({ n }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[n]}</svg>

function useRota() {
  const ler = () => {
    const [caminho, qs = ''] = location.hash.slice(1).split('?')
    return { partes: caminho.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs)) }
  }
  const [rota, setRota] = useState(ler)
  useEffect(() => {
    const f = () => { setRota(ler()); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return rota
}

export default function App() {
  const [sessao, setSessao] = useState(undefined)
  const rota = useRota()

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (sessao === undefined) return null
  if (!sessao) return <Login />

  const [aba, id] = rota.partes
  let tela
  if (aba === 'plantas') tela = <Plantas fase={rota.q.fase} />
  else if (aba === 'planta') tela = <Planta id={id} />
  else if (aba === 'registrar') tela = <Registrar plantaId={rota.q.planta} />
  else if (aba === 'chat') tela = <div className="vazio"><h1>Chat IA</h1><p>O chat com o especialista (Gemini gratuito) chega na Fase 2.</p></div>
  else if (aba === 'mais') tela = <Mais secao={id} />
  else tela = <Inicio />

  const ativo = (a) => ((aba || 'inicio') === a || (a === 'plantas' && aba === 'planta') ? 'ativo' : '')
  return (
    <div className="app">
      <nav className="nav">
        <div className="marca"><img src="/icon.svg" width="28" height="28" alt="" />TodoVerde</div>
        <a href="#/" className={ativo('inicio')}><Icone n="inicio" />Início</a>
        <a href="#/plantas" className={ativo('plantas')}><Icone n="plantas" />Plantas</a>
        <a href="#/registrar" className="mais-btn" aria-label="Registrar"><Icone n="mais" /><span className="so-desk">Registrar</span></a>
        <a href="#/chat" className={ativo('chat')}><Icone n="chat" />Chat IA</a>
        <a href="#/mais" className={ativo('mais')}><Icone n="menu" />Mais</a>
      </nav>
      <main className="conteudo">{tela}</main>
    </div>
  )
}
