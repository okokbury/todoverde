// Chat do TodoVerde: monta o contexto da planta, chama o Gemini (plano gratuito) e salva a conversa.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'
import { ESPECIALISTA, MODOS } from './prompt.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
// tried in order: a model missing (404) or out of free quota (429) falls to the next
const MODELOS = {
  rapido: (Deno.env.get('MODELOS_RAPIDO') || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-lite-latest').split(','),
  completo: (Deno.env.get('MODELOS_COMPLETO') || 'gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash,gemini-flash-latest,gemini-3.5-flash-lite').split(','),
}
const FASES: Record<string, [string, string]> = {
  germinacao: ['Germinação', 'data_germinacao'], vegetacao: ['Vegetação', 'data_vegetacao'], floracao: ['Floração', 'data_floracao'],
  secagem: ['Secagem', 'data_colheita'], cura: ['Cura', 'data_cura'], finalizada: ['Finalizada', 'data_fim'],
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'content-type': 'application/json' } })
const hojeBR = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10)
const dias = (d?: string | null) => (d ? Math.round((Date.parse(hojeBR()) - Date.parse(d)) / 864e5) : null)

// deno-lint-ignore no-explicit-any
async function contextoPlanta(sb: any, plantaId: string) {
  const { data: p } = await sb.from('plantas')
    .select('*, geneticas(*), ciclos(nome, substrato, espacos(nome, tipo, luz_modelo, luz_w))').eq('id', plantaId).maybeSingle()
  if (!p) return ''
  const [nomeFase, campo] = FASES[p.fase]
  const g = p.geneticas, e = p.ciclos?.espacos
  const desde = new Date(Date.now() - 14 * 864e5).toISOString()
  const { data: regs } = await sb.from('registros').select('*').eq('planta_id', plantaId).gte('data', desde).order('data')
  const medidas = ['volume_l', 'ph_entrada', 'ec_entrada', 'ph_runoff', 'ec_runoff', 'altura_cm', 'temp_c', 'ur', 'peso_g']
  const linhas = [
    `PLANTA: ${p.apelido}`,
    `Genética: ${g ? `${g.nome}${g.banco ? ` (${g.banco})` : ''}, ${g.tipo === 'auto' ? 'automática' : 'fotoperíodo'}${g.flor_dias_min ? `, floração informada ${g.flor_dias_min}${g.flor_dias_max ? `–${g.flor_dias_max}` : ''} dias` : ''}${g.notas ? `; notas: ${g.notas}` : ''}` : 'não informada'}`,
    `Fase: ${nomeFase}, dia ${dias(p[campo]) ?? '?'} da fase; ${dias(p.data_germinacao)} dias desde a germinação`,
    `Origem: ${p.origem}; vaso: ${p.vaso_l ? `${p.vaso_l} L` : 'não informado'}`,
    p.ciclos && `Ciclo: ${p.ciclos.nome}; substrato: ${p.ciclos.substrato || 'não informado'}`,
    e && `Espaço: ${e.nome} (${e.tipo === 'externo' ? 'outdoor' : e.tipo})${e.luz_modelo ? `; luz: ${e.luz_modelo}${e.luz_w ? ` ${e.luz_w} W` : ''}` : ''}`,
    p.peso_umido_g && `Colheita: ${p.peso_umido_g} g úmido, ${p.peso_trim_g ?? '?'} g de trim${p.peso_seco_g ? `, ${p.peso_seco_g} g seco` : ''}`,
    p.notas && `Notas: ${p.notas}`,
    `REGISTROS DOS ÚLTIMOS 14 DIAS:`,
    // deno-lint-ignore no-explicit-any
    ...(regs?.length ? regs.map((r: any) => `- ${r.data.slice(0, 10)}: ${[r.acoes.join(', '), ...medidas.filter((k) => r[k] != null).map((k) => `${k}=${r[k]}`), r.nota].filter(Boolean).join('; ')}`) : ['- nenhum']),
  ]
  return linhas.filter(Boolean).join('\n')
}

