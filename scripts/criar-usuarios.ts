/**
 * Creates (or repairs) the accounts requested for testing.
 * Run with: npx tsx scripts/criar-usuarios.ts
 * Idempotent: existing accounts get their password/type/status reset.
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { usuarios } from "../drizzle/schema";
import { hashSenha } from "../server/auth";
import { criarUsuario, getDb, getUsuarioPorNome } from "../server/db";

type Conta = {
  usuario: string;
  nome: string;
  senha: string;
  tipo: "admin" | "cliente" | "revendedor";
};

const contas: Conta[] = [
  { usuario: "mago", nome: "Mago Supremo", senha: "mago123", tipo: "admin" },
  { usuario: "samira", nome: "Samira", senha: "Samira1234", tipo: "revendedor" },
];

async function main() {
  for (const conta of contas) {
    const existente = await getUsuarioPorNome(conta.usuario);
    const senhaHash = await hashSenha(conta.senha);

    if (existente) {
      const db = await getDb();
      if (!db) throw new Error("Banco indisponível");
      await db
        .update(usuarios)
        .set({ senhaHash, tipo: conta.tipo, bloqueado: false, nome: existente.nome ?? conta.nome })
        .where(eq(usuarios.id, existente.id));
      console.log(`Atualizado: ${conta.usuario} (${conta.tipo})`);
    } else {
      await criarUsuario({ usuario: conta.usuario, nome: conta.nome, senhaHash, tipo: conta.tipo });
      console.log(`Criado: ${conta.usuario} (${conta.tipo})`);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch(erro => {
    console.error(erro);
    process.exit(1);
  });
