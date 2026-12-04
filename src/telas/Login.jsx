import { useState } from 'react'
import { sb } from '../supabase'

export default function Login() {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState(null)
  const [carregando, setCarregando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setCarregando(true); setMsg(null)
    const { data, error } = modo === 'entrar'
      ? await sb.auth.signInWithPassword({ email, password: senha })
      : await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin } })
    setCarregando(false)
    if (error) setMsg({ erro: true, t: error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message })
    else if (modo === 'criar' && !data.session) setMsg({ t: 'Conta criada. Abra o link de confirmação no seu e-mail e depois entre.' })
  }

  return (
    <div className="login">
      <img src="/icon.svg" width="64" height="64" alt="" />
      <h1 style={{ marginTop: 16 }}>TodoVerde</h1>
      <p className="sec">Diário do seu cultivo.</p>
      <form onSubmit={enviar}>
        <label htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="senha">Senha</label>
        <input id="senha" type="password" minLength={6} required autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
          value={senha} onChange={(e) => setSenha(e.target.value)} />
        {msg && <p className={msg.erro ? 'erro' : 'sec'} style={{ marginTop: 12 }} role="status">{msg.t}</p>}
        <button className="btn cheio" style={{ marginTop: 16 }} disabled={carregando}>
          {carregando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
      </form>
      <button className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg(null) }}>
        {modo === 'entrar' ? 'Primeira vez? Criar conta' : 'Já tenho conta'}
      </button>
    </div>
  )
}
