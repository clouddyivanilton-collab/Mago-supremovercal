import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, resellerProcedure, router } from "./_core/trpc";
import {
  autenticar,
  criarSessaoParaUsuario,
  encerrarSessaoCookie,
  garantirAdminInicial,
  hashSenha,
  sairDaSessao,
  modoSemBanco,
  USUARIOS_FIXOS,
} from "./auth";
import {
  atualizarSenhaUsuario,
  contarPlacas,
  contarUsuarios,
  contarRevendedores,
  contarArtesStreaming,
  criarPlaca,
  criarUsuario,
  definirBloqueioUsuario,
  excluirPlaca,
  excluirUsuario,
  getPlaca,
  getMarcaUsuario,
  getUsuarioPorId,
  atualizarMarcaUsuario,
  listarArtesStreaming,
  listarPlacasDoUsuario,
  listarTodasPlacas,
  listarUsuarios,
} from "./db";
import { buscarFilme, filmePorPagina } from "./filmes";
import { buscarSerie, seriePorPagina } from "./series";
import { buscarJogosDoDia } from "./jogos";
import { gerarNarracao } from "./speech";
import { converterWebmParaMp4 } from "./video";

const estiloPlaca = {
  texto: z.string().trim().min(1, "Digite o texto da placa").max(300),
  fonte: z.string().max(40),
  cor: z.string().max(20),
  tamanho: z.string().max(20),
  fundo: z.string().max(20),
  filme: z.string().max(200).nullish(),
  sinopse: z.string().max(4000).nullish(),
  poster: z.string().max(800).nullish(),
};

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    /**
     * Test helper for the login screen: shows which accounts exist in the
     * database (never passwords or hashes). Remove when testing is done.
     */
    usuariosCadastrados: publicProcedure.query(async () => {
      if (modoSemBanco()) {
        return USUARIOS_FIXOS.map(u => ({
          usuario: u.usuario,
          tipo: u.tipo,
          bloqueado: false,
          criado: new Date(),
        }));
      }
      const lista = await listarUsuarios();
      return lista.slice(0, 100).map(u => ({
        usuario: u.usuario,
        tipo: u.tipo,
        bloqueado: u.bloqueado,
        criado: u.criado,
      }));
    }),
    login: publicProcedure
      .input(
        z.object({
          usuario: z.string().trim().min(1, "Informe o usuário").max(64),
          senha: z.string().min(1, "Informe a senha").max(200),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { erro, conta } = await autenticar(input.usuario, input.senha);
        if (erro || !conta) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: erro ?? "Usuário ou senha incorretos" });
        }
        const token = await criarSessaoParaUsuario(ctx.req, ctx.res, conta.id);
        return {
          id: conta.id,
          usuario: conta.usuario,
          nome: conta.nome,
          tipo: conta.tipo,
          bloqueado: conta.bloqueado,
          criado: conta.criado,
          token,
        };
      }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      await sairDaSessao(ctx.req).catch(() => undefined);
      encerrarSessaoCookie(ctx.req, ctx.res);
      return { success: true } as const;
    }),
    alterarMinhaSenha: protectedProcedure
      .input(z.object({ atual: z.string().min(1), nova: z.string().min(4, "Use ao menos 4 caracteres").max(200) }))
      .mutation(async ({ ctx, input }) => {
        const { conta } = await autenticar(ctx.user.usuario, input.atual);
        if (!conta) throw new TRPCError({ code: "BAD_REQUEST", message: "Senha atual incorreta" });
        await atualizarSenhaUsuario(ctx.user.id, await hashSenha(input.nova));
        return { success: true } as const;
      }),
    minhaMarca: protectedProcedure.query(({ ctx }) => getMarcaUsuario(ctx.user.id)),
    salvarMarca: protectedProcedure
      .input(z.object({
        logoData: z.string().max(4_000_000).nullable(),
        logoAtiva: z.boolean(),
        logoPosicao: z.enum(["superior-esquerda", "superior-direita", "inferior-esquerda", "inferior-direita", "centro"]),
        logoTamanho: z.number().int().min(8).max(36),
        whatsapp: z.string().max(32).nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        await atualizarMarcaUsuario(ctx.user.id, input);
        return input;
      }),
  }),

  placas: router({
    listar: protectedProcedure.query(({ ctx }) => listarPlacasDoUsuario(ctx.user.id)),
    salvar: protectedProcedure.input(z.object(estiloPlaca)).mutation(async ({ ctx, input }) => {
      const id = await criarPlaca(ctx.user.id, input);
      return { id };
    }),
    excluir: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const placa = await getPlaca(input.id);
      if (!placa) throw new TRPCError({ code: "NOT_FOUND", message: "Placa não encontrada" });
      if (placa.usuarioId !== ctx.user.id && ctx.user.tipo !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Sem permissão para excluir esta placa" });
      }
      await excluirPlaca(input.id);
      return { success: true } as const;
    }),
  }),

  filmes: router({
    buscar: protectedProcedure
      .input(z.object({ query: z.string().trim().min(1).max(120) }))
      .mutation(async ({ input }) => buscarFilme(input.query)),
    porPagina: protectedProcedure
      .input(z.object({ pagina: z.string().trim().min(1).max(200) }))
      .query(async ({ input }) => filmePorPagina(input.pagina)),
    gerarTrailerNarrado: protectedProcedure
      .input(z.object({ texto: z.string().trim().min(10).max(5000) }))
      .mutation(async ({ input }) => gerarNarracao(input.texto)),
    converterVideoMp4: protectedProcedure
      .input(z.object({ videoBase64: z.string().min(1).max(85_000_000) }))
      .mutation(async ({ input }) => ({ videoDataUrl: await converterWebmParaMp4(input.videoBase64) })),
  }),

  series: router({
    buscar: protectedProcedure
      .input(z.object({ query: z.string().trim().min(1).max(120) }))
      .mutation(async ({ input }) => buscarSerie(input.query)),
    porPagina: protectedProcedure
      .input(z.object({ pagina: z.string().trim().min(1).max(200) }))
      .query(async ({ input }) => seriePorPagina(input.pagina)),
  }),

  jogos: router({
    hoje: protectedProcedure.query(() => buscarJogosDoDia()),
  }),

  streamings: router({
    artes: protectedProcedure.query(() => listarArtesStreaming()),
  }),

  revendas: router({
    criar: resellerProcedure
      .input(
        z.object({
          usuario: z.string().trim().min(3, "Use ao menos 3 caracteres").max(32, "Máximo de 32 caracteres").regex(/^[A-Za-z0-9._-]+$/, "Use apenas letras, números, ponto, hífen ou _"),
          nome: z.string().trim().max(120).optional(),
          senha: z.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200),
          whatsapp: z.string().max(32).nullable().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const existentes = await listarUsuarios(input.usuario);
        if (existentes.some(usuario => usuario.usuario.toLowerCase() === input.usuario.toLowerCase())) {
          throw new TRPCError({ code: "CONFLICT", message: "Este usuário já existe" });
        }
        const id = await criarUsuario({
          usuario: input.usuario,
          nome: input.nome || null,
          senhaHash: await hashSenha(input.senha),
          tipo: "revendedor",
          whatsapp: input.whatsapp ?? null,
        });
        return { id, usuario: input.usuario };
      }),
  }),

  admin: router({
    estatisticas: adminProcedure.query(async () => {
      const [usuarios, placas, revendedores, artes] = await Promise.all([contarUsuarios(), contarPlacas(), contarRevendedores(), contarArtesStreaming()]);
      return { usuarios, placas, revendedores, artes };
    }),
    usuarios: adminProcedure
      .input(z.object({ busca: z.string().max(80).optional() }))
      .query(async ({ input }) => listarUsuarios(input.busca)),
    criarUsuario: adminProcedure
      .input(
        z.object({
          usuario: z
            .string()
            .trim()
            .min(3, "Use ao menos 3 caracteres")
            .max(32, "Máximo de 32 caracteres")
            .regex(/^[A-Za-z0-9._-]+$/, "Use apenas letras, números, ponto, hífen ou _"),
          nome: z.string().trim().max(120).optional(),
          senha: z.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200),
          tipo: z.enum(["admin", "cliente", "revendedor"]),
          whatsapp: z.string().max(32).nullable().optional(),
        })
      )
      .mutation(async ({ input }) => {
        await garantirAdminInicial();
        const existentes = await listarUsuarios(input.usuario);
        if (existentes.some(u => u.usuario.toLowerCase() === input.usuario.toLowerCase())) {
          throw new TRPCError({ code: "CONFLICT", message: "Este usuário já existe" });
        }
        const id = await criarUsuario({
          usuario: input.usuario,
          nome: input.nome || null,
          senhaHash: await hashSenha(input.senha),
          tipo: input.tipo,
          whatsapp: input.whatsapp ?? null,
        });
        return { id };
      }),
    bloquear: adminProcedure
      .input(z.object({ id: z.number().int().positive(), bloqueado: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        if (input.id === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode bloquear a própria conta" });
        }
        const alvo = await getUsuarioPorId(input.id);
        if (!alvo) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
        await definirBloqueioUsuario(input.id, input.bloqueado);
        return { success: true } as const;
      }),
    editarSenha: adminProcedure
      .input(z.object({ id: z.number().int().positive(), senha: z.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200) }))
      .mutation(async ({ input }) => {
        const alvo = await getUsuarioPorId(input.id);
        if (!alvo) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
        await atualizarSenhaUsuario(input.id, await hashSenha(input.senha));
        return { success: true } as const;
      }),
    excluirUsuario: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        if (input.id === ctx.user.id) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode excluir a própria conta" });
        }
        const alvo = await getUsuarioPorId(input.id);
        if (!alvo) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
        await excluirUsuario(input.id);
        return { success: true } as const;
      }),
    placas: adminProcedure
      .input(z.object({ busca: z.string().max(80).optional() }))
      .query(async ({ input }) => listarTodasPlacas(input.busca)),
  }),
});

export type AppRouter = typeof appRouter;
