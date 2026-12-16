const DB_NAME = "carometro-local";
const DB_VERSION = 1;
const STORE_NAME = "alunos";
const FOTO_PADRAO = "src/img/avatar.jpg";
const TAMANHO_MAXIMO_FOTO = 10 * 1024 * 1024;
const TAMANHO_MAXIMO_BACKUP = 100 * 1024 * 1024;

const elementos = {
  formAluno: document.getElementById("formAluno"),
  nome: document.getElementById("alunoInput"),
  foto: document.getElementById("fotoInput"),
  previa: document.getElementById("imagePreview"),
  ano: document.getElementById("anoSelect"),
  periodo: document.getElementById("periodoSelect"),
  turma: document.getElementById("turmaSelect"),
  lista: document.getElementById("listaAlunos"),
  contador: document.getElementById("contadorAlunosSalvos"),
  rotuloContagem: document.getElementById("rotuloContagem"),
  tituloTurma: document.getElementById("tituloTurma"),
  subtituloTurma: document.getElementById("subtituloTurma"),
  busca: document.getElementById("buscaAluno"),
  vazio: document.getElementById("estadoVazio"),
  tituloVazio: document.getElementById("emptyTitle"),
  textoVazio: document.getElementById("emptyCopy"),
  contagemBusca: document.getElementById("contagemBusca"),
  dialogo: document.getElementById("dialogEditar"),
  formEditar: document.getElementById("formEditar"),
  editarId: document.getElementById("editarId"),
  editarNome: document.getElementById("editarNome"),
  editarFoto: document.getElementById("editarFoto"),
  editarPrevia: document.getElementById("editarPreview"),
  toast: document.getElementById("toast"),
};

let banco;
let alunos = [];
let fotoNova = null;
let fotoEditada = null;
let removerFotoEditada = false;
let urlPreviaEdicao = null;
let urlsDasCartoes = [];
let temporizadorToast;

function abrirBanco() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("Este navegador não oferece armazenamento local para o carômetro."));
      return;
    }

    const pedido = indexedDB.open(DB_NAME, DB_VERSION);
    pedido.onupgradeneeded = () => {
      const conexao = pedido.result;
      if (!conexao.objectStoreNames.contains(STORE_NAME)) {
        conexao.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error || new Error("Não foi possível abrir o armazenamento local."));
    pedido.onblocked = () => reject(new Error("Feche outras abas do Carômetro e tente novamente."));
  });
}

function executarTransacao(modo, operacao) {
  return new Promise((resolve, reject) => {
    const transacao = banco.transaction(STORE_NAME, modo);
    const armazenamento = transacao.objectStore(STORE_NAME);
    let resultado;

    try {
      resultado = operacao(armazenamento);
    } catch (erro) {
      reject(erro);
      return;
    }

    transacao.oncomplete = () => resolve(resultado?.result);
    transacao.onerror = () => reject(transacao.error || resultado?.error || new Error("Falha ao salvar os dados."));
    transacao.onabort = () => reject(transacao.error || new Error("A operação foi cancelada."));
  });
}

async function listarAlunos() {
  return new Promise((resolve, reject) => {
    const transacao = banco.transaction(STORE_NAME, "readonly");
    const pedido = transacao.objectStore(STORE_NAME).getAll();
    pedido.onsuccess = () => resolve(pedido.result || []);
    pedido.onerror = () => reject(pedido.error || new Error("Não foi possível ler os alunos."));
  });
}

function chaveDaTurma(aluno) {
  return `${aluno.ano}|${aluno.periodo}|${aluno.turma}`;
}

function chaveSelecionada() {
  return `${elementos.ano.value}|${elementos.periodo.value}|${elementos.turma.value}`;
}

function mostrarAviso(mensagem) {
  elementos.toast.textContent = mensagem;
  elementos.toast.classList.add("is-visible");
  window.clearTimeout(temporizadorToast);
  temporizadorToast = window.setTimeout(() => elementos.toast.classList.remove("is-visible"), 3200);
}

