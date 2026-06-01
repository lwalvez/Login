const SUPABASE_URL = "https://ochzpeimkvyaowjgxsbu.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9jaHpwZWlta3Z5YW93amd4c2J1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwNzYzMzUsImV4cCI6MjA5NTY1MjMzNX0.TvSvWLQlVsux631epvEOOE06Rajoivh2-IY5BVU6jVc";

const cortexSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

function createLoginScreen() {
  let login = document.getElementById("cortex-login-screen");
  if (!login) {
    login = document.createElement("div");
    login.id = "cortex-login-screen";
    login.innerHTML = `
      <div class="cortex-login-card">
        <div class="cortex-login-logo">C</div>
        <div class="cx-tagline">Premium Dashboard</div>
        <h1>CORTEX</h1>
        <p>Acesse seu painel inteligente. Produtividade, foco e clareza em um só lugar.</p>

        <div id="cortex-login-error" class="cx-error" role="alert"></div>

        <form id="cortex-email-form" class="cx-form" autocomplete="on" novalidate>
          <label class="cx-field">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
            <input id="cortex-email" name="email" type="email" placeholder="seu@email.com" autocomplete="email" required>
          </label>
          <label class="cx-field">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
            <input id="cortex-password" name="password" type="password" placeholder="Senha" autocomplete="current-password" required minlength="6">
            <button id="cortex-toggle-pw" type="button" class="cx-toggle-pw" aria-label="Mostrar senha">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </label>
          <div class="cx-row">
            <label class="cx-check"><input type="checkbox" id="cortex-remember" checked> Lembrar de mim</label>
            <a href="#" class="cx-link" id="cortex-forgot">Esqueceu?</a>
          </div>
          <button id="cortex-email-login" type="submit">
            <span class="cx-spin" aria-hidden="true"></span>
            <span class="cx-label">Entrar</span>
          </button>
        </form>

        <div class="cx-divider">ou</div>

        <button id="cortex-google-login" type="button">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C37.9 36.6 44 31 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          <span>Entrar com Google</span>
        </button>
        <div class="cx-foot"><span class="cx-dot"></span> Conexão segura · SSO</div>
      </div>
    `;
    document.body.appendChild(login);
  }

  const errBox = document.getElementById("cortex-login-error");
  const showError = (msg) => {
    errBox.textContent = msg;
    errBox.classList.add("is-on");
  };
  const clearError = () => {
    errBox.classList.remove("is-on");
    errBox.textContent = "";
  };

  const pwInput = document.getElementById("cortex-password");
  const pwToggle = document.getElementById("cortex-toggle-pw");
  if (pwToggle) {
    pwToggle.onclick = () => {
      const isPw = pwInput.type === "password";
      pwInput.type = isPw ? "text" : "password";
      pwToggle.setAttribute("aria-label", isPw ? "Ocultar senha" : "Mostrar senha");
    };
  }

  const form = document.getElementById("cortex-email-form");
  const submitBtn = document.getElementById("cortex-email-login");
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      clearError();
      const email = document.getElementById("cortex-email").value.trim();
      const password = pwInput.value;
      if (!email || !password) { showError("Preencha email e senha."); return; }
      if (password.length < 6) { showError("Senha precisa ter pelo menos 6 caracteres."); return; }

      submitBtn.classList.add("is-loading");
      submitBtn.disabled = true;
      try {
        const { error } = await cortexSupabase.auth.signInWithPassword({ email, password });
        if (error) {
          const msg = /invalid/i.test(error.message)
            ? "Email ou senha incorretos."
            : error.message || "Falha ao entrar.";
          showError(msg);
        }
      } catch (err) {
        showError(err.message || "Erro de conexão.");
      } finally {
        submitBtn.classList.remove("is-loading");
        submitBtn.disabled = false;
      }
    };
  }

  const forgot = document.getElementById("cortex-forgot");
  if (forgot) {
    forgot.onclick = async (e) => {
      e.preventDefault();
      clearError();
      const email = document.getElementById("cortex-email").value.trim();
      if (!email) { showError("Digite seu email para recuperar a senha."); return; }
      const { error } = await cortexSupabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });
      if (error) showError(error.message);
      else showError("Link de recuperação enviado para " + email);
    };
  }

  document.getElementById("cortex-google-login").onclick = async () => {
    clearError();
    await cortexSupabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
  };
}

function addAuthStyles() { /* styles handled in index.html */ return;
  const style = document.createElement("style");
  style.innerHTML = `
    #cortex-login-screen {
      position: fixed;
      inset: 0;
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at top, #3b0764, #050014 70%);
      color: white;
      font-family: Arial, sans-serif;
    }

    .cortex-login-card {
      width: 360px;
      padding: 38px;
      border-radius: 24px;
      text-align: center;
      background: rgba(20, 0, 40, 0.9);
      border: 1px solid rgba(168, 85, 247, 0.45);
      box-shadow: 0 0 40px rgba(168, 85, 247, 0.35);
    }

    .cortex-login-logo {
      width: 70px;
      height: 70px;
      margin: 0 auto 16px;
      border-radius: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 38px;
      font-weight: 900;
      background: linear-gradient(135deg, #7c3aed, #ec4899);
    }

    .cortex-login-card h1 {
      margin: 0;
      letter-spacing: 2px;
    }

    .cortex-login-card p {
      color: #d8b4fe;
      font-size: 14px;
      margin: 12px 0 24px;
    }

    #cortex-google-login,
    #cortex-logout-btn {
      border: none;
      border-radius: 14px;
      padding: 14px 20px;
      background: linear-gradient(135deg, #9333ea, #ec4899);
      color: white;
      font-weight: 800;
      cursor: pointer;
    }

    #cortex-logout-btn {
      position: fixed;
      right: 22px;
      top: 22px;
      z-index: 99999;
      box-shadow: 0 0 20px rgba(168, 85, 247, 0.35);
    }
  `;
  document.head.appendChild(style);
}

function addLogoutButton(user) {
  if (document.getElementById("cortex-logout-btn")) return;

  const btn = document.createElement("button");
  btn.id = "cortex-logout-btn";
  btn.innerText = "Sair";
  btn.onclick = async () => {
    await cortexSupabase.auth.signOut();
    window.location.reload();
  };

  document.body.appendChild(btn);

  window.CORTEX_USER = user;
  window.CORTEX_SUPABASE = cortexSupabase;
}

async function initAuth() {
  addAuthStyles();

  const { data } = await cortexSupabase.auth.getSession();

  if (!data.session) {
    createLoginScreen();
    return;
  }

  addLogoutButton(data.session.user);
}

cortexSupabase.auth.onAuthStateChange((_event, session) => {
  if (session) {
    const screen = document.getElementById("cortex-login-screen");
    if (screen) screen.remove();
    addLogoutButton(session.user);
  }
});

initAuth();