// deno-lint-ignore no-explicit-any
async function gemini(modelos: string[], corpo: any) {
  const chave = Deno.env.get('GEMINI_API_KEY')
  if (!chave) throw new Error('Falta a chave do Gemini (segredo GEMINI_API_KEY no Supabase).')
  let ultimo = ''
  for (const m of modelos) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': chave }, body: JSON.stringify(corpo),
    })
    const j = await r.json().catch(() => ({}))
    if (r.ok) {
      // deno-lint-ignore no-explicit-any
      const texto = (j.candidates?.[0]?.content?.parts || []).map((x: any) => (x.thought ? '' : x.text || '')).join('').trim()
      if (texto) return { texto, modelo: m }
      throw new Error(`O modelo recusou ou não respondeu (${j.promptFeedback?.blockReason || j.candidates?.[0]?.finishReason || 'sem motivo'}).`)
    }
    ultimo = `${m}: ${r.status} ${j.error?.message || ''}`
    if (![404, 429, 500, 503].includes(r.status)) break
  }
  throw new Error(ultimo.includes(' 429 ') ? 'A cota gratuita de hoje acabou. Ela renova às 5h (horário de Brasília).' : `Erro do Gemini: ${ultimo}`)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  // deno-lint-ignore no-explicit-any
  let sb: any, nova: string | null = null
  try {
    sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return json({ erro: 'Faça login de novo.' }, 401)

    const { conversa_id, planta_id, texto, fotos = [], modo = 'rapido' } = await req.json()
    if (typeof texto !== 'string' || !texto.trim() || texto.length > 8000) return json({ erro: 'Mensagem vazia ou longa demais.' }, 400)
    if (!Array.isArray(fotos) || fotos.length > 4 || fotos.some((f) => typeof f !== 'string' || !f.startsWith(`${user.id}/`)))
      return json({ erro: 'Fotos inválidas (máximo 4).' }, 400)
    if (!(modo in MODOS)) return json({ erro: 'Modo inválido.' }, 400)

    let conversa = conversa_id
    let planta = planta_id || null
    if (conversa) {
      const { data: c } = await sb.from('conversas_ia').select('id, planta_id').eq('id', conversa).maybeSingle()
      if (!c) return json({ erro: 'Conversa não encontrada.' }, 404)
      planta = c.planta_id
    } else {
      const { data: c, error } = await sb.from('conversas_ia').insert({ planta_id: planta, titulo: texto.trim().slice(0, 60) }).select('id').single()
      if (error) throw error
      conversa = nova = c.id
    }

    const { data: hist } = await sb.from('mensagens_ia').select('papel, texto').eq('conversa_id', conversa).order('created_at', { ascending: false }).limit(20)
    const partes: unknown[] = [{ text: texto }]
    for (const f of fotos) {
      const { data: blob, error } = await sb.storage.from('fotos').download(f)
      if (error) throw error
      partes.push({ inline_data: { mime_type: blob.type || 'image/jpeg', data: encodeBase64(new Uint8Array(await blob.arrayBuffer())) } })
    }
    const ctx = planta ? await contextoPlanta(sb, planta) : ''
    const sistema = [ESPECIALISTA, MODOS[modo as keyof typeof MODOS], `Data de hoje: ${hojeBR()}.`,
      ctx ? `CONTEXTO ATUAL DA PLANTA (dados do app):\n${ctx}` : 'Conversa geral, sem planta selecionada.'].join('\n\n')

    const { texto: resposta, modelo } = await gemini(MODELOS[modo as keyof typeof MODOS], {
      systemInstruction: { parts: [{ text: sistema }] },
      contents: [...(hist || []).reverse().map((m) => ({ role: m.papel, parts: [{ text: m.texto }] })), { role: 'user', parts: partes }],
    })

    const { error: e2 } = await sb.from('mensagens_ia').insert([
      { conversa_id: conversa, papel: 'user', texto, fotos, modo },
      { conversa_id: conversa, papel: 'model', texto: resposta, modo, modelo },
    ])
    if (e2) throw e2
    return json({ conversa_id: conversa, texto: resposta, modelo })
  } catch (e) {
    if (nova) await sb.from('conversas_ia').delete().eq('id', nova) // don't keep an empty conversation
    return json({ erro: e instanceof Error ? e.message : String(e) }, 500)
  }
})
