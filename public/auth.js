// Porta de entrada do site: o app.js só é carregado depois do login com Google.
const SDK = "https://www.gstatic.com/firebasejs/13.5.1";
const ESPERA_SESSAO_MS = 5_000;

// Dados públicos do projeto: identificam o Firebase no navegador, não são senha.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDqFf7DRhRWKucejVg0yMAOMPU8JWXMwDU",
  authDomain: "ag-pdr.firebaseapp.com",
  projectId: "ag-pdr"
};

const MENSAGENS_DE_ERRO = {
  "auth/popup-closed-by-user": "A janela de login foi fechada. Clique no botão para tentar de novo.",
  "auth/cancelled-popup-request": "",
  "auth/popup-blocked": "O navegador bloqueou a janela de login. Libere os pop-ups deste site e tente de novo.",
  "auth/network-request-failed": "Sem conexão com o servidor de login. Verifique a internet e tente de novo.",
  "auth/unauthorized-domain": "Este endereço não está autorizado no Firebase Authentication."
};

const $ = (id) => document.getElementById(id);
const btnEntrar = $("btn-entrar");
const btnSair = $("btn-sair");

let firebaseAuth; // módulo do SDK
let auth;
let usuarioAtual = null;

function mostrarAviso(texto = "") {
  $("login-aviso").textContent = texto;
  $("login-aviso").classList.toggle("hidden", !texto);
}

function mostrarLogin(aviso) {
  if (usuarioAtual) return;
  $("login-carregando").classList.add("hidden");
  $("login-entrar").classList.remove("hidden");
  if (aviso !== undefined) mostrarAviso(aviso);
}

const entrouComGoogle = (usuario) => usuario.providerData.some((p) => p.providerId === "google.com");

async function liberarApp(usuario) {
  if (usuarioAtual) return;
  usuarioAtual = usuario;
  try {
    await import("./app.js");
  } catch {
    usuarioAtual = null;
    mostrarLogin("Não foi possível abrir o app. Verifique a internet e recarregue a página.");
    return;
  }
  btnSair.title = usuario.email || "";
  $("screen-login").classList.add("hidden");
  document.querySelectorAll(".so-logado").forEach((el) => el.classList.remove("hidden"));
}

function aoMudarSessao(usuario) {
  if (usuarioAtual) {
    // Saiu ou trocou de conta, nesta ou em outra aba: recomeça pela tela de login.
    if (usuario?.uid !== usuarioAtual.uid) location.reload();
    return;
  }
  if (!usuario) return mostrarLogin();
  if (!entrouComGoogle(usuario)) {
    firebaseAuth.signOut(auth);
    return mostrarLogin("Entre com uma conta Google para usar o app.");
  }
  liberarApp(usuario);
}

btnEntrar.addEventListener("click", async () => {
  if (!auth) return mostrarAviso("O login ainda está carregando. Aguarde um instante e tente de novo.");
  mostrarAviso();
  btnEntrar.disabled = true;
  try {
    const provedor = new firebaseAuth.GoogleAuthProvider();
    provedor.setCustomParameters({ prompt: "select_account" });
    await firebaseAuth.signInWithPopup(auth, provedor); // aoMudarSessao libera o app
  } catch (e) {
    console.error("Falha no login:", e?.code || e);
    mostrarAviso(MENSAGENS_DE_ERRO[e?.code] ?? "Não foi possível entrar. Tente de novo.");
  } finally {
    btnEntrar.disabled = false;
  }
});

btnSair.addEventListener("click", async () => {
  btnSair.disabled = true;
  try {
    await firebaseAuth.signOut(auth); // aoMudarSessao recarrega a página
  } catch {
    btnSair.disabled = false;
    alert("Não foi possível sair. Tente de novo.");
  }
});

// Espera no máximo 5 segundos pela sessão salva antes de mostrar o botão.
const limite = setTimeout(() => mostrarLogin(), ESPERA_SESSAO_MS);

try {
  const [{ initializeApp }, modulo] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`)
  ]);
  firebaseAuth = modulo;
  auth = firebaseAuth.getAuth(initializeApp(FIREBASE_CONFIG));
  auth.languageCode = "pt-BR";
  firebaseAuth.onAuthStateChanged(auth, (usuario) => {
    clearTimeout(limite);
    aoMudarSessao(usuario);
  });
} catch (e) {
  console.error("Falha ao carregar o login:", e);
  clearTimeout(limite);
  mostrarLogin("Não foi possível carregar o login. Verifique a internet e recarregue a página.");
}
