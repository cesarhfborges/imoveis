package br.com.chfb.imoveis.coreapi.service;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

import br.com.chfb.imoveis.coreapi.dto.TipoConta;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/**
 * Regras de permissão da gestão de pessoas (/admin/usuarios). A permissão exigida depende do tipo da conta alvo
 * (cliente, anunciante ou administrador), por isso é conferida aqui e não só na rota.
 * <p>
 * Travas contra alguém ganhar mais acesso do que tem:
 * <ul>
 *     <li>ninguém altera as próprias permissões (nem quem tem ADMINISTRADOR);</li>
 *     <li>só se concede ou retira uma permissão que o próprio ator tem (ADMINISTRADOR, só quem é ADMINISTRADOR);</li>
 *     <li>só se edita, troca a senha, desativa ou exclui um administrador cujas permissões o ator também tem todas
 *     (senão bastaria trocar a senha de quem tem mais acesso e entrar como ele).</li>
 * </ul>
 * O "último ADMINISTRADOR ativo" é conferido no {@link UsuarioService}, que consulta o banco.
 *
 * @see Permissao
 */
public final class AcessoUsuarios {

    public enum Acao { LIST, CREATE, UPDATE, PASS, DISABLE, DELETE }

    private static final Map<TipoConta, String> PREFIXO = Map.of(
            TipoConta.CLIENTE, "CLIENTES", TipoConta.ANUNCIANTE, "ANUNCIANTES", TipoConta.ADMIN, "ADMINS");

    private static final Map<TipoConta, String> NOME = Map.of(
            TipoConta.CLIENTE, "clientes", TipoConta.ANUNCIANTE, "corretores e imobiliárias", TipoConta.ADMIN, "administradores");

    private static final Map<Acao, String> VERBO = Map.of(
            Acao.LIST, "ver", Acao.CREATE, "cadastrar", Acao.UPDATE, "editar", Acao.PASS, "trocar a senha de",
            Acao.DISABLE, "desativar ou reativar", Acao.DELETE, "excluir definitivamente");

    private AcessoUsuarios() {
    }

    /** Tipo da conta pelos papéis: administrador, anunciante (corretor/imobiliária) ou cliente. */
    public static TipoConta tipoDe(Collection<Perfil> papeis) {
        if (papeis.contains(Perfil.ADMIN)) {
            return TipoConta.ADMIN;
        }
        return papeis.contains(Perfil.CORRETOR) ? TipoConta.ANUNCIANTE : TipoConta.CLIENTE;
    }

    public static Permissao permissao(TipoConta tipo, Acao acao) {
        return Permissao.valueOf(PREFIXO.get(tipo) + "_" + acao.name());
    }

    /** Exige a permissão da ação sobre o tipo de conta. */
    public static void exigir(Set<Permissao> ator, TipoConta tipo, Acao acao) {
        if (!ator.contains(permissao(tipo, acao))) {
            throw new BusinessException(403, "Você não tem permissão para " + VERBO.get(acao) + " " + NOME.get(tipo) + ".");
        }
    }

    public static void exigir(Set<Permissao> ator, Permissao permissao, String mensagem) {
        if (!ator.contains(permissao)) {
            throw new BusinessException(403, mensagem);
        }
    }

    /** Um administrador só pode ser alterado por quem tem todas as permissões dele. */
    public static void exigirSobre(Set<Permissao> ator, Usuario alvo) {
        if (alvo.getPapeis().contains(Perfil.ADMIN) && !ator.containsAll(alvo.permissoesEfetivas())) {
            throw new BusinessException(403, "Este administrador tem permissões que você não tem: você não pode alterá-lo.");
        }
    }

    /**
     * Confere uma troca de permissões e devolve o que entra e o que sai.
     *
     * @param ator   permissões efetivas de quem está alterando
     * @param atorId id de quem está alterando
     * @param novas  permissões pedidas para o alvo
     */
    public static Diferenca conferirTroca(Set<Permissao> ator, Long atorId, Usuario alvo, Set<Permissao> novas) {
        exigir(ator, Permissao.ADMINS_PERMISSIONS, "Você não tem permissão para alterar permissões de administradores.");
        if (alvo.getId() != null && alvo.getId().equals(atorId)) {
            throw new BusinessException(403, "Você não pode alterar as próprias permissões. Peça a outro administrador.");
        }
        if (!alvo.getPapeis().contains(Perfil.ADMIN)) {
            throw new BusinessException(422, "Só contas de administrador têm permissões.");
        }
        exigirSobre(ator, alvo);
        EnumSet<Permissao> pedidas = normalizar(novas);
        EnumSet<Permissao> atuais = normalizar(alvo.getPermissoes());
        EnumSet<Permissao> entram = EnumSet.copyOf(pedidas);
        entram.removeAll(atuais);
        EnumSet<Permissao> saem = EnumSet.copyOf(atuais);
        saem.removeAll(pedidas);
        if (!ator.containsAll(entram) || !ator.containsAll(saem)) {
            throw new BusinessException(403, "Você só pode conceder ou retirar permissões que você também tem.");
        }
        return new Diferenca(pedidas, entram, saem);
    }

    /** Com ADMINISTRADOR as demais são redundantes: grava só a master. */
    static EnumSet<Permissao> normalizar(Collection<Permissao> p) {
        if (p == null || p.isEmpty()) {
            return EnumSet.noneOf(Permissao.class);
        }
        return p.contains(Permissao.ADMINISTRADOR) ? EnumSet.of(Permissao.ADMINISTRADOR) : EnumSet.copyOf(p);
    }

    /** @param resultado o que fica gravado */
    public record Diferenca(Set<Permissao> resultado, Set<Permissao> entram, Set<Permissao> saem) {

        public boolean vazia() {
            return entram.isEmpty() && saem.isEmpty();
        }
    }
}