function criarId() {
  return window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function limparPreviaCartoes() {
  urlsDasCartoes.forEach((url) => URL.revokeObjectURL(url));
  urlsDasCartoes = [];
}

function criarPreviaFoto(blob, destino, guardarUrl = false) {
  if (!blob) {
    destino.src = FOTO_PADRAO;
    return;
  }
  const url = URL.createObjectURL(blob);
  destino.src = url;
  if (guardarUrl) urlsDasCartoes.push(url);
  return url;
}

function dadosDaTurma() {
  const ano = elementos.ano.value;
  const periodo = elementos.periodo.value;
  const turma = elementos.turma.value;
  const nomesPeriodos = { Matutino: "matutino", Vespertino: "vespertino", Integral: "integral", Noturno: "noturno" };
  elementos.tituloTurma.textContent = `${ano}º ano · Turma ${turma}`;
  elementos.subtituloTurma.textContent = `Período ${nomesPeriodos[periodo] || periodo.toLowerCase()}`;
  return { ano, periodo, turma, chave: `${ano}|${periodo}|${turma}` };
}

function criarBotaoAcao(icone, nome, acao, id, perigo = false) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = `icon-button${perigo ? " danger" : ""}`;
  botao.dataset.acao = acao;
  botao.dataset.id = id;
  botao.setAttribute("aria-label", `${nome} ${id}`);
  botao.title = nome;
  botao.textContent = icone;
  return botao;
}

function criarCartao(aluno) {
  const cartao = document.createElement("article");
  cartao.className = "student-card";

  const molduraFoto = document.createElement("div");
  molduraFoto.className = "student-photo";
  const imagem = document.createElement("img");
  imagem.alt = `Foto de ${aluno.nome}`;
  imagem.loading = "lazy";
  criarPreviaFoto(aluno.foto, imagem, Boolean(aluno.foto));
  molduraFoto.appendChild(imagem);

  const informacao = document.createElement("div");
  informacao.className = "student-info";
  const nome = document.createElement("h3");
  nome.textContent = aluno.nome;
  const meta = document.createElement("p");
  meta.className = "student-meta";
  meta.textContent = `Turma ${aluno.turma} · ${aluno.ano}º ano`;
  informacao.append(nome, meta);

  const acoes = document.createElement("div");
  acoes.className = "student-actions";
  acoes.append(
    criarBotaoAcao("✎", "Editar", "editar", aluno.id),
    criarBotaoAcao("×", "Excluir", "excluir", aluno.id, true),
  );
  cartao.append(molduraFoto, informacao, acoes);
  return cartao;
}

function renderizar() {
  if (!banco) return;
  limparPreviaCartoes();
  elementos.lista.replaceChildren();

  const turmaAtual = dadosDaTurma();
  const alunosDaTurma = alunos
    .filter((aluno) => chaveDaTurma(aluno) === turmaAtual.chave)
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  const termo = elementos.busca.value.trim().toLocaleLowerCase("pt-BR");
  const visiveis = termo
    ? alunosDaTurma.filter((aluno) => aluno.nome.toLocaleLowerCase("pt-BR").includes(termo))
    : alunosDaTurma;

  elementos.contador.textContent = String(alunosDaTurma.length);
  elementos.rotuloContagem.textContent = alunosDaTurma.length === 1 ? "aluno" : "alunos";
  elementos.vazio.hidden = visiveis.length > 0;
  elementos.contagemBusca.hidden = !termo || visiveis.length === 0;
  elementos.contagemBusca.textContent = `Mostrando ${visiveis.length} de ${alunosDaTurma.length} alunos.`;

  if (alunosDaTurma.length === 0) {
    elementos.tituloVazio.textContent = "Sua turma começa aqui";
    elementos.textoVazio.textContent = "Adicione o primeiro aluno para montar o carômetro.";
  } else if (visiveis.length === 0) {
    elementos.tituloVazio.textContent = "Nenhum nome encontrado";
    elementos.textoVazio.textContent = "Tente outro termo de busca.";
  }

  const fragmento = document.createDocumentFragment();
  visiveis.forEach((aluno) => fragmento.appendChild(criarCartao(aluno)));
  elementos.lista.appendChild(fragmento);
}

