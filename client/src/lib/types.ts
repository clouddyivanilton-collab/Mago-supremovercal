export type AlternativaFilme = {
  pagina: string;
  titulo: string;
  ano: string | null;
  poster: string | null;
};

export type ElencoItem = {
  nome: string;
  personagem?: string | null;
  foto?: string | null;
};

export type AvaliacaoFilme = {
  nome: string;
  data?: string | null;
  nota?: string | number | null;
  texto?: string | null;
};

export type FilmeRelacionado = {
  titulo: string;
  ano: string | null;
  poster: string | null;
  pagina?: string;
};

export type FilmeResultado = {
  id: string;
  titulo: string;
  tituloOriginal: string | null;
  ano: string | null;
  duracao: string | null;
  nota: string | null;
  generos: string[];
  sinopse: string;
  poster: string | null;
  backdrop: string | null;
  cenas?: string[];
  trailer: string | null;
  pagina: string;
  fonte: string;
  temporadas?: number | null;
  episodios?: number | null;
  elenco?: string[];
  elencoDetalhado?: ElencoItem[];
  avaliacoes?: AvaliacaoFilme[];
  semelhantes?: FilmeRelacionado[];
};

export type RespostaFilme = {
  encontrado: boolean;
  filme: FilmeResultado | null;
  alternativas: AlternativaFilme[];
};

export type PlacaSalva = {
  id: number;
  usuarioId: number;
  texto: string;
  fonte: string;
  cor: string;
  tamanho: string;
  fundo: string;
  filme: string | null;
  sinopse: string | null;
  poster: string | null;
  criado: Date;
  usuario?: string;
  nome?: string | null;
};

export type UsuarioAdmin = {
  id: number;
  usuario: string;
  nome: string | null;
  tipo: "admin" | "cliente" | "revendedor";
  bloqueado: boolean;
  criado: Date;
  whatsapp: string | null;
};

export type UsuarioSessao = {
  id: number;
  usuario: string;
  nome: string | null;
  tipo: "admin" | "cliente" | "revendedor";
  bloqueado: boolean;
  criado: Date;
};

export type LogoPosicao = "superior-esquerda" | "superior-direita" | "inferior-esquerda" | "inferior-direita" | "centro";

export type MarcaUsuario = {
  logoData: string | null;
  logoAtiva: boolean;
  logoPosicao: LogoPosicao;
  logoTamanho: number;
};

export type JogoDoDia = {
  id: string;
  liga: string;
  nomeLiga: string;
  mandante: string;
  visitante: string;
  abreviacaoMandante: string;
  abreviacaoVisitante: string;
  escudoMandante: string | null;
  escudoVisitante: string | null;
  inicio: string;
  hora: string;
  estadio: string | null;
  canal: string | null;
};

export type ArteStreaming = {
  id: number;
  titulo: string;
  subtitulo: string;
  tema: string;
  ativo: boolean;
  criado: Date;
};

export function formatarData(valor: Date | string | null | undefined): string {
  if (!valor) return "—";
  const data = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(data.getTime())) return "—";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
