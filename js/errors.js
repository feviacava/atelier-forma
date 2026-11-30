// Registro de falhas técnicas, sem dados pessoais: guarda só o tipo do erro, o arquivo/linha e a versão.
// Fica no próprio aparelho (últimos 30) e pode ser copiado no Perfil → Diagnóstico para enviar ao suporte.
import { APP_VERSION } from './config.js';

const KEY = 'af:errlog';
const MAX = 30;
// Remove o que poderia identificar alguém: e-mails, números longos, nomes entre aspas e URLs com parâmetros
const scrub = (s) => String(s || '').slice(0, 300)
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
  .replace(/\b\d{4,}\b/g, '[n]')
  .replace(/(["'«“]).{1,80}?\1/g, '"[texto]"')
  .replace(/\?[^\s)]*/g, '?[...]');

export function logError(area, err, where = '') {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    list.push({ t: new Date().toISOString(), v: APP_VERSION, area, msg: scrub(err?.message || err), at: scrub(where) });
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch { /* sem armazenamento: ignora */ }
}
export const readErrors = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const clearErrors = () => { try { localStorage.removeItem(KEY); } catch { /* */ } };
export function diagnosticText() {
  const ua = navigator.userAgent.replace(/\d+\.\d+\.\d+(\.\d+)?/g, (m) => m.split('.').slice(0, 2).join('.'));
  const online = navigator.onLine ? 'online' : 'offline';
  const sw = 'serviceWorker' in navigator ? 'sw' : 'sem-sw';
  const lines = readErrors().map((e) => `${e.t.slice(0, 16)} v${e.v} [${e.area}] ${e.msg}${e.at ? ' @ ' + e.at : ''}`);
  return `Atelier Forma ${APP_VERSION} · ${online} · ${sw}\n${ua}\n${lines.length ? lines.join('\n') : 'Nenhum erro registrado.'}`;
}

let lastToast = 0;
export function installErrorHandlers(toast) {
  const friendly = () => { const now = Date.now(); if (now - lastToast > 15000) { lastToast = now; toast && toast('Algo não saiu como esperado. Seus dados continuam salvos; se repetir, veja Perfil → Diagnóstico.'); } };
  window.addEventListener('error', (e) => {
    if (e.target && e.target !== window && (e.target.tagName === 'IMG' || e.target.tagName === 'SCRIPT' || e.target.tagName === 'LINK')) { logError('carregamento', `${e.target.tagName} não carregou`, (e.target.src || e.target.href || '').split('/').slice(-2).join('/')); return; }
    logError('erro', e.error || e.message, `${(e.filename || '').split('/').slice(-2).join('/')}:${e.lineno || ''}`);
    friendly();
  }, true);
  window.addEventListener('unhandledrejection', (e) => { logError('promessa', e.reason); friendly(); });
}