function carregarImagemComoBitmap(arquivo) {
  if ("createImageBitmap" in window) return createImageBitmap(arquivo);

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const imagem = new Image();
    imagem.onload = () => {
      URL.revokeObjectURL(url);
      resolve(imagem);
    };
    imagem.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível abrir essa imagem."));
    };
    imagem.src = url;
  });
}

async function prepararFoto(arquivo) {
  if (!arquivo) return null;
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem.");
  if (arquivo.size > TAMANHO_MAXIMO_FOTO) throw new Error("A imagem deve ter até 10 MB.");

  const bitmap = await carregarImagemComoBitmap(arquivo);
  const escala = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  const contexto = canvas.getContext("2d", { alpha: false });
  if (!contexto) throw new Error("O navegador não conseguiu preparar a imagem.");
  contexto.fillStyle = "#f0f0e8";
  contexto.fillRect(0, 0, canvas.width, canvas.height);
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();

  const foto = await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Não foi possível preparar a imagem.")), "image/jpeg", 0.82);
  });
  return foto;
}

async function aoSelecionarFoto(evento, destino, aoPreparar) {
  const arquivo = evento.target.files?.[0];
  if (!arquivo) return;
  try {
    const blob = await prepararFoto(arquivo);
    aoPreparar(blob);
    criarPreviaFoto(blob, destino);
    mostrarAviso("Foto preparada e otimizada.");
  } catch (erro) {
    mostrarAviso(erro.message || "Não foi possível abrir a imagem.");
    evento.target.value = "";
  }
}

async function adicionarAluno(evento) {
  evento.preventDefault();
  const nome = elementos.nome.value.trim().replace(/\s+/g, " ");
  if (!nome) {
    mostrarAviso("Digite o nome do aluno para continuar.");
    elementos.nome.focus();
    return;
  }

  const turma = dadosDaTurma();
  const nomeNormalizado = nome.toLocaleLowerCase("pt-BR");
  const repetido = alunos.some((aluno) => chaveDaTurma(aluno) === turma.chave && aluno.nome.toLocaleLowerCase("pt-BR") === nomeNormalizado);
  if (repetido && !window.confirm("Já existe um aluno com esse nome nesta turma. Deseja adicionar mesmo assim?")) return;

  const aluno = {
    id: criarId(),
    nome,
    ano: turma.ano,
    periodo: turma.periodo,
    turma: turma.turma,
    foto: fotoNova,
    criadoEm: new Date().toISOString(),
  };

  try {
    await executarTransacao("readwrite", (armazenamento) => armazenamento.add(aluno));
    alunos.push(aluno);
    elementos.formAluno.reset();
    fotoNova = null;
    elementos.previa.src = FOTO_PADRAO;
    document.getElementById("btnLimparFoto").hidden = true;
    renderizar();
    mostrarAviso(`${nome} foi adicionado à turma.`);
    elementos.nome.focus();
  } catch (erro) {
    mostrarAviso(erro.name === "QuotaExceededError" ? "O armazenamento deste navegador está cheio. Baixe um backup e remova alguns dados." : "Não foi possível salvar o aluno.");
  }
}

function definirPreviaEdicao(blob) {
  if (urlPreviaEdicao) URL.revokeObjectURL(urlPreviaEdicao);
  urlPreviaEdicao = null;
  if (!blob) {
    elementos.editarPrevia.src = FOTO_PADRAO;
    return;
  }
  urlPreviaEdicao = URL.createObjectURL(blob);
  elementos.editarPrevia.src = urlPreviaEdicao;
}

function abrirEdicao(id) {
  const aluno = alunos.find((item) => item.id === id);
  if (!aluno) return;
  fotoEditada = null;
  removerFotoEditada = false;
  elementos.editarId.value = aluno.id;
  elementos.editarNome.value = aluno.nome;
  elementos.editarFoto.value = "";
  definirPreviaEdicao(aluno.foto);
  elementos.dialogo.showModal();
  elementos.editarNome.focus();
}

