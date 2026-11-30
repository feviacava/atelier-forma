// Tela de entrada: e-mail e senha, código por e-mail (sem senha), cadastro e recuperação
import { logError } from '../errors.js';
import { esc, logo, toast, icon } from '../ui.js';
import { signIn, signUp, resetPassword, updatePassword, sendEmailCode, verifyEmailCode } from '../store.js';

export function renderAuth(root, { onDone, recovery = false }) {
  let mode = recovery ? 'newpass' : 'login';
  let codeEmail = '', codeName = '';
  const TITLE = { login: 'Entrar', signup: 'Criar conta', forgot: 'Recuperar senha', newpass: 'Nova senha', code: 'Entrar com código', verify: 'Digite o código' };

  const draw = (msg = '') => {
    const tabs = mode === 'login' || mode === 'signup';
    root.innerHTML = `<div class="auth">
      <div class="auth-brand">${logo(56)}<h1>ATELIER FORMA</h1><p>Seu treino, sua evolução.</p></div>
      <div class="card auth-card">
        ${tabs ? `<div class="seg"><button class="${mode === 'login' ? 'on' : ''}" data-mode="login">Entrar</button><button class="${mode === 'signup' ? 'on' : ''}" data-mode="signup">Criar conta</button></div>` : `<h2 class="h2 auth-title">${TITLE[mode]}</h2>`}
        <form id="auth-form" novalidate>
          ${mode === 'signup' || mode === 'code' ? `<label class="field"><span>Seu nome${mode === 'code' ? ' (só no primeiro acesso)' : ''}</span><input name="name" autocomplete="given-name" placeholder="Como quer ser chamada(o)" value="${esc(codeName)}"></label>` : ''}
          ${['login', 'signup', 'forgot', 'code'].includes(mode) ? `<label class="field"><span>E-mail</span><input name="email" type="email" autocomplete="email" inputmode="email" required placeholder="voce@email.com" value="${esc(codeEmail)}"></label>` : ''}
          ${['login', 'signup', 'newpass'].includes(mode) ? `<label class="field"><span>${mode === 'newpass' ? 'Nova senha' : 'Senha'}</span><input name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="6" placeholder="Mínimo 6 caracteres"></label>` : ''}
          ${mode === 'verify' ? `<p class="small">Enviamos um código para <b>${esc(codeEmail)}</b>. Confira também a caixa de spam.</p>
            <label class="field"><span>Código</span><input name="token" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" class="code-in"></label>` : ''}
          <p class="form-error" role="alert">${esc(msg)}</p>
          <button class="btn primary block" type="submit">${{ login: 'Entrar', signup: 'Criar conta', forgot: 'Enviar link de recuperação', newpass: 'Salvar nova senha', code: 'Enviar código', verify: 'Entrar' }[mode]}</button>
        </form>
        ${mode === 'login' ? `<div class="auth-or"><span>ou</span></div><button class="btn ghost block" data-mode="code">${icon('lock', 18)} Entrar com código no e-mail</button>
          <p class="small muted center">Sem senha: você recebe um código no e-mail. Serve também para o primeiro acesso.</p>
          <button class="link-btn center-block" data-mode="forgot">Esqueci minha senha</button>` : ''}
        ${mode === 'verify' ? '<button class="link-btn center-block" data-resend>Reenviar código</button>' : ''}
        ${['forgot', 'code', 'verify'].includes(mode) ? '<button class="link-btn center-block" data-mode="login">Voltar</button>' : ''}
      </div>
    </div>`;
    root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; draw(); }));
    root.querySelector('[data-resend]')?.addEventListener('click', async () => {
      try { await sendEmailCode(codeEmail, codeName); toast('Novo código enviado.'); } catch (err) { logError('login', err?.message); draw(err.message); }
    });
    root.querySelector('#auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const email = (f.get('email') || '').trim(), password = f.get('password') || '', name = (f.get('name') || '').trim();
      const token = String(f.get('token') || '').replace(/\D/g, '');
      const btn = e.target.querySelector('button[type=submit]');
      if (['login', 'signup', 'forgot', 'code'].includes(mode) && !/^\S+@\S+\.\S+$/.test(email)) return draw('Digite um e-mail válido.');
      if (['login', 'signup', 'newpass'].includes(mode) && password.length < 6) return draw('A senha precisa ter pelo menos 6 caracteres.');
      if (mode === 'signup' && !name) return draw('Digite o seu nome.');
      if (mode === 'verify' && token.length < 6) return draw('Digite o código que chegou no seu e-mail.');
      btn.disabled = true; btn.textContent = 'Aguarde…';
      try {
        if (mode === 'login') { await signIn(email, password); onDone(); }
        else if (mode === 'signup') {
          const r = await signUp(email, password, name);
          if (r.needsConfirm) { mode = 'login'; draw(); toast('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.'); }
          else onDone();
        } else if (mode === 'forgot') { await resetPassword(email); toast('Link enviado. Confira seu e-mail.'); mode = 'login'; draw(); }
        else if (mode === 'newpass') { await updatePassword(password); toast('Senha atualizada.'); onDone(); }
        else if (mode === 'code') { codeEmail = email; codeName = name; await sendEmailCode(email, name); mode = 'verify'; draw(); toast('Código enviado para o seu e-mail.'); }
        else if (mode === 'verify') { await verifyEmailCode(codeEmail, token); onDone(); }
      } catch (err) { draw(err.message); }
    });
  };
  draw();
}