async function salvarEdicao(evento) {
  evento.preventDefault();
  const aluno = alunos.find((item) => item.id === elementos.editarId.value);
  const nome = elementos.editarNome.value.trim().replace(/\s+/g, " ");
  if (!aluno) return;
  if (!nome) {
    mostrarAviso("O nome não pode ficar vazio.");
    elementos.editarNome.focus();
    return;
  }

  const atualizado = {
    ...aluno,
    nome,
    foto: fotoEditada || (removerFotoEditada ? null : aluno.foto),
    atualizadoEm: new Date().toISOString(),
  };

  try {
    await executarTransacao("readwrite", (armazenamento) => armazenamento.put(atualizado));
    alunos = alunos.map((item) => item.id === atualizado.id ? atualizado : item);
    elementos.dialogo.close();
    renderizar();
    mostrarAviso("Cadastro atualizado.");
  } catch {
    mostrarAviso("Não foi possível atualizar o cadastro.");
  }
}

async function excluirAluno(id) {
  const aluno = alunos.find((item) => item.id === id);
  if (!aluno || !window.confirm(`Excluir ${aluno.nome} deste carômetro?`)) return;
  try {
    await executarTransacao("readwrite", (armazenamento) => armazenamento.delete(id));
    alunos = alunos.filter((item) => item.id !== id);
    renderizar();
    mostrarAviso("Aluno removido do carômetro.");
  } catch {
    mostrarAviso("Não foi possível excluir o aluno.");
  }
}

function blobParaDataUrl(blob) {
  if (!blob) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error("Não foi possível ler uma foto para o backup."));
    leitor.readAsDataURL(blob);
  });
}

function dataUrlParaBlob(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return null;
  const partes = dataUrl.match(/^data:(image\/[\w.+-]+);base64,(.+)$/);
  if (!partes) return null;
  const bytes = atob(partes[2]);
  const dados = new Uint8Array(bytes.length);
  for (let indice = 0; indice < bytes.length; indice++) dados[indice] = bytes.charCodeAt(indice);
  return new Blob([dados], { type: partes[1] });
}

async function exportarBackup() {
  try {
    const registros = await Promise.all(alunos.map(async (aluno) => ({
      id: aluno.id,
      nome: aluno.nome,
      ano: aluno.ano,
      periodo: aluno.periodo,
      turma: aluno.turma,
      criadoEm: aluno.criadoEm,
      atualizadoEm: aluno.atualizadoEm || null,
      foto: await blobParaDataUrl(aluno.foto),
    })));
    const arquivo = new Blob([JSON.stringify({ versao: 1, exportadoEm: new Date().toISOString(), alunos: registros }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement("a");
    link.href = url;
    link.download = `carometro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    mostrarAviso(`${registros.length} ${registros.length === 1 ? "cadastro exportado" : "cadastros exportados"}.`);
  } catch {
    mostrarAviso("Não foi possível criar o backup.");
  }
}

async function importarBackup(evento) {
  const arquivo = evento.target.files?.[0];
  if (!arquivo) return;
  evento.target.value = "";
  if (arquivo.size > TAMANHO_MAXIMO_BACKUP) {
    mostrarAviso("O arquivo de backup é maior que 100 MB.");
    return;
  }

  try {
    const dados = JSON.parse(await arquivo.text());
    if (dados.versao !== 1 || !Array.isArray(dados.alunos)) throw new Error("Esse arquivo não parece ser um backup do Carômetro.");
    const validos = dados.alunos.filter((aluno) => aluno && typeof aluno.nome === "string" && aluno.nome.trim() && /^[1-5]$/.test(String(aluno.ano)) && ["Matutino", "Vespertino", "Integral", "Noturno"].includes(aluno.periodo) && /^[A-H]$/.test(aluno.turma));
    if (!validos.length) throw new Error("O backup não contém cadastros válidos.");
    if (!window.confirm(`O backup contém ${validos.length} ${validos.length === 1 ? "aluno" : "alunos"}. Os cadastros serão mesclados aos que já existem.`)) return;

    const importados = validos.map((aluno) => ({
      id: typeof aluno.id === "string" && aluno.id ? aluno.id : criarId(),
      nome: aluno.nome.trim().replace(/\s+/g, " ").slice(0, 80),
      ano: String(aluno.ano),
      periodo: aluno.periodo,
      turma: aluno.turma,
      foto: dataUrlParaBlob(aluno.foto),
      criadoEm: aluno.criadoEm || new Date().toISOString(),
      ...(aluno.atualizadoEm ? { atualizadoEm: aluno.atualizadoEm } : {}),
    }));

    await new Promise((resolve, reject) => {
      const transacao = banco.transaction(STORE_NAME, "readwrite");
      const armazenamento = transacao.objectStore(STORE_NAME);
      importados.forEach((aluno) => armazenamento.put(aluno));
      transacao.oncomplete = resolve;
      transacao.onerror = () => reject(transacao.error);
      transacao.onabort = () => reject(transacao.error || new Error("A importação foi cancelada."));
    });
    alunos = await listarAlunos();
    renderizar();
    mostrarAviso(`${importados.length} ${importados.length === 1 ? "cadastro importado" : "cadastros importados"}.`);
  } catch (erro) {
    mostrarAviso(erro.message || "Não foi possível importar o backup.");
  }
}

function iniciarImpressao() {
  if (!alunos.some((aluno) => chaveDaTurma(aluno) === chaveSelecionada())) {
    mostrarAviso("Adicione alunos à turma antes de imprimir.");
    return;
  }
  elementos.busca.value = "";
  renderizar();
  window.print();
}

elementos.formAluno.addEventListener("submit", adicionarAluno);
elementos.foto.addEventListener("change", (evento) => aoSelecionarFoto(evento, elementos.previa, (blob) => { fotoNova = blob; }));
elementos.editarFoto.addEventListener("change", (evento) => aoSelecionarFoto(evento, elementos.editarPrevia, (blob) => { fotoEditada = blob; removerFotoEditada = false; }));
elementos.formEditar.addEventListener("submit", salvarEdicao);
elementos.busca.addEventListener("input", renderizar);
[elementos.ano, elementos.periodo, elementos.turma].forEach((select) => select.addEventListener("change", renderizar));

elementos.lista.addEventListener("click", (evento) => {
  const botao = evento.target.closest("button[data-acao]");
  if (!botao) return;
  if (botao.dataset.acao === "editar") abrirEdicao(botao.dataset.id);
  if (botao.dataset.acao === "excluir") excluirAluno(botao.dataset.id);
});

document.getElementById("btnExportar").addEventListener("click", exportarBackup);
document.getElementById("btnImportar").addEventListener("click", () => document.getElementById("arquivoBackup").click());
document.getElementById("arquivoBackup").addEventListener("change", importarBackup);
document.getElementById("btnImprimir").addEventListener("click", iniciarImpressao);
document.getElementById("btnFecharDialogo").addEventListener("click", () => elementos.dialogo.close());
document.getElementById("btnCancelarEdicao").addEventListener("click", () => elementos.dialogo.close());
document.getElementById("btnRemoverFotoEditada").addEventListener("click", () => {
  fotoEditada = null;
  removerFotoEditada = true;
  elementos.editarFoto.value = "";
  definirPreviaEdicao(null);
});
document.getElementById("btnLimparFoto").addEventListener("click", () => {
  fotoNova = null;
  elementos.foto.value = "";
  elementos.previa.src = FOTO_PADRAO;
});

document.addEventListener("keydown", (evento) => {
  if (evento.key === "/" && !evento.ctrlKey && !evento.metaKey && !evento.altKey && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && !elementos.dialogo.open) {
    evento.preventDefault();
    elementos.busca.focus();
  }
  if (evento.key === "Escape" && elementos.dialogo.open) elementos.dialogo.close();
});

elementos.foto.addEventListener("change", () => { document.getElementById("btnLimparFoto").hidden = !elementos.foto.files?.length; });

window.addEventListener("beforeunload", limparPreviaCartoes);

(async function iniciar() {
  try {
    banco = await abrirBanco();
    alunos = await listarAlunos();
    renderizar();
  } catch (erro) {
    mostrarAviso(erro.message || "Não foi possível carregar o Carômetro.");
  }
})();